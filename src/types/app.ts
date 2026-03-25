// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Kategorien {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    kategorie_name?: string;
    kategorie_typ?: LookupValue;
    kategorie_beschreibung?: string;
  };
}

export interface Lieferanten {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    firmenname?: string;
    kontakt_vorname?: string;
    kontakt_nachname?: string;
    telefon?: string;
    email?: string;
    strasse?: string;
    hausnummer?: string;
    plz?: string;
    stadt?: string;
    notizen_lieferant?: string;
  };
}

export interface Budgetplanung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    budget_betrag?: number;
    budget_notizen?: string;
    budget_monat?: string; // Format: YYYY-MM-DD oder ISO String
    budget_kategorie?: string; // applookup -> URL zu 'Kategorien' Record
  };
}

export interface Buchungen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    buchung_datum?: string; // Format: YYYY-MM-DD oder ISO String
    buchung_typ?: LookupValue;
    buchung_betrag?: number;
    buchung_kategorie?: string; // applookup -> URL zu 'Kategorien' Record
    buchung_lieferant?: string; // applookup -> URL zu 'Lieferanten' Record
    buchung_beschreibung?: string;
    zahlungsmethode?: LookupValue;
    gebucht_von?: string;
    beleg?: string;
  };
}

export const APP_IDS = {
  KATEGORIEN: '69c3bd362284a02d8606e8c9',
  LIEFERANTEN: '69c3bd3b777a217e3069cbe3',
  BUDGETPLANUNG: '69c3bd3c41c4bc163878a7f7',
  BUCHUNGEN: '69c3bd3d2985423b0754e115',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  kategorien: {
    kategorie_typ: [{ key: "ausgabe", label: "Ausgabe" }, { key: "einnahme", label: "Einnahme" }],
  },
  buchungen: {
    buchung_typ: [{ key: "ausgabe", label: "Ausgabe" }, { key: "einnahme", label: "Einnahme" }],
    zahlungsmethode: [{ key: "bar", label: "Bar" }, { key: "ec_karte", label: "EC-Karte" }, { key: "kreditkarte", label: "Kreditkarte" }, { key: "ueberweisung", label: "Überweisung" }, { key: "sonstige", label: "Sonstige" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'kategorien': {
    'kategorie_name': 'string/text',
    'kategorie_typ': 'lookup/radio',
    'kategorie_beschreibung': 'string/textarea',
  },
  'lieferanten': {
    'firmenname': 'string/text',
    'kontakt_vorname': 'string/text',
    'kontakt_nachname': 'string/text',
    'telefon': 'string/tel',
    'email': 'string/email',
    'strasse': 'string/text',
    'hausnummer': 'string/text',
    'plz': 'string/text',
    'stadt': 'string/text',
    'notizen_lieferant': 'string/textarea',
  },
  'budgetplanung': {
    'budget_betrag': 'number',
    'budget_notizen': 'string/textarea',
    'budget_monat': 'date/date',
    'budget_kategorie': 'applookup/select',
  },
  'buchungen': {
    'buchung_datum': 'date/date',
    'buchung_typ': 'lookup/radio',
    'buchung_betrag': 'number',
    'buchung_kategorie': 'applookup/select',
    'buchung_lieferant': 'applookup/select',
    'buchung_beschreibung': 'string/textarea',
    'zahlungsmethode': 'lookup/select',
    'gebucht_von': 'string/text',
    'beleg': 'file',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateKategorien = StripLookup<Kategorien['fields']>;
export type CreateLieferanten = StripLookup<Lieferanten['fields']>;
export type CreateBudgetplanung = StripLookup<Budgetplanung['fields']>;
export type CreateBuchungen = StripLookup<Buchungen['fields']>;