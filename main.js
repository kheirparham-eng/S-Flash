/**
 * main.js - Electron main process for S-Flash
 *
 * Responsibilities:
 *  - Create and manage the BrowserWindow
 *  - Handle IPC requests from the renderer (secure, via preload)
 *  - Read/write the local JSON data file in the user's app data folder
 *  - Handle Import/Export of JSON backup files
 *
 * Security:
 *  - contextIsolation: true (renderer cannot access Node APIs directly)
 *  - nodeIntegration: false (renderer has no Node access)
 *  - All file system access happens here in the main process only
 */

const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

// ---------------------------------------------------------------------------
// Path to the local JSON database. Stored inside Electron's userData folder
// so it persists across updates and works 100% offline.
// ---------------------------------------------------------------------------
const DATA_FILE = path.join(app.getPath('userData'), 'sflash-data.json');

let mainWindow = null;

/**
 * Create the main application window.
 */
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false, // hide until ready to avoid flicker
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      // Disable remote and other legacy features for security
      webviewTag: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  // On Windows/macOS/Linux, quit when all windows are closed
  app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// ---------------------------------------------------------------------------
// IPC Handlers - exposed to the renderer via preload.js (contextBridge)
// ---------------------------------------------------------------------------

/**
 * Read the entire vocabulary database from disk.
 * Returns an array of word objects, or an empty array if the file doesn't exist yet.
 */
ipcMain.handle('db:read', async () => {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      return [];
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.error('db:read error', err);
    return [];
  }
});

/**
 * Write the entire vocabulary database to disk (atomic-ish: write to temp then rename).
 * `words` must be an array of word objects.
 */
ipcMain.handle('db:write', async (event, words) => {
  try {
    const tmp = DATA_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(words, null, 2), 'utf8');
    fs.renameSync(tmp, DATA_FILE);
    return { ok: true };
  } catch (err) {
    console.error('db:write error', err);
    return { ok: false, error: err.message };
  }
});

/**
 * Export the database to a user-chosen JSON file (backup).
 */
ipcMain.handle('db:export', async (event, words) => {
  try {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Vocabulary',
      defaultPath: 'sflash-export.json',
      buttonLabel: 'Export',
      filters: [{ name: 'JSON', extensions: ['json'] }]
    });

    if (result.canceled || !result.filePath) {
      return { ok: false, canceled: true };
    }

    fs.writeFileSync(result.filePath, JSON.stringify(words, null, 2), 'utf8');
    return { ok: true, path: result.filePath };
  } catch (err) {
    console.error('db:export error', err);
    return { ok: false, error: err.message };
  }
});

/**
 * Import a vocabulary JSON file chosen by the user (restore).
 * Returns the parsed array so the renderer can merge/replace as needed.
 */
ipcMain.handle('db:import', async () => {
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Vocabulary',
      buttonLabel: 'Import',
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }]
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { ok: false, canceled: true };
    }

    const raw = fs.readFileSync(result.filePaths[0], 'utf8');
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) {
      return { ok: false, error: 'Imported file is not a JSON array' };
    }

    return { ok: true, words: data, path: result.filePaths[0] };
  } catch (err) {
    console.error('db:import error', err);
    return { ok: false, error: err.message };
  }
});

/**
 * Show a simple confirmation / info dialog (used for destructive actions).
 */
ipcMain.handle('dialog:confirm', async (event, { title, message }) => {
  const { response } = await dialog.showMessageBox(mainWindow, {
    type: 'question',
    buttons: ['Cancel', 'OK'],
    defaultId: 1,
    cancelId: 0,
    title,
    message
  });
  return response === 1; // true if user clicked OK
});
