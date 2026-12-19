const { contextBridge, ipcRenderer } = require("electron");

const versionArgument = process.argv.find((argument) => argument.startsWith("--ams-version="));
if (!versionArgument) {
  throw new Error("Missing app version argument.");
}

let closeFlushRequested = false;
const consumeCloseFlushRequest = () => {
  const requested = closeFlushRequested;
  closeFlushRequested = false;
  return requested;
};

contextBridge.exposeInMainWorld(
  "ams",
  Object.freeze({
    platform: process.platform,
    version: versionArgument.slice("--ams-version=".length),
    db: Object.freeze({
      load: () => ipcRenderer.invoke("db:load"),
      save: (data) => ipcRenderer.invoke("db:save", data, consumeCloseFlushRequest()),
      getPath: () => ipcRenderer.invoke("db:getPath", consumeCloseFlushRequest()),
      reveal: () => ipcRenderer.invoke("db:reveal"),
    }),
    backup: Object.freeze({
      save: (text, suggestedName) => ipcRenderer.invoke("backup:save", text, suggestedName),
      open: () => ipcRenderer.invoke("backup:open"),
      safetyCopy: (text) => ipcRenderer.invoke("backup:safetyCopy", text),
    }),
    window: Object.freeze({
      isFullScreen: () => ipcRenderer.invoke("window:is-fullscreen"),
      exitFullscreen: () => ipcRenderer.invoke("window:exit-fullscreen"),
    }),
  }),
);

ipcRenderer.on("ams:flush-before-close", () => {
  closeFlushRequested = true;
  window.dispatchEvent(new Event("ams:flush-before-close"));
});
