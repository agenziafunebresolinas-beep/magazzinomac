# Magazzino Mac PRO — Electron + React + SQLite
Personalizzazione richiesta: **layout fatture**, **multi-magazzino**, **condizioni di pagamento a rate**, **firma digitale** e **invio SDI**.

## Avvio rapido
```bash
npm install
npm run dev
# build DMG
npm run build
```

## Credenziali & Firma
Configura `config/local.env.json` con:
```json
{
  "company": {
    "denominazione": "La Mia Azienda Srl",
    "piva": "01234567890",
    "cf": "01234567890",
    "indirizzo": "Via Roma 1",
    "cap": "00100",
    "citta": "Roma",
    "provincia": "RM",
    "nazione": "IT",
    "sdi": "1234567",
    "pec": "azienda@pec.it"
  },
  "sdi": {
    "mode": "provider",            // provider | pec
    "pec": {
      "imapHost": "imap.pec.it",
      "smtpHost": "smtp.pec.it",
      "user": "azienda@pec.it",
      "password": "********"
    },
    "provider": {
      "name": "aruba",             // aruba | namirial | generic-http
      "apiBase": "https://api.example.com", // per generic-http
      "apiKey": "XXXXXXXX"
    }
  },
  "sign": {
    "method": "openssl",           // openssl | forge
    "p12Path": "/path/certificato.p12",
    "p12Password": "********"
  },
  "outputDir": null
}
```
- **Firma**: genera CAdES-BES su XML (busta .p7m). Richiede `openssl` installato oppure usa fallback `node-forge` (sperimentale).
- **Invio SDI**: 
  - `provider`: chiama l'API del tuo **intermediario** (Aruba/Namirial) tramite adapter incluso (richiede credenziali).
  - `pec`: invia via PEC all’indirizzo SDI secondo le specifiche (richiede account PEC).

> Nota legale: l’invio a SDI richiede canali ufficiali/PEC e responsabilità di conservazione. Questo progetto fornisce integrazioni **pronte all’uso** previa configurazione delle credenziali del tuo canale.

## Funzioni chiave
- **Layout fatture**: temi in `templates/invoice` + logo, intestazione, piedipagina, colonne configurabili.
- **Multi-magazzino**: tabella `depositi`, giacenze per deposito, trasferimenti inter-deposito.
- **Pagamenti a rate**: piano rate su documento con generazione scadenze multiple.
- **Fatturazione differita**: da DDT a fattura.
- **PDF & XML FatturaPA** con **firma CAdES** e **invio SDI**.
