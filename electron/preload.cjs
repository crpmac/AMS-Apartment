const { contextBridge } = require("electron");

const versionArgument = process.argv.find((argument) => argument.startsWith("--ams-version="));
if (!versionArgument) {
  throw new Error("Missing app version argument.");
}

contextBridge.exposeInMainWorld(
  "ams",
  Object.freeze({
    platform: process.platform,
    version: versionArgument.slice("--ams-version=".length),
  }),
);
