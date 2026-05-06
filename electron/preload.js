const { contextBridge, ipcRenderer } = require("electron")

contextBridge.exposeInMainWorld("caunter", {
    pickDemo: () => ipcRenderer.invoke("pick-demo"),
    extract: (demoPath) => ipcRenderer.invoke("extract", demoPath),
    openFolder: (folder) => ipcRenderer.invoke("open-folder", folder),
    transcribe: (folder) => ipcRenderer.invoke("transcribe", folder)
})