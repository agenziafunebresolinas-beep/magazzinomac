import { contextBridge, ipcRenderer } from 'electron';
contextBridge.exposeInMainWorld('api', {
  chooseOutputDir: () => ipcRenderer.invoke('choose-output-dir'),
  // Depositi & movimenti
  listDepositi: () => ipcRenderer.invoke('depositi:list'),
  upsertDeposito: (d:any) => ipcRenderer.invoke('depositi:upsert', d),
  trasferisci: (p:any) => ipcRenderer.invoke('mag:trasferisci', p),
  // Articoli/Contatti
  listArticoli: () => ipcRenderer.invoke('articoli:list'),
  upsertArticolo: (a:any) => ipcRenderer.invoke('articoli:upsert', a),
  listContatti: () => ipcRenderer.invoke('contatti:list'),
  upsertContatto: (c:any) => ipcRenderer.invoke('contatti:upsert', c),
  // Documenti
  creaDocumento: (d:any) => ipcRenderer.invoke('documenti:create', d),
  fatturaDaDDT: (ids:number[]) => ipcRenderer.invoke('documenti:fattura-da-ddt', ids),
  stampaPDF: (id:number, outDir?:string) => ipcRenderer.invoke('pdf:stampa-documento', id, outDir),
  esportaFatturaPA: (id:number, tipo:'B2B'|'PA', outDir?:string) => ipcRenderer.invoke('xml:fatturapa', id, tipo, outDir),
  // Firma & SDI
  firmaXML: (xmlPath:string) => ipcRenderer.invoke('xml:sign', xmlPath),
  inviaSDI: (filePath:string) => ipcRenderer.invoke('sdi:send', filePath)
});
