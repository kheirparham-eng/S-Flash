/**
 * preload.js - Secure bridge between the main process and the renderer.
 *
 * Uses contextBridge + contextIsolation so the renderer can never reach
 * Node.js or Electron internals directly. Only the whitelisted functions
 * below are exposed to window.sflashAPI.
 */

const { contextBridge, ipcRenderer } = require('electron');

// Whitelist of safe IPC invocations the renderer is allowed to call.
const api = {
  // Database
  readDb: () => ipcRenderer.invoke('db:read'),
  writeDb: (words) => ipcRenderer.invoke('db:write', words),
  exportDb: (words) => ipcRenderer.invoke('db:export', words),
  importDb: () => ipcRenderer.invoke('db:import'),

  // Dialogs
  confirm: (title, message) => ipcRenderer.invoke('dialog:confirm', { title, message }),

  // App info
  getAppName: () => 'S-Flash'
};

// Expose only when contextIsolation is enabled (it is, in main.js).
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  contextBridge.exposeInMainWorld('sflashAPI', api);
}
