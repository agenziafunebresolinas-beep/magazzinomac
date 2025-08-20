import DatabaseConstructor from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { buildPDF, buildInvoicePDF } from '../src/renderer/lib/pdf';
import { buildXMLFatturaPA } from '../src/server/fatturapa';
import cfg from '../src/server/config';

export class Database {
  db: any; file: string;
  constructor(file:string){ this.file=file; this.db = new DatabaseConstructor(file); }
  async init(){
    const schema = fs.readFileSync(path.join(process.cwd(),'db/schema.sql'),'utf-8');
    this.db.exec(schema);
  }
  all(sql:string, params:any[]=[]){ return this.db.prepare(sql).all(params); }
  get(sql:string, params:any[]=[]){ return this.db.prepare(sql).get(params); }
  run(sql:string, params:any[]=[]){ return this.db.prepare(sql).run(params); }

  upsertDeposito(d:any){
    const stmt=this.db.prepare(`INSERT INTO depositi(codice,descrizione) VALUES(@codice,@descrizione)
      ON CONFLICT(codice) DO UPDATE SET descrizione=excluded.descrizione`);
    return stmt.run(d);
  }

  trasferimento(p:{articolo_id:number; da:number; a:number; qta:number; data:string}){
    // scarico da 'da' e carico su 'a'
    this.movimentoMagazzino({articolo_id:p.articolo_id, deposito_id:p.da, qta:p.qta, prezzo_costo: this.getCostoMedio(p.articolo_id, p.da), tipo:'trasferimento-', data:p.data, documento_ref:'TRASF', contatto_id:null });
    this.movimentoMagazzino({articolo_id:p.articolo_id, deposito_id:p.a, qta:p.qta, prezzo_costo: this.getCostoMedio(p.articolo_id, p.da), tipo:'trasferimento+', data:p.data, documento_ref:'TRASF', contatto_id:null });
  }

  getCostoMedio(articolo_id:number, deposito_id:number){
    const g = this.get(`SELECT costo_medio FROM giacenze WHERE articolo_id=? AND deposito_id=?`, [articolo_id, deposito_id]);
    return g?.costo_medio ?? 0;
  }

  runUpsertArticolo(a:any){
    const stmt = this.db.prepare(`INSERT INTO articoli(codice,descrizione,um,prezzo_costo,prezzo_netto_no_iva,aliquota_iva,barcode_qr)
      VALUES (@codice,@descrizione,@um,@prezzo_costo,@prezzo_netto_no_iva,@aliquota_iva,@barcode_qr)
      ON CONFLICT(codice) DO UPDATE SET descrizione=excluded.descrizione, um=excluded.um,
        prezzo_costo=excluded.prezzo_costo, prezzo_netto_no_iva=excluded.prezzo_netto_no_iva,
        aliquota_iva=excluded.aliquota_iva, barcode_qr=excluded.barcode_qr`);
    return stmt.run(a);
  }

  upsertContatto(c:any){
    const stmt=this.db.prepare(`INSERT INTO contatti(codice,denominazione,tipo,piva,cf,indirizzo,cap,citta,provincia,nazione,email,pec,sdi,telefono,pagamento_preferito,iban)
      VALUES(@codice,@denominazione,@tipo,@piva,@cf,@indirizzo,@cap,@citta,@provincia,@nazione,@email,@pec,@sdi,@telefono,@pagamento_preferito,@iban)
      ON CONFLICT(codice) DO UPDATE SET denominazione=excluded.denominazione, tipo=excluded.tipo, piva=excluded.piva, cf=excluded.cf, indirizzo=excluded.indirizzo,
      cap=excluded.cap, citta=excluded.citta, provincia=excluded.provincia, nazione=excluded.nazione, email=excluded.email, pec=excluded.pec, sdi=excluded.sdi, telefono=excluded.telefono,
      pagamento_preferito=excluded.pagamento_preferito, iban=excluded.iban`);
    return stmt.run(c);
  }

  movimentoMagazzino(m:any){
    const {articolo_id, deposito_id, qta, prezzo_costo, tipo, data, documento_ref, contatto_id} = m;
    this.run(`INSERT INTO mov_mag(data,articolo_id,deposito_id,qta,prezzo_costo,tipo,documento_ref,contatto_id) VALUES (?,?,?,?,?,?,?,?)`,
      [data, articolo_id, deposito_id, qta, prezzo_costo, tipo, documento_ref, contatto_id]);
    const g = this.get(`SELECT quantita,costo_medio FROM giacenze WHERE articolo_id=? AND deposito_id=?`, [articolo_id, deposito_id]);
    const quant = g?.quantita ?? 0; const cm = g?.costo_medio ?? 0;
    let nuovoQ = quant; let nuovoCM = cm;
    if (tipo==='carico' || tipo==='trasferimento+'){
      const totVal = cm*quant + prezzo_costo*qta; const totQ = quant + qta;
      nuovoQ = totQ; nuovoCM = totQ>0 ? totVal/totQ : prezzo_costo;
    } else if (tipo==='scarico' || tipo==='trasferimento-'){
      nuovoQ = quant - qta;
    }
    this.run(`INSERT INTO giacenze(articolo_id,deposito_id,quantita,costo_medio) VALUES(?,?,?,?)
      ON CONFLICT(articolo_id,deposito_id) DO UPDATE SET quantita=excluded.quantita, costo_medio=excluded.costo_medio`,
      [articolo_id, deposito_id, nuovoQ, nuovoCM]);
  }

  creaDocumento(d:any){
    const {tipo,numero,data,contatto_id,righe,pagamento} = d;
    const res = this.run(`INSERT INTO documenti(tipo,numero,data,contatto_id) VALUES(?,?,?,?)`,[tipo,numero,data,contatto_id]);
    const id = Number(res.lastInsertRowid);
    let imponibile = 0, iva = 0;
    for (const r of righe){
      const impon = r.qta * r.prezzo_unitario * (1 - (r.sconto_percent||0)/100);
      const tax = impon * (r.aliquota_iva/100);
      imponibile += impon; iva += tax;
      this.run(`INSERT INTO righe_documento(documento_id,articolo_id,deposito_id,descrizione,qta,um,prezzo_unitario,sconto_percent,aliquota_iva)
        VALUES (?,?,?,?,?,?,?,?,?)`, [id,r.articolo_id,r.deposito_id,r.descrizione,r.qta,r.um,r.prezzo_unitario,r.sconto_percent||0,r.aliquota_iva]);
      // Movimenti magazzino in base al tipo
      if (['FATTURA_FORNITORE','BOLLA_CARICO','DDT'].includes(tipo)){
        this.movimentoMagazzino({articolo_id:r.articolo_id, deposito_id:r.deposito_id, qta:r.qta, prezzo_costo:r.prezzo_unitario, tipo:'carico', data, documento_ref:`${tipo} ${numero}`, contatto_id});
        // aggiorna prezzo costo da ultima fattura fornitore
        if (tipo==='FATTURA_FORNITORE') this.run(`UPDATE articoli SET prezzo_costo=? WHERE id=?`, [r.prezzo_unitario, r.articolo_id]);
      }
      if (['FATTURA_EMESSA','BOLLA_SCARICO'].includes(tipo)){
        this.movimentoMagazzino({articolo_id:r.articolo_id, deposito_id:r.deposito_id, qta:r.qta, prezzo_costo:r.prezzo_unitario, tipo:'scarico', data, documento_ref:`${tipo} ${numero}`, contatto_id});
      }
    }
    const totale = imponibile + iva;
    this.run(`UPDATE documenti SET imponibile=?, iva=?, totale=?, saldo_residuo=? WHERE id=?`, [imponibile, iva, totale, totale, id]);

    // Piano rate / scadenze multiple
    if (pagamento?.rate?.length){
      const p = this.run(`INSERT INTO piani_pagamento(documento_id, descrizione) VALUES(?,?)`, [id, pagamento.descrizione||'Piano rate']);
      const pid = Number(p.lastInsertRowid);
      for (const r of pagamento.rate){
        this.run(`INSERT INTO rate(piano_id,data_scadenza,importo) VALUES (?,?,?)`, [pid, r.data_scadenza, r.importo]);
        this.run(`INSERT INTO scadenze(documento_id,data_scadenza,importo,direzione) VALUES (?,?,?,?)`,
          [id, r.data_scadenza, r.importo, tipo==='FATTURA_EMESSA'?'incasso':'pagamento']);
      }
    } else {
      // fallback: unica scadenza 30gg
      const dt = new Date(data); dt.setDate(dt.getDate()+30);
      this.run(`INSERT INTO scadenze(documento_id,data_scadenza,importo,direzione) VALUES (?,?,?,?)`,
        [id, dt.toISOString(), totale, tipo==='FATTURA_EMESSA'?'incasso':'pagamento']);
    }
    return id;
  }

  fatturaDifferita(idsDDT:number[]){
    const ddt = this.all(`SELECT * FROM documenti WHERE id IN (${idsDDT.map(()=>'?').join(',')})`, idsDDT);
    if (ddt.length===0) throw new Error('Nessun DDT');
    const contatto_id = ddt[0].contatto_id;
    const data = new Date().toISOString();
    const numero = `F${Date.now()}`;
    const righe = this.all(`SELECT rd.* FROM righe_documento rd WHERE rd.documento_id IN (${idsDDT.map(()=>'?').join(',')})`, idsDDT);
    const idFatt = this.creaDocumento({tipo:'FATTURA_EMESSA', numero, data, contatto_id, righe});
    this.run(`UPDATE documenti SET note = COALESCE(note,'') || ' Fatturato in '+? WHERE id IN (${idsDDT.map(()=>'?').join(',')})`, [numero, ...idsDDT]);
    return idFatt;
  }

  async generaPdfDocumento(id:number, outDir?:string){
    const d = this.get(`SELECT * FROM documenti WHERE id=?`, [id]);
    const righe = this.all(`SELECT rd.*, a.codice as codice_art FROM righe_documento rd LEFT JOIN articoli a ON a.id=rd.articolo_id WHERE documento_id=?`, [id]);
    const contatto = this.get(`SELECT * FROM contatti WHERE id=?`, [d.contatto_id]);
    const company = cfg.company();
    const pdf = buildInvoicePDF({doc:d, righe, contatto, company});
    const dir = outDir || cfg.outputDir() || path.join(process.cwd(),'output');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, {recursive:true});
    const file = path.join(dir, `${d.tipo}_${d.numero}.pdf`);
    await pdf.write(file);
    this.run(`UPDATE documenti SET pdf_path=? WHERE id=?`, [file, id]);
    return file;
  }

  async generaFatturaPA(id:number, tipo:'B2B'|'PA', outDir?:string){
    const d = this.get(`SELECT * FROM documenti WHERE id=?`, [id]);
    const righe = this.all(`SELECT * FROM righe_documento WHERE documento_id=?`, [id]);
    const cedente = cfg.company();
    const cessionario = this.get(`SELECT * FROM contatti WHERE id=?`, [d.contatto_id]);
    const xml = buildXMLFatturaPA({doc:d, righe, cedente, cessionario, tipo});
    const dir = outDir || cfg.outputDir() || path.join(process.cwd(),'output');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, {recursive:true});
    const file = path.join(dir, `${d.tipo}_${d.numero}.xml`);
    fs.writeFileSync(file, xml);
    this.run(`UPDATE documenti SET xml_path=? WHERE id=?`, [file, id]);
    return file;
  }
}
