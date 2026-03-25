import { useState, useMemo } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichBudgetplanung, enrichBuchungen } from '@/lib/enrich';
import type { EnrichedBuchungen } from '@/types/enriched';
import type { Buchungen, Budgetplanung } from '@/types/app';
import { LivingAppsService, extractRecordId } from '@/services/livingAppsService';
import { formatDate, formatCurrency } from '@/lib/formatters';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { BuchungenDialog } from '@/components/dialogs/BuchungenDialog';
import { BudgetplanungDialog } from '@/components/dialogs/BudgetplanungDialog';
import {
  IconAlertCircle, IconPlus, IconPencil, IconTrash,
  IconTrendingUp, IconTrendingDown, IconWallet,
  IconChevronLeft, IconChevronRight, IconReceipt,
  IconChartBar,
} from '@tabler/icons-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

// ---- Month helpers ----
function getMonthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}
function getMonthLabel(key: string) {
  const [y, m] = key.split('-');
  return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
}
function isSameMonth(dateStr: string | undefined, monthKey: string) {
  if (!dateStr) return false;
  return dateStr.startsWith(monthKey);
}

export default function DashboardOverview() {
  const {
    kategorien, lieferanten, budgetplanung, buchungen,
    kategorienMap, lieferantenMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedBudgetplanung = enrichBudgetplanung(budgetplanung, { kategorienMap });
  const enrichedBuchungen = enrichBuchungen(buchungen, { kategorienMap, lieferantenMap });

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<string>(getMonthKey(now));
  const [buchungDialog, setBuchungDialog] = useState<{ open: boolean; record?: EnrichedBuchungen | null }>({ open: false });
  const [budgetDialog, setBudgetDialog] = useState<{ open: boolean; record?: Budgetplanung | null }>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; type: 'buchung' | 'budget' } | null>(null);
  const [activeTab, setActiveTab] = useState<'buchungen' | 'budget'>('buchungen');

  // Available months from all buchungen + current month
  const availableMonths = useMemo(() => {
    const keys = new Set<string>([getMonthKey(now)]);
    buchungen.forEach(b => {
      if (b.fields.buchung_datum) keys.add(b.fields.buchung_datum.slice(0, 7));
    });
    budgetplanung.forEach(b => {
      if (b.fields.budget_monat) keys.add(b.fields.budget_monat.slice(0, 7));
    });
    return Array.from(keys).sort().reverse();
  }, [buchungen, budgetplanung]);

  const currentMonthBuchungen = useMemo(
    () => enrichedBuchungen.filter(b => isSameMonth(b.fields.buchung_datum, selectedMonth)),
    [enrichedBuchungen, selectedMonth]
  );

  const currentMonthBudgets = useMemo(
    () => enrichedBudgetplanung.filter(b => isSameMonth(b.fields.budget_monat, selectedMonth)),
    [enrichedBudgetplanung, selectedMonth]
  );

  const totalEinnahmen = useMemo(
    () => currentMonthBuchungen.filter(b => b.fields.buchung_typ?.key === 'einnahme').reduce((s, b) => s + (b.fields.buchung_betrag ?? 0), 0),
    [currentMonthBuchungen]
  );
  const totalAusgaben = useMemo(
    () => currentMonthBuchungen.filter(b => b.fields.buchung_typ?.key === 'ausgabe').reduce((s, b) => s + (b.fields.buchung_betrag ?? 0), 0),
    [currentMonthBuchungen]
  );
  const saldo = totalEinnahmen - totalAusgaben;
  const totalBudget = useMemo(
    () => currentMonthBudgets.reduce((s, b) => s + (b.fields.budget_betrag ?? 0), 0),
    [currentMonthBudgets]
  );

  // Per-category spending vs budget
  const categoryStats = useMemo(() => {
    const statMap = new Map<string, { name: string; spent: number; budgeted: number }>();
    kategorien.forEach(k => {
      statMap.set(k.record_id, { name: k.fields.kategorie_name ?? k.record_id, spent: 0, budgeted: 0 });
    });
    currentMonthBuchungen.forEach(b => {
      if (b.fields.buchung_typ?.key !== 'ausgabe') return;
      const kid = extractRecordId(b.fields.buchung_kategorie);
      if (!kid) return;
      const entry = statMap.get(kid);
      if (entry) entry.spent += b.fields.buchung_betrag ?? 0;
      else statMap.set(kid, { name: b.buchung_kategorieName || kid, spent: b.fields.buchung_betrag ?? 0, budgeted: 0 });
    });
    currentMonthBudgets.forEach(b => {
      const kid = extractRecordId(b.fields.budget_kategorie);
      if (!kid) return;
      const entry = statMap.get(kid);
      if (entry) entry.budgeted += b.fields.budget_betrag ?? 0;
    });
    return Array.from(statMap.values()).filter(e => e.spent > 0 || e.budgeted > 0).sort((a, b) => b.spent - a.spent);
  }, [currentMonthBuchungen, currentMonthBudgets, kategorien]);

  const monthIdx = availableMonths.indexOf(selectedMonth);
  const goPrev = () => { if (monthIdx < availableMonths.length - 1) setSelectedMonth(availableMonths[monthIdx + 1]); };
  const goNext = () => { if (monthIdx > 0) setSelectedMonth(availableMonths[monthIdx - 1]); };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'buchung') {
      await LivingAppsService.deleteBuchungenEntry(deleteTarget.id);
    } else {
      await LivingAppsService.deleteBudgetplanungEntry(deleteTarget.id);
    }
    setDeleteTarget(null);
    fetchAll();
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  return (
    <div className="space-y-6">
      {/* Month Navigator */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={goPrev}
            disabled={monthIdx >= availableMonths.length - 1}
            className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-accent transition-colors disabled:opacity-30"
          >
            <IconChevronLeft size={16} />
          </button>
          <h2 className="text-xl font-bold min-w-[180px] text-center">{getMonthLabel(selectedMonth)}</h2>
          <button
            onClick={goNext}
            disabled={monthIdx <= 0}
            className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-accent transition-colors disabled:opacity-30"
          >
            <IconChevronRight size={16} />
          </button>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setBudgetDialog({ open: true, record: null })}
            className="gap-1.5"
          >
            <IconChartBar size={15} className="shrink-0" />
            <span className="hidden sm:inline">Budget planen</span>
            <span className="sm:hidden">Budget</span>
          </Button>
          <Button
            size="sm"
            onClick={() => setBuchungDialog({ open: true, record: null })}
            className="gap-1.5"
          >
            <IconPlus size={15} className="shrink-0" />
            <span className="hidden sm:inline">Buchung erfassen</span>
            <span className="sm:hidden">Buchung</span>
          </Button>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-card border border-border rounded-2xl p-4 overflow-hidden">
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
            <IconTrendingUp size={14} className="shrink-0 text-emerald-500" />
            Einnahmen
          </div>
          <div className="text-xl font-bold text-emerald-600 truncate">{formatCurrency(totalEinnahmen)}</div>
          <div className="text-xs text-muted-foreground mt-0.5">{currentMonthBuchungen.filter(b => b.fields.buchung_typ?.key === 'einnahme').length} Buchungen</div>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 overflow-hidden">
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
            <IconTrendingDown size={14} className="shrink-0 text-red-500" />
            Ausgaben
          </div>
          <div className="text-xl font-bold text-red-600 truncate">{formatCurrency(totalAusgaben)}</div>
          <div className="text-xs text-muted-foreground mt-0.5">{currentMonthBuchungen.filter(b => b.fields.buchung_typ?.key === 'ausgabe').length} Buchungen</div>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 overflow-hidden">
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
            <IconWallet size={14} className="shrink-0" />
            Saldo
          </div>
          <div className={`text-xl font-bold truncate ${saldo >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
            {formatCurrency(saldo)}
          </div>
          <div className="text-xs text-muted-foreground mt-0.5">Einnahmen − Ausgaben</div>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 overflow-hidden">
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
            <IconChartBar size={14} className="shrink-0 text-primary" />
            Geplantes Budget
          </div>
          <div className="text-xl font-bold truncate text-foreground">{formatCurrency(totalBudget)}</div>
          <div className="text-xs text-muted-foreground mt-0.5">
            {totalBudget > 0
              ? `${Math.round((totalAusgaben / totalBudget) * 100)}% ausgeschöpft`
              : `${currentMonthBudgets.length} Budgets`}
          </div>
        </div>
      </div>

      {/* Tab navigation */}
      <div className="flex gap-1 border-b border-border">
        <button
          onClick={() => setActiveTab('buchungen')}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
            activeTab === 'buchungen' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          Buchungen ({currentMonthBuchungen.length})
        </button>
        <button
          onClick={() => setActiveTab('budget')}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
            activeTab === 'budget' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          Budget & Kategorien
        </button>
      </div>

      {/* Buchungen Tab */}
      {activeTab === 'buchungen' && (
        <div className="space-y-3">
          {currentMonthBuchungen.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-4 bg-card border border-border rounded-2xl">
              <IconReceipt size={48} stroke={1.5} className="text-muted-foreground" />
              <div className="text-center">
                <p className="font-semibold text-foreground">Keine Buchungen</p>
                <p className="text-sm text-muted-foreground">Erfassen Sie Ihre erste Buchung für diesen Monat</p>
              </div>
              <Button size="sm" onClick={() => setBuchungDialog({ open: true, record: null })} className="gap-1.5">
                <IconPlus size={15} />
                Buchung erfassen
              </Button>
            </div>
          ) : (
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left px-4 py-3 font-medium text-muted-foreground">Datum</th>
                      <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell">Typ</th>
                      <th className="text-left px-4 py-3 font-medium text-muted-foreground">Kategorie</th>
                      <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">Lieferant</th>
                      <th className="text-right px-4 py-3 font-medium text-muted-foreground">Betrag</th>
                      <th className="px-4 py-3 w-20"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentMonthBuchungen
                      .slice()
                      .sort((a, b) => (b.fields.buchung_datum ?? '').localeCompare(a.fields.buchung_datum ?? ''))
                      .map(b => (
                        <tr key={b.record_id} className="border-b border-border last:border-0 hover:bg-accent/30 transition-colors">
                          <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                            {formatDate(b.fields.buchung_datum)}
                          </td>
                          <td className="px-4 py-3 hidden sm:table-cell">
                            {b.fields.buchung_typ?.key === 'einnahme' ? (
                              <Badge className="bg-emerald-100 text-emerald-700 border-0 text-xs">Einnahme</Badge>
                            ) : (
                              <Badge className="bg-red-100 text-red-700 border-0 text-xs">Ausgabe</Badge>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium truncate max-w-[140px]">
                              {b.buchung_kategorieName || <span className="text-muted-foreground">—</span>}
                            </div>
                            {b.fields.buchung_beschreibung && (
                              <div className="text-xs text-muted-foreground truncate max-w-[140px]">{b.fields.buchung_beschreibung}</div>
                            )}
                          </td>
                          <td className="px-4 py-3 hidden md:table-cell text-muted-foreground truncate max-w-[120px]">
                            {b.buchung_lieferantName || '—'}
                          </td>
                          <td className={`px-4 py-3 text-right font-semibold whitespace-nowrap ${
                            b.fields.buchung_typ?.key === 'einnahme' ? 'text-emerald-600' : 'text-red-600'
                          }`}>
                            {b.fields.buchung_typ?.key === 'einnahme' ? '+' : '−'}
                            {formatCurrency(b.fields.buchung_betrag)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1 justify-end">
                              <button
                                onClick={() => setBuchungDialog({ open: true, record: b })}
                                className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                              >
                                <IconPencil size={14} />
                              </button>
                              <button
                                onClick={() => setDeleteTarget({ id: b.record_id, type: 'buchung' })}
                                className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                              >
                                <IconTrash size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Budget & Kategorien Tab */}
      {activeTab === 'budget' && (
        <div className="space-y-4">
          {/* Chart: Ausgaben vs Budget */}
          {categoryStats.length > 0 && (
            <div className="bg-card border border-border rounded-2xl p-4 overflow-hidden">
              <h3 className="text-sm font-semibold mb-4">Ausgaben vs. Budget nach Kategorie</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={categoryStats} margin={{ top: 0, right: 8, left: 0, bottom: 0 }}>
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                  />
                  <YAxis hide />
                  <Tooltip
                    formatter={(value: number, name: string) => [formatCurrency(value), name === 'spent' ? 'Ausgaben' : 'Budget']}
                    contentStyle={{ backgroundColor: 'var(--background)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }}
                    labelStyle={{ fontWeight: 600 }}
                  />
                  <Bar dataKey="budgeted" name="Budget" fill="var(--primary)" opacity={0.25} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="spent" name="Ausgaben" radius={[4, 4, 0, 0]}>
                    {categoryStats.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={entry.budgeted > 0 && entry.spent > entry.budgeted ? '#ef4444' : 'var(--primary)'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Per-category rows */}
          {categoryStats.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-4 bg-card border border-border rounded-2xl">
              <IconChartBar size={48} stroke={1.5} className="text-muted-foreground" />
              <div className="text-center">
                <p className="font-semibold text-foreground">Kein Budget geplant</p>
                <p className="text-sm text-muted-foreground">Planen Sie Ihr Budget für diesen Monat</p>
              </div>
              <Button size="sm" onClick={() => setBudgetDialog({ open: true, record: null })} className="gap-1.5">
                <IconPlus size={15} />
                Budget hinzufügen
              </Button>
            </div>
          ) : (
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              {categoryStats.map((cat, idx) => {
                const pct = cat.budgeted > 0 ? Math.min((cat.spent / cat.budgeted) * 100, 100) : 0;
                const over = cat.budgeted > 0 && cat.spent > cat.budgeted;
                return (
                  <div
                    key={idx}
                    className="px-4 py-3 border-b border-border last:border-0"
                  >
                    <div className="flex items-center gap-3 mb-1.5">
                      <span className="font-medium text-sm min-w-0 flex-1 truncate">{cat.name}</span>
                      <span className={`text-sm font-semibold shrink-0 ${over ? 'text-red-600' : 'text-foreground'}`}>
                        {formatCurrency(cat.spent)}
                      </span>
                      {cat.budgeted > 0 && (
                        <span className="text-xs text-muted-foreground shrink-0">/ {formatCurrency(cat.budgeted)}</span>
                      )}
                    </div>
                    {cat.budgeted > 0 && (
                      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${over ? 'bg-red-500' : 'bg-primary'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Budget entries list */}
          {currentMonthBudgets.length > 0 && (
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                <span className="font-semibold text-sm">Geplante Budgets</span>
                <Button size="sm" variant="ghost" onClick={() => setBudgetDialog({ open: true, record: null })} className="gap-1 h-7 text-xs">
                  <IconPlus size={13} />
                  Hinzufügen
                </Button>
              </div>
              {currentMonthBudgets.map(b => (
                <div key={b.record_id} className="flex items-center gap-3 px-4 py-3 border-b border-border last:border-0">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm truncate">{b.budget_kategorieName || 'Keine Kategorie'}</div>
                    {b.fields.budget_notizen && (
                      <div className="text-xs text-muted-foreground truncate">{b.fields.budget_notizen}</div>
                    )}
                  </div>
                  <span className="font-semibold text-sm shrink-0">{formatCurrency(b.fields.budget_betrag)}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => setBudgetDialog({ open: true, record: b })}
                      className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                    >
                      <IconPencil size={14} />
                    </button>
                    <button
                      onClick={() => setDeleteTarget({ id: b.record_id, type: 'budget' })}
                      className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <IconTrash size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Buchungen Dialog */}
      <BuchungenDialog
        open={buchungDialog.open}
        onClose={() => setBuchungDialog({ open: false })}
        onSubmit={async (fields: Buchungen['fields']) => {
          if (buchungDialog.record) {
            await LivingAppsService.updateBuchungenEntry(buchungDialog.record.record_id, fields);
          } else {
            // Pre-fill current month date if empty
            if (!fields.buchung_datum) {
              fields = { ...fields, buchung_datum: selectedMonth + '-01' };
            }
            await LivingAppsService.createBuchungenEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={buchungDialog.record?.fields}
        kategorienList={kategorien}
        lieferantenList={lieferanten}
        enablePhotoScan={AI_PHOTO_SCAN['Buchungen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Buchungen']}
      />

      {/* Budgetplanung Dialog */}
      <BudgetplanungDialog
        open={budgetDialog.open}
        onClose={() => setBudgetDialog({ open: false })}
        onSubmit={async (fields: Budgetplanung['fields']) => {
          if (budgetDialog.record) {
            await LivingAppsService.updateBudgetplanungEntry(budgetDialog.record.record_id, fields);
          } else {
            if (!fields.budget_monat) {
              fields = { ...fields, budget_monat: selectedMonth + '-01' };
            }
            await LivingAppsService.createBudgetplanungEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={budgetDialog.record
          ? budgetDialog.record.fields
          : { budget_monat: selectedMonth + '-01' }}
        kategorienList={kategorien}
        enablePhotoScan={AI_PHOTO_SCAN['Budgetplanung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Budgetplanung']}
      />

      {/* Delete Confirm */}
      <ConfirmDialog
        open={!!deleteTarget}
        title="Eintrag löschen"
        description="Möchten Sie diesen Eintrag wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden."
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">{error.message}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>Erneut versuchen</Button>
    </div>
  );
}
