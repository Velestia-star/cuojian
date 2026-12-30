'use strict';

// 唯一向渲染层暴露的桌面桥接：应用内更新（D43）。业务仍然全部在同一个 React 构建里。
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cuojianDesktop', {
  platform: process.platform,
  downloadUpdate: (request) => ipcRenderer.invoke('cuojian-update:download', request),
  cancelUpdate: () => ipcRenderer.invoke('cuojian-update:cancel'),
  installUpdate: () => ipcRenderer.invoke('cuojian-update:install'),
  getUpdateState: () => ipcRenderer.invoke('cuojian-update:state'),
  onUpdateProgress: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('cuojian-update:progress', handler);
    return () => ipcRenderer.removeListener('cuojian-update:progress', handler);
  },
});
