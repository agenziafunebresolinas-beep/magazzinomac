PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS contatti (
  id INTEGER PRIMARY KEY,
  tipo TEXT NOT NULL CHECK(tipo IN ('cliente','fornitore','entrambi')),
  codice TEXT UNIQUE NOT NULL,
  denominazione TEXT NOT NULL,
  piva TEXT, cf TEXT,
  indirizzo TEXT, cap TEXT, citta TEXT, provincia TEXT, nazione TEXT,
  email TEXT, pec TEXT, sdi TEXT, telefono TEXT,
  pagamento_preferito TEXT, iban TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS articoli (
  id INTEGER PRIMARY KEY,
  codice TEXT UNIQUE NOT NULL,
  descrizione TEXT NOT NULL,
  um TEXT NOT NULL,
  prezzo_costo REAL NOT NULL DEFAULT 0,
  prezzo_netto_no_iva REAL NOT NULL DEFAULT 0,
  aliquota_iva REAL NOT NULL DEFAULT 22,
  barcode_qr TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS depositi (
  id INTEGER PRIMARY KEY,
  codice TEXT UNIQUE NOT NULL,
  descrizione TEXT NOT NULL
);

INSERT OR IGNORE INTO depositi(id,codice,descrizione) VALUES (1,'PRINC','Deposito principale');

CREATE TABLE IF NOT EXISTS giacenze (
  articolo_id INTEGER NOT NULL REFERENCES articoli(id) ON DELETE CASCADE,
  deposito_id INTEGER NOT NULL REFERENCES depositi(id) ON DELETE CASCADE,
  quantita REAL NOT NULL DEFAULT 0,
  costo_medio REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (articolo_id, deposito_id)
);

CREATE TABLE IF NOT EXISTS mov_mag (
  id INTEGER PRIMARY KEY,
  data TEXT NOT NULL,
  articolo_id INTEGER NOT NULL REFERENCES articoli(id),
  deposito_id INTEGER NOT NULL REFERENCES depositi(id),
  qta REAL NOT NULL,
  prezzo_costo REAL NOT NULL,
  tipo TEXT NOT NULL CHECK(tipo IN ('carico','scarico','trasferimento+','trasferimento-','rettifica')),
  documento_ref TEXT,
  contatto_id INTEGER REFERENCES contatti(id)
);

CREATE TABLE IF NOT EXISTS documenti (
  id INTEGER PRIMARY KEY,
  tipo TEXT NOT NULL CHECK(tipo IN ('FATTURA_EMESSA','FATTURA_FORNITORE','DDT','BOLLA_CARICO','BOLLA_SCARICO','ORDINE_CLIENTE','ORDINE_FORNITORE','TRASFERIMENTO_INTERNO')),
  numero TEXT NOT NULL,
  data TEXT NOT NULL,
  contatto_id INTEGER REFERENCES contatti(id),
  imponibile REAL NOT NULL DEFAULT 0,
  iva REAL NOT NULL DEFAULT 0,
  totale REAL NOT NULL DEFAULT 0,
  stato TEXT NOT NULL DEFAULT 'BOZZA',
  saldo_residuo REAL NOT NULL DEFAULT 0,
  pdf_path TEXT,
  xml_path TEXT,
  note TEXT
);

CREATE TABLE IF NOT EXISTS righe_documento (
  id INTEGER PRIMARY KEY,
  documento_id INTEGER NOT NULL REFERENCES documenti(id) ON DELETE CASCADE,
  articolo_id INTEGER REFERENCES articoli(id),
  deposito_id INTEGER REFERENCES depositi(id),
  descrizione TEXT NOT NULL,
  qta REAL NOT NULL, um TEXT NOT NULL,
  prezzo_unitario REAL NOT NULL,
  sconto_percent REAL NOT NULL DEFAULT 0,
  aliquota_iva REAL NOT NULL
);

-- Piani di pagamento (rate)
CREATE TABLE IF NOT EXISTS piani_pagamento (
  id INTEGER PRIMARY KEY,
  documento_id INTEGER NOT NULL REFERENCES documenti(id) ON DELETE CASCADE,
  descrizione TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS rate (
  id INTEGER PRIMARY KEY,
  piano_id INTEGER NOT NULL REFERENCES piani_pagamento(id) ON DELETE CASCADE,
  data_scadenza TEXT NOT NULL,
  importo REAL NOT NULL,
  saldato INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS scadenze (
  id INTEGER PRIMARY KEY,
  documento_id INTEGER NOT NULL REFERENCES documenti(id) ON DELETE CASCADE,
  data_scadenza TEXT NOT NULL,
  importo REAL NOT NULL,
  direzione TEXT NOT NULL CHECK(direzione IN ('incasso','pagamento')),
  saldato INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS prima_nota (
  id INTEGER PRIMARY KEY,
  data TEXT NOT NULL,
  conto_dare TEXT NOT NULL,
  conto_avere TEXT NOT NULL,
  importo REAL NOT NULL,
  riferimento TEXT
);
