# S-Flash

Offline-first English vocabulary flashcard desktop app built with **Electron, HTML, CSS, and Vanilla JavaScript**. Uses the **SM-2 spaced repetition algorithm** for efficient vocabulary review. No Rust, no Tauri, no backend, no cloud — 100% local JSON storage.

---

## Folder Structure

```
S-Flash/
├── main.js                 # Electron main process (IPC handlers, window mgmt)
├── preload.js              # Secure preload script (contextBridge API)
├── package.json            # App manifest + scripts
├── README.md               # This file
└── src/
    ├── index.html          # Main application HTML
    ├── css/
    │   ├── variables.css   # Design tokens (colors, spacing, radius, transitions)
    │   ├── theme.css       # Base styles + dark/light theme variables
    │   ├── layout.css      # Shell, sidebar, header, sections
    │   └── components.css  # Buttons, inputs, cards, modals, progress bar, flashcard, toast
    ├── js/
    │   ├── app.js          # Vocabulary management (add/edit/delete, search, filters, import/export)
    │   ├── db.js           # Data access layer (wraps preload IPC calls)
    │   ├── sm2.js          # SM-2 spaced repetition algorithm
    │   ├── review.js       # Flashcard review mode (flip, ratings, scheduling, progress)
    │   └── ui.js           # DOM helpers (escapeHtml, formatDate, debounce, toast, theme)
    └── assets/             # App icon (place icon.ico here for packaging)
```

---

## How It Works

### Data Storage
- All vocabulary is stored in a single local JSON file at:
  `%APPDATA%\S-Flash\sflash-data.json`
- Electron's `main.js` performs all file-system access (`fs` module).
- The renderer process is sandboxed: `contextIsolation: true`, `nodeIntegration: false`.
- Communication goes through `preload.js` → `contextBridge` → `window.sflashAPI`.

### SM-2 Algorithm (`src/js/sm2.js`)
- Ratings map to SM-2 quality: 1=Again (q=0), 2=Hard (q=2), 3=Good (q=3), 4=Easy (q=5)
- Quality < 3 resets interval to 1 day (relearning).
- Quality ≥ 3 schedules next review and adjusts the easiness factor (EF).
- Cards are "mastered" when interval ≥ 21 days.

### Keyboard Shortcuts (Review mode)
| Key | Action |
|-----|--------|
| Space | Flip card |
| 1 | Again (reset to 1 day) |
| 2 | Hard |
| 3 | Good |
| 4 | Easy |
| Esc | Close modal |

### Persian / RTL Support
- English and Persian text use `dir="auto"` so the browser detects direction automatically.
- Persian text gets the `font-persian` stack (Segoe UI / Tahoma) for clean rendering.

---

## Step-by-Step: Run Locally on Windows

### Prerequisites
- [Node.js](https://nodejs.org/) (LTS version recommended)

### 1. Install dependencies
Open PowerShell or Command Prompt in the project folder:

```powershell
cd F:\Projects\SFlash
npm install
```

### 2. Start the app in development mode
```powershell
npm start
```

This launches Electron with hot-reload-friendly behavior (no build step — it runs `electron .` directly).

### 3. Use the app
- **Words tab**: Add, edit, delete vocabulary. Live search + filters by tag / mastery / due date.
- **Review tab**: Flashcards due today. Flip with Space or click, rate 1–4 to schedule via SM-2.
- **Import/Export**: Backup and restore your word list as JSON.

---

## Package as a Standalone Windows `.exe`

### 1. Add an app icon (optional)
Place an `icon.ico` file at `src/assets/icon.ico`. If missing, `electron-builder` will use a default icon.

### 2. Build the Windows installer
```powershell
npm run dist
```

This uses `electron-builder` (configured in `package.json`) to produce:
- An NSIS installer (`S-Flash Setup 1.0.0.exe`) in `dist/win-unpacked/`
- A portable directory (`dist/win-unpacked/`) containing `S-Flash.exe`

### 3. Available npm scripts

| Script | Purpose |
|--------|---------|
| `npm start` | Run the app in development |
| `npm run pack` | Package to a directory (no installer) |
| `npm run dist` | Build the Windows `.exe` installer |

---

## Security Practices

- `contextIsolation: true` — renderer cannot access Node/Electron internals directly.
- `nodeIntegration: false` — no Node APIs in the renderer.
- `preload.js` exposes only a whitelisted API via `contextBridge.exposeInMainWorld`.
- All file I/O (`fs`, dialogs) happens in the main process (`main.js`) only.
- User-provided text is HTML-escaped before rendering (`escapeHtml` in `ui.js`).

---

## Notes

- The first launch creates the local JSON data file automatically in `%APPDATA%\S-Flash\`.
- Dark mode is the default; toggle to light mode via the sidebar button (preference saved to `localStorage`).
- No external network calls are made by the app itself (other than the initial Electron binary download during `npm install`).