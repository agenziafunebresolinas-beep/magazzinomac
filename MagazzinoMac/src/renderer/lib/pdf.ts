import PDFDocument from 'pdfkit';
import fs from 'fs';

type BuildArgs = { doc:any; righe:any[]; contatto:any };
export function buildPDF({doc, righe, contatto}:BuildArgs){
  const stream:any = { write: (file:string)=> new Promise<void>((resolve)=>{
    const pdf = new PDFDocument({ margin: 36 });
    const out = fs.createWriteStream(file);
    pdf.pipe(out);

    pdf.fontSize(14).text(`Documento: ${doc.tipo} n. ${doc.numero}`);
    pdf.moveDown();
    pdf.fontSize(10).text(`Data: ${new Date(doc.data).toLocaleDateString()}`);
    pdf.text(`Cliente/Fornitore: ${contatto?.denominazione || ''}`);
    pdf.moveDown();

    pdf.fontSize(10).text('Righe:', {underline:true});
    righe.forEach(r=>{
      pdf.text(`${r.qta} ${r.um} - ${r.descrizione} @ ${r.prezzo_unitario.toFixed(2)} (IVA ${r.aliquota_iva}%)`);
    });
    pdf.moveDown();
    pdf.fontSize(12).text(`Imponibile: € ${doc.imponibile.toFixed(2)}`);
    pdf.text(`IVA: € ${doc.iva.toFixed(2)}`);
    pdf.text(`Totale: € ${doc.totale.toFixed(2)}`);

    pdf.end();
    out.on('finish', ()=> resolve());
  })};
  return stream;
}

// Fancy invoice layout with header/footer and columns
export function buildInvoicePDF({doc, righe, contatto, company}:{doc:any;righe:any[];contatto:any;company:any}){
  const stream:any = { write: (file:string)=> new Promise<void>((resolve)=>{
    const pdf = new PDFDocument({ margin: 36, size: 'A4' });
    const out = fs.createWriteStream(file);
    pdf.pipe(out);

    // Header
    pdf.fontSize(20).text(company.denominazione || 'Azienda', {align:'left'});
    pdf.fontSize(9).text(`${company.indirizzo || ''} - ${company.cap||''} ${company.citta||''} (${company.provincia||''}) - P.IVA ${company.piva||''}`);
    pdf.moveDown();
    pdf.fontSize(16).text(`Fattura n. ${doc.numero}`, {align:'right'});
    pdf.fontSize(10).text(`Data: ${doc.data.substring(0,10)}`, {align:'right'});

    pdf.moveDown().moveDown();
    // Destinatario
    pdf.fontSize(12).text('Destinatario', {underline:true});
    pdf.fontSize(10).text(`${contatto.denominazione}`);
    pdf.text(`${contatto.indirizzo || ''}`);
    pdf.text(`${contatto.cap||''} ${contatto.citta||''} (${contatto.provincia||''})`);
    pdf.text(`P.IVA: ${contatto.piva||'-'}  CF: ${contatto.cf||'-'}`);

    pdf.moveDown();
    // Table header
    const cols = [ 'Codice', 'Descrizione', 'Q.tà', 'UM', 'Prezzo', 'IVA', 'Totale' ];
    cols.forEach((c,i)=> pdf.text(c, 36 + i*80, pdf.y, {continued: i<cols.length-1}));
    pdf.moveDown();
    pdf.moveTo(36, pdf.y).lineTo(559, pdf.y).stroke();

    // Rows
    righe.forEach(r=>{
      const tot = r.qta * r.prezzo_unitario * (1 - (r.sconto_percent||0)/100);
      const items = [ r.codice_art || '', r.descrizione, r.qta, r.um, r.prezzo_unitario.toFixed(2), `${r.aliquota_iva}%`, tot.toFixed(2) ];
      items.forEach((it,i)=> pdf.text(String(it), 36 + i*80, pdf.y, {continued: i<items.length-1}));
      pdf.moveDown();
    });

    pdf.moveTo(36, pdf.y).lineTo(559, pdf.y).stroke();
    pdf.moveDown();
    pdf.fontSize(12).text(`Imponibile: € ${doc.imponibile.toFixed(2)}`, {align:'right'});
    pdf.text(`IVA: € ${doc.iva.toFixed(2)}`, {align:'right'});
    pdf.text(`TOTALE: € ${doc.totale.toFixed(2)}`, {align:'right'});

    // Footer
    pdf.moveDown().fontSize(8).text(`IBAN: ${company.iban||''} — SDI: ${company.sdi||''} — PEC: ${company.pec||''}`);

    pdf.end();
    out.on('finish', ()=> resolve());
  })};
  return stream;
}
