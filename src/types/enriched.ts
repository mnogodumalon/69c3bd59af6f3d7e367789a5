import type { Buchungen, Budgetplanung } from './app';

export type EnrichedBudgetplanung = Budgetplanung & {
  budget_kategorieName: string;
};

export type EnrichedBuchungen = Buchungen & {
  buchung_kategorieName: string;
  buchung_lieferantName: string;
};
