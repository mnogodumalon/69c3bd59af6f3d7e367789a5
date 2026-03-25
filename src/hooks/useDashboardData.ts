import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Kategorien, Lieferanten, Budgetplanung, Buchungen } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [kategorien, setKategorien] = useState<Kategorien[]>([]);
  const [lieferanten, setLieferanten] = useState<Lieferanten[]>([]);
  const [budgetplanung, setBudgetplanung] = useState<Budgetplanung[]>([]);
  const [buchungen, setBuchungen] = useState<Buchungen[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [kategorienData, lieferantenData, budgetplanungData, buchungenData] = await Promise.all([
        LivingAppsService.getKategorien(),
        LivingAppsService.getLieferanten(),
        LivingAppsService.getBudgetplanung(),
        LivingAppsService.getBuchungen(),
      ]);
      setKategorien(kategorienData);
      setLieferanten(lieferantenData);
      setBudgetplanung(budgetplanungData);
      setBuchungen(buchungenData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [kategorienData, lieferantenData, budgetplanungData, buchungenData] = await Promise.all([
          LivingAppsService.getKategorien(),
          LivingAppsService.getLieferanten(),
          LivingAppsService.getBudgetplanung(),
          LivingAppsService.getBuchungen(),
        ]);
        setKategorien(kategorienData);
        setLieferanten(lieferantenData);
        setBudgetplanung(budgetplanungData);
        setBuchungen(buchungenData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  const kategorienMap = useMemo(() => {
    const m = new Map<string, Kategorien>();
    kategorien.forEach(r => m.set(r.record_id, r));
    return m;
  }, [kategorien]);

  const lieferantenMap = useMemo(() => {
    const m = new Map<string, Lieferanten>();
    lieferanten.forEach(r => m.set(r.record_id, r));
    return m;
  }, [lieferanten]);

  return { kategorien, setKategorien, lieferanten, setLieferanten, budgetplanung, setBudgetplanung, buchungen, setBuchungen, loading, error, fetchAll, kategorienMap, lieferantenMap };
}