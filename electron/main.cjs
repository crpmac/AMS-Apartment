const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { app, BrowserWindow, Menu, session, dialog, ipcMain } = require("electron");
const { openDatabase } = require("./db.cjs");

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
      const databasePath = path.join(
        app.getPath("userData"),
        "data",
        "ams-apartment.sqlite",
      );
      database = await openDatabase(databasePath);
      registerDatabaseIpc();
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

function validateIpcSender(event) {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) {
    throw new Error("This database request did not come from the AMS Apartment window.");
  }
  if (!event.senderFrame || !isAllowedAppPage(event.senderFrame.url)) {
    throw new Error("This database request did not come from the app page.");
  }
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
    title: "AMS Apartment",
    width: 1366,
    height: 768,
    minWidth: 1100,
    minHeight: 700,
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
