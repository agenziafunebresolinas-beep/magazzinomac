import { create } from 'xmlbuilder2';

type BuildArgs = { doc:any; righe:any[]; cedente:any; cessionario:any; tipo:'B2B'|'PA' };
export function buildXMLFatturaPA({doc, righe, cedente, cessionario, tipo}:BuildArgs){
  const xmlObj:any = {
    'p:FatturaElettronica': {
      '@xmlns:p': 'http://ivaservizi.agenziaentrate.gov.it/docs/xsd/fatture/v1.2',
      'FatturaElettronicaHeader': {
        'DatiTrasmissione': {
          'IdTrasmittente': { 'IdPaese': 'IT', 'IdCodice': cedente.piva || '00000000000' },
          'ProgressivoInvio': String(doc.id||1).padStart(5,'0'),
          'FormatoTrasmissione': tipo==='PA'? 'FPA12':'FPR12',
          'CodiceDestinatario': (tipo==='PA'? (cessionario.sdi || '0000000') : (cessionario.sdi || '0000000')),
          'PECDestinatario': cessionario.pec || undefined
        },
        'CedentePrestatore': {
          'DatiAnagrafici': {
            'IdFiscaleIVA': { 'IdPaese': 'IT', 'IdCodice': cedente.piva || '00000000000' },
            'Anagrafica': { 'Denominazione': cedente.denominazione }
          },
          'Sede': { 'Indirizzo': cedente.indirizzo || '', 'CAP': cedente.cap || '', 'Comune': cedente.citta || '', 'Provincia': cedente.provincia || '', 'Nazione': cedente.nazione || 'IT' }
        },
        'CessionarioCommittente': {
          'DatiAnagrafici': {
            'IdFiscaleIVA': cessionario.piva ? { 'IdPaese':'IT', 'IdCodice': cessionario.piva } : undefined,
            'CodiceFiscale': cessionario.cf || undefined,
            'Anagrafica': { 'Denominazione': cessionario.denominazione }
          },
          'Sede': { 'Indirizzo': cessionario.indirizzo || '', 'CAP': cessionario.cap || '', 'Comune': cessionario.citta || '', 'Provincia': cessionario.provincia || '', 'Nazione': cessionario.nazione || 'IT' }
        }
      },
      'FatturaElettronicaBody': {
        'DatiGenerali': { 'DatiGeneraliDocumento': { 'TipoDocumento': 'TD01', 'Divisa': 'EUR', 'Data': doc.data.substring(0,10), 'Numero': doc.numero }},
        'DatiBeniServizi': {
          'DettaglioLinee': righe.map((r:any, i:number)=> ({
            'NumeroLinea': i+1,
            'Descrizione': r.descrizione,
            'Quantita': r.qta,
            'PrezzoUnitario': r.prezzo_unitario,
            'PrezzoTotale': r.qta * r.prezzo_unitario * (1 - (r.sconto_percent||0)/100),
            'AliquotaIVA': r.aliquota_iva
          })),
          'DatiRiepilogo': [{
            'AliquotaIVA': 22,
            'ImponibileImporto': doc.imponibile,
            'Imposta': doc.iva,
            'EsigibilitaIVA': 'I'
          }]
        },
        'DatiPagamento': { 'CondizioniPagamento': 'TP01' }
      }
    }
  };
  const xml = create(xmlObj).end({ prettyPrint:true });
  return xml;
}
