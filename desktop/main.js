// Afterglow as a double-click app: one window, the built web app, and the camera.
import { app, BrowserWindow, Menu, dialog, powerSaveBlocker, protocol, session, shell, systemPreferences } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.js';

const HOME = 'app://afterglow/', here = path.dirname(fileURLToPath(import.meta.url));
const root = app.isPackaged ? path.join(process.resourcesPath, 'web') : path.join(here, '../dist');
const ours = url => typeof url === 'string' && url.startsWith(HOME);
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();

let win;
async function cameraAllowed() {
  if (process.platform !== 'darwin') return true;
  if (await systemPreferences.askForMediaAccess('camera')) return true;
  const { response } = await dialog.showMessageBox(win, { type: 'info', message: 'Afterglow needs the camera to see hands', detail: 'Turn on Afterglow under Privacy & Security, Camera. Then quit and open Afterglow again.', buttons: ['Open Settings', 'Not now'], defaultId: 0, cancelId: 1 });
  if (response === 0) shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Camera');
  return false;
}
function open() {
  win = new BrowserWindow({ width: 1280, height: 800, minWidth: 800, minHeight: 500, backgroundColor: '#0a0e1a', show: false, webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' } });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!ours(url)) e.preventDefault(); });
  win.on('closed', () => { win = null; });
  win.loadURL(HOME);
}
app.whenReady().then(() => {
  protocol.handle('app', request => serve(root, request.url));
  // The camera (never the microphone) and fullscreen, for our own page only.
  const s = session.defaultSession, allowed = (permission, url) => ours(url) && ['media', 'fullscreen'].includes(permission);
  s.setPermissionCheckHandler((wc, permission, origin) => allowed(permission, origin.replace(/\/*$/, '/')));
  s.setPermissionRequestHandler(async (wc, permission, done, details) => {
    if (!allowed(permission, details.requestingUrl)) return done(false);
    if (permission !== 'media') return done(true);
    done(!details.mediaTypes?.includes('audio') && await cameraAllowed());
  });
  powerSaveBlocker.start('prevent-display-sleep');
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    { label: 'View', submenu: [{ role: 'togglefullscreen' }, { role: 'reload', label: 'Start Over' }] },
    { role: 'windowMenu' },
    { role: 'help', submenu: [{ label: 'Set Up Your Room', click: () => shell.openExternal('https://github.com/alexmattson/afterglow/blob/main/docs/guide.md') }] },
  ]));
  open();
  app.on('activate', () => { if (!win) open(); });
  app.on('second-instance', () => { if (win) { win.restore(); win.focus(); } });
});
app.on('window-all-closed', () => app.quit());
