import type { EnrichedBuchungen, EnrichedBudgetplanung } from '@/types/enriched';
import type { Buchungen, Budgetplanung, Kategorien, Lieferanten } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => String(r.fields[f] ?? '')).join(' ').trim();
}

interface BudgetplanungMaps {
  kategorienMap: Map<string, Kategorien>;
}

export function enrichBudgetplanung(
  budgetplanung: Budgetplanung[],
  maps: BudgetplanungMaps
): EnrichedBudgetplanung[] {
  return budgetplanung.map(r => ({
    ...r,
    budget_kategorieName: resolveDisplay(r.fields.budget_kategorie, maps.kategorienMap, 'kategorie_name'),
  }));
}

interface BuchungenMaps {
  kategorienMap: Map<string, Kategorien>;
  lieferantenMap: Map<string, Lieferanten>;
}

export function enrichBuchungen(
  buchungen: Buchungen[],
  maps: BuchungenMaps
): EnrichedBuchungen[] {
  return buchungen.map(r => ({
    ...r,
    buchung_kategorieName: resolveDisplay(r.fields.buchung_kategorie, maps.kategorienMap, 'kategorie_name'),
    buchung_lieferantName: resolveDisplay(r.fields.buchung_lieferant, maps.lieferantenMap, 'firmenname'),
  }));
}
