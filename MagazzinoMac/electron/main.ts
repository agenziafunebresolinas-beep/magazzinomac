import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import path from 'path';
import fs from 'fs';
import { Database } from './db';
import { signXML } from '../src/server/sign';
import { sendToSDI } from '../src/server/sdi';

let win: BrowserWindow | null = null;
const db = new Database(path.join(app.getPath('userData'), 'magazzino.db'));

function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 860,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false
    }
  });
  const dev = !app.isPackaged;
  win.loadURL(dev ? 'http://localhost:5173' : `file://${path.join(__dirname, '../dist/index.html')}`);
}
app.whenReady().then(async () => { await db.init(); createWindow(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });

ipcMain.handle('choose-output-dir', async () => {
  const result = await dialog.showOpenDialog(win!, { properties: ['openDirectory', 'createDirectory'] });
  return result.canceled ? null : result.filePaths[0];
});

// Depositi
ipcMain.handle('depositi:list', () => db.all(`SELECT * FROM depositi ORDER BY codice`));
ipcMain.handle('depositi:upsert', (_e, d) => db.upsertDeposito(d));
ipcMain.handle('mag:trasferisci', (_e, payload) => db.trasferimento(payload));

// CRUD articoli/contatti (essenziale)
ipcMain.handle('articoli:list', () => db.all(`SELECT * FROM articoli`));
ipcMain.handle('articoli:upsert', (_e, a) => db.runUpsertArticolo(a));
ipcMain.handle('contatti:list', () => db.all(`SELECT * FROM contatti`));
ipcMain.handle('contatti:upsert', (_e, c) => db.upsertContatto(c));

// Documenti
ipcMain.handle('documenti:create', (_e, payload) => db.creaDocumento(payload));
ipcMain.handle('documenti:fattura-da-ddt', (_e, ids) => db.fatturaDifferita(ids));
ipcMain.handle('pdf:stampa-documento', async (_e, id, outDir) => db.generaPdfDocumento(id, outDir));
ipcMain.handle('xml:fatturapa', async (_e, id, tipo, outDir) => db.generaFatturaPA(id, tipo, outDir));

// Firma & SDI
ipcMain.handle('xml:sign', async (_e, xmlPath:string) => {
  const p7m = await signXML(xmlPath);
  return p7m;
});
ipcMain.handle('sdi:send', async (_e, filePath:string) => {
  const res = await sendToSDI(filePath);
  return res;
});
