const path = require("node:path");
const { pathToFileURL } = require("node:url");
const fs = require("node:fs");
const crypto = require("node:crypto");
const { app, BrowserWindow, Menu, session, dialog, ipcMain, shell } = require("electron");
const { openDatabase } = require("./db.cjs");
const packageMetadata = require("../package.json");

const PRODUCT_NAME = packageMetadata.productName;
const DEV_USER_DATA_PATH =
  !app.isPackaged && process.env.AMS_DEV_USER_DATA_PATH
    ? path.resolve(process.env.AMS_DEV_USER_DATA_PATH)
    : null;
const APP_DATA_PATH =
  DEV_USER_DATA_PATH ?? path.join(app.getPath("appData"), PRODUCT_NAME);
const LEGACY_APP_DATA_PATH = path.join(app.getPath("appData"), packageMetadata.name);
app.setName(PRODUCT_NAME);
app.setPath("userData", APP_DATA_PATH);

const DEV_URL = "http://localhost:5173";
const APP_FILE = path.resolve(__dirname, "../dist/index.html");
const APP_FILE_URL = pathToFileURL(APP_FILE);
const APP_BACKGROUND = "#eef9ff";
const APP_ICON = app.isPackaged
  ? path.join(process.resourcesPath, "icon.ico")
  : path.resolve(__dirname, "../build/icon.ico");
let mainWindow;
let database;
let closeRequestPending = false;
let allowWindowClose = false;
let quitReady = false;
let finishQuitPromise;

const hasSingleInstanceLock = app.requestSingleInstanceLock();

if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    app.setAppUserModelId("com.ams.apartment");
    configureRequestPolicy();
    configureDownloads();
    try {
      await migrateLegacyData();
      const databasePath = path.join(
        app.getPath("userData"),
        "data",
        "ams-apartment.sqlite",
      );
      database = await openDatabase(databasePath);
      registerDatabaseIpc();
      registerWindowIpc();
    } catch (error) {
      dialog.showErrorBox(
        "Could not open the AMS Apartment database",
        `The local data file could not be opened.\n\n${error.message}`,
      );
      app.quit();
      return;
    }
    if (database.recoveredFrom) {
      await dialog.showMessageBox({
        type: "warning",
        title: "Database recovery",
        message: "The AMS Apartment data file was damaged, so a new database was created.",
        detail:
          `The damaged file was moved to:\n${database.recoveredFrom}\n\n` +
          `The new database is at:\n${database.getPath()}`,
        buttons: ["OK"],
      });
    }
    createWindow();
  }).catch((error) => {
    dialog.showErrorBox(
      "Could not start AMS Apartment",
      `The app could not start.\n\n${error.message}`,
    );
    app.quit();
  });
}

async function migrateLegacyData() {
  if (DEV_USER_DATA_PATH) return;

  const legacyDataPath = path.join(LEGACY_APP_DATA_PATH, "data");
  const newDataPath = path.join(APP_DATA_PATH, "data");
  const legacyDatabasePath = path.join(legacyDataPath, "ams-apartment.sqlite");
  const newDatabasePath = path.join(newDataPath, "ams-apartment.sqlite");

  if (
    path.resolve(LEGACY_APP_DATA_PATH).toLowerCase() === path.resolve(APP_DATA_PATH).toLowerCase() ||
    (await pathExists(newDatabasePath)) ||
    !(await pathExists(legacyDatabasePath))
  ) {
    return;
  }

  await fs.promises.mkdir(newDataPath, { recursive: true });
  const legacySafetyCopies = path.join(legacyDataPath, "before-restore");
  const newSafetyCopies = path.join(newDataPath, "before-restore");
  if ((await pathExists(legacySafetyCopies)) && !(await pathExists(newSafetyCopies))) {
    await fs.promises.cp(legacySafetyCopies, newSafetyCopies, {
      recursive: true,
      errorOnExist: true,
    });
  }

  const temporaryPath = `${newDatabasePath}.migrating-${process.pid}`;
  await fs.promises.copyFile(legacyDatabasePath, temporaryPath, fs.constants.COPYFILE_EXCL);
  try {
    await fs.promises.rename(temporaryPath, newDatabasePath);
  } catch (error) {
    try {
      await fs.promises.unlink(temporaryPath);
    } catch (cleanupError) {
      if (cleanupError.code !== "ENOENT") throw cleanupError;
    }
    throw error;
  }
}

async function pathExists(filePath) {
  try {
    await fs.promises.access(filePath);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

function validateIpcSender(event) {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) {
    throw new Error("This request did not come from the AMS Apartment window.");
  }
  if (!event.senderFrame || !isAllowedAppPage(event.senderFrame.url)) {
    throw new Error("This request did not come from the app page.");
  }
}

function registerWindowIpc() {
  ipcMain.handle("window:is-fullscreen", (event) => {
    validateIpcSender(event);
    return mainWindow.isFullScreen();
  });
  ipcMain.handle("window:exit-fullscreen", (event) => {
    validateIpcSender(event);
    mainWindow.setFullScreen(false);
  });
}

function registerDatabaseIpc() {
  ipcMain.handle("db:load", (event) => {
    validateIpcSender(event);
    return database.load();
  });
  ipcMain.handle("db:save", async (event, data, closeFlushRequested) => {
    validateIpcSender(event);
    try {
      await database.save(data);
    } catch (error) {
      if (closeFlushRequested) closeRequestPending = false;
      throw error;
    }
    if (closeFlushRequested) closeWindowAfterFlush(event.sender);
  });
  ipcMain.handle("db:getPath", async (event, closeFlushRequested) => {
    validateIpcSender(event);
    if (closeFlushRequested) {
      try {
        await database.flush();
      } catch (error) {
        closeRequestPending = false;
        throw error;
      }
      closeWindowAfterFlush(event.sender);
    }
    return database.getPath();
  });
  ipcMain.handle("db:reveal", (event) => {
    validateIpcSender(event);
    shell.showItemInFolder(database.getPath());
    return { ok: true };
  });
  ipcMain.handle("backup:save", async (event, text, suggestedName) => {
    validateIpcSender(event);
    if (typeof text !== "string" || typeof suggestedName !== "string") {
      return { ok: false, error: "The backup content or file name is invalid." };
    }
    if (Buffer.byteLength(text, "utf8") > 50 * 1024 * 1024) {
      return { ok: false, error: "The backup is larger than the 50 MB limit." };
    }
    try {
      await database.flush();
      const fileName = path.basename(suggestedName).toLowerCase().endsWith(".json")
        ? path.basename(suggestedName)
        : `${path.basename(suggestedName)}.json`;
      const result = await dialog.showSaveDialog(mainWindow, {
        title: "Save AMS Apartment backup",
        defaultPath: path.join(app.getPath("documents"), fileName),
        filters: [{ name: "JSON files", extensions: ["json"] }],
        properties: ["showOverwriteConfirmation"],
      });
      if (result.canceled || !result.filePath) return { canceled: true };
      await writeAtomically(result.filePath, text);
      return { ok: true, path: result.filePath };
    } catch (error) {
      return { ok: false, error: `The backup could not be saved: ${error.message}` };
    }
  });
  ipcMain.handle("backup:open", async (event) => {
    validateIpcSender(event);
    try {
      const result = await dialog.showOpenDialog(mainWindow, {
        title: "Restore AMS Apartment backup",
        defaultPath: app.getPath("documents"),
        filters: [{ name: "JSON files", extensions: ["json"] }],
        properties: ["openFile"],
      });
      if (result.canceled || result.filePaths.length === 0) return { canceled: true };
      const filePath = result.filePaths[0];
      const stats = await fs.promises.stat(filePath);
      if (stats.size > 50 * 1024 * 1024) {
        return { ok: false, error: "This file is larger than the 50 MB limit." };
      }
      const text = await fs.promises.readFile(filePath, "utf8");
      if (Buffer.byteLength(text, "utf8") > 50 * 1024 * 1024) {
        return { ok: false, error: "This file is larger than the 50 MB limit." };
      }
      return { ok: true, text, name: path.basename(filePath) };
    } catch (error) {
      return { ok: false, error: `The file could not be opened: ${error.message}` };
    }
  });
  ipcMain.handle("backup:safetyCopy", async (event, text) => {
    validateIpcSender(event);
    if (typeof text !== "string" || Buffer.byteLength(text, "utf8") > 50 * 1024 * 1024) {
      return { ok: false, error: "The current data could not be copied safely." };
    }
    try {
      const folder = path.join(app.getPath("userData"), "data", "before-restore");
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      const filePath = path.join(
        folder,
        `before-restore-${timestamp}-${crypto.randomBytes(3).toString("hex")}.json`,
      );
      await writeAtomically(filePath, text);
      const entries = (await fs.promises.readdir(folder, { withFileTypes: true }))
        .filter((entry) => entry.isFile() && /^before-restore-.*\.json$/i.test(entry.name))
        .map((entry) => path.join(folder, entry.name));
      const newestFirst = await Promise.all(
        entries.map(async (entryPath) => ({
          filePath: entryPath,
          modifiedAt: (await fs.promises.stat(entryPath)).mtimeMs,
        })),
      );
      newestFirst.sort((a, b) => b.modifiedAt - a.modifiedAt);
      await Promise.all(newestFirst.slice(3).map((entry) => fs.promises.unlink(entry.filePath)));
      return { ok: true, path: filePath };
    } catch (error) {
      return { ok: false, error: `The safety copy could not be written: ${error.message}` };
    }
  });
}

async function writeAtomically(filePath, text) {
  const directory = path.dirname(filePath);
  const temporaryPath = `${filePath}.tmp-${process.pid}-${crypto.randomBytes(8).toString("hex")}`;
  await fs.promises.mkdir(directory, { recursive: true });
  try {
    await fs.promises.writeFile(temporaryPath, text, { encoding: "utf8", flag: "wx" });
    await fs.promises.rename(temporaryPath, filePath);
  } catch (error) {
    try {
      await fs.promises.unlink(temporaryPath);
    } catch (cleanupError) {
      if (cleanupError.code !== "ENOENT") throw cleanupError;
    }
    throw error;
  }
}

function closeWindowAfterFlush(sender) {
  if (
    !closeRequestPending ||
    !mainWindow ||
    mainWindow.isDestroyed() ||
    sender !== mainWindow.webContents
  ) {
    return;
  }
  closeRequestPending = false;
  allowWindowClose = true;
  mainWindow.close();
}

function finishQuit() {
  if (finishQuitPromise) return finishQuitPromise;
  finishQuitPromise = (async () => {
    try {
      if (database) {
        await database.flush();
        await database.close();
      }
      quitReady = true;
      app.quit();
    } catch (error) {
      finishQuitPromise = undefined;
      dialog.showErrorBox(
        "Could not finish saving AMS Apartment",
        `The database could not finish saving. The app will remain open.\n\n${error.message}`,
      );
    }
  })();
  return finishQuitPromise;
}

function isAllowedRequest(urlString) {
  let url;
  try {
    url = new URL(urlString);
  } catch {
    return false;
  }

  const isNetworkRequest = ["http:", "https:", "ws:", "wss:"].includes(url.protocol);
  if (!isNetworkRequest) return true;
  if (app.isPackaged) return false;

  return (
    ["http:", "ws:"].includes(url.protocol) &&
    url.hostname === "localhost" &&
    url.port === "5173"
  );
}

function configureRequestPolicy() {
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    callback({ cancel: !isAllowedRequest(details.url) });
  });
}

function configureDownloads() {
  session.defaultSession.on("will-download", (_event, item) => {
    const filename = item.getFilename() || "download";
    const extension = path.extname(filename).slice(1);
    const filters = extension
      ? [{ name: `${extension.toUpperCase()} files`, extensions: [extension] }]
      : [{ name: "All files", extensions: ["*"] }];

    item.setSaveDialogOptions({
      title: "Save file",
      buttonLabel: "Save",
      defaultPath: path.join(app.getPath("downloads"), filename),
      filters,
    });
  });
}

function isAllowedAppPage(urlString) {
  let url;
  try {
    url = new URL(urlString);
  } catch {
    return false;
  }

  if (app.isPackaged) {
    return url.protocol === "file:" && url.pathname === APP_FILE_URL.pathname;
  }

  return url.protocol === "http:" && url.hostname === "localhost" && url.port === "5173";
}

function createWindow() {
  const window = new BrowserWindow({
    title: PRODUCT_NAME,
    width: 1366,
    height: 768,
    minWidth: 1100,
    minHeight: 700,
    frame: false,
    fullscreen: true,
    icon: APP_ICON,
    backgroundColor: APP_BACKGROUND,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      additionalArguments: [`--ams-version=${app.getVersion()}`],
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      devTools: !app.isPackaged,
    },
  });
  mainWindow = window;

  window.once("ready-to-show", () => window.show());

  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event, url) => {
    if (!isAllowedAppPage(url)) event.preventDefault();
  });
  window.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown") return;
    if (app.isPackaged) return;
    const key = input.key.toLowerCase();
    if (input.key === "F12" || (key === "i" && input.control && input.shift)) {
      event.preventDefault();
      window.webContents.toggleDevTools();
    }
  });
  window.on("closed", () => {
    if (mainWindow === window) mainWindow = undefined;
  });
  window.on("close", (event) => {
    if (allowWindowClose) {
      allowWindowClose = false;
      return;
    }
    event.preventDefault();
    if (closeRequestPending) return;
    closeRequestPending = true;
    window.webContents.send("ams:flush-before-close");
  });

  const load = app.isPackaged ? window.loadFile(APP_FILE) : window.loadURL(DEV_URL);
  void load.catch((error) => {
    console.error("Could not load AMS Apartment.", error);
    allowWindowClose = true;
    window.close();
  });
}

app.on("window-all-closed", () => {
  void finishQuit();
});

app.on("before-quit", (event) => {
  if (quitReady) return;
  event.preventDefault();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.close();
    return;
  }
  void finishQuit();
});
