import cfg from './config';
import axios from 'axios';
import fs from 'fs';

/** Invia a SDI tramite provider (API) o via PEC. Restituisce esito JSON. */
export async function sendToSDI(filePath:string){
  const sdi = cfg.sdi();
  if (sdi.mode === 'provider'){
    const name = sdi.provider.name;
    if (name==='generic-http'){
      const res = await axios.post(sdi.provider.apiBase + '/sdi/upload', fs.readFileSync(filePath), {
        headers: { 'Authorization': `Bearer ${sdi.provider.apiKey}`, 'Content-Type': 'application/octet-stream' }
      });
      return res.data;
    }
    // Placeholders per aruba/namirial (endpoint da documentazione del provider)
    const res = await axios.post(sdi.provider.apiBase + '/upload', fs.readFileSync(filePath), {
      headers: { 'Authorization': `Bearer ${sdi.provider.apiKey}`, 'Content-Type': 'application/pkcs7-mime' }
    });
    return res.data;
  } else if (sdi.mode === 'pec'){
    // Placeholder: l'invio via PEC richiede SMTP/IMAP della tua casella PEC.
    // Qui si potrebbe usare nodemailer + imap client per tracciare ricevute.
    return { ok:true, note: 'PEC adapter da configurare con credenziali SMTP/IMAP.' };
  }
  return { ok:false, error:'Modo SDI non configurato' };
}
