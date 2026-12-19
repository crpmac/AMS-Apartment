const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { app, BrowserWindow, Menu, session } = require("electron");

const DEV_URL = "http://localhost:5173";
const APP_FILE = path.resolve(__dirname, "../dist/index.html");
const APP_FILE_URL = pathToFileURL(APP_FILE);
const APP_BACKGROUND = "#eef9ff";
const APP_ICON = app.isPackaged
  ? path.join(process.resourcesPath, "icon.ico")
  : path.resolve(__dirname, "../build/icon.ico");
let mainWindow;

const hasSingleInstanceLock = app.requestSingleInstanceLock();

if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    app.setAppUserModelId("com.ams.apartment");
    configureRequestPolicy();
    configureDownloads();
    createWindow();
  });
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

  const load = app.isPackaged ? window.loadFile(APP_FILE) : window.loadURL(DEV_URL);
  void load.catch((error) => {
    console.error("Could not load AMS Apartment.", error);
    app.quit();
  });
}

app.on("window-all-closed", () => app.quit());
