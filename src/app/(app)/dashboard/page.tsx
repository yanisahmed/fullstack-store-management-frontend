'use client';
import Link from 'next/link';
import { ReactElement, useEffect, useState } from 'react';
import { SaleDetailModal } from '@/components/SaleDetailModal';
import { Badge, Button, Card, Empty, fmtDate, Loading, Modal, money, PageHeader, Table } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { Key, useI18n } from '@/lib/i18n';
import { Customer, Paged, SaleRow, SalesSummary, Supplier } from '@/lib/types';
import { formatQty } from '@/lib/units';
import { useFetch } from '@/lib/useFetch';

interface StockSummary { totals: { products: number; pcs: number; kg: number; ft: number; costValue: number; retailValue: number }; outOfStock: number; lowStock: { _id: string; name: string; unit: 'pcs' | 'kg' | 'ft'; stock: number; lowStockThreshold: number }[] }

type WidgetId = 'salesSummary' | 'salesList' | 'month' | 'profit' | 'owe' | 'owed' | 'products' | 'inStock' | 'stockValue' | 'low' | 'unpaid' | 'oweList';

interface Widget { id: WidgetId; label: Key; available: boolean }

const storeKey = (uid?: string) => `dash.hidden.${uid ?? 'anon'}`;

export default function Dashboard() {
  const { hasModule, store, user, isRole } = useAuth();
  const { t } = useI18n();
  const stock = useFetch<StockSummary>(hasModule('products') ? '/products/stock-summary' : null);
  const dues = useFetch<Customer[]>(hasModule('customers') ? '/customers?hasDue=true' : null);
  const sales = useFetch<Paged<SaleRow>>(hasModule('sales') ? '/sales?limit=10&preset=today' : null);
  const today = useFetch<SalesSummary>(hasModule('sales') ? '/sales/summary?preset=today' : null);
  const month = useFetch<SalesSummary>(hasModule('sales') ? '/sales/summary?preset=this_month' : null);
  const owes = hasModule('suppliers') && isRole('admin', 'manager');
  const owed = useFetch<Supplier[]>(owes ? '/suppliers?hasDue=true' : null);
  const totalDue = dues.data?.reduce((s, c) => s + c.dueBalance, 0) ?? 0;
  const totalOwed = owed.data?.reduce((s, c) => s + c.dueBalance, 0) ?? 0;

  const [hidden, setHidden] = useState<Set<WidgetId>>(new Set());
  const [ready, setReady] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [openId, setOpenId] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storeKey(user?._id));
      if (raw) setHidden(new Set(JSON.parse(raw) as WidgetId[]));
    } catch { /* ignore unreadable prefs */ }
    setReady(true);
  }, [user?._id]);

  const save = (next: Set<WidgetId>) => {
    setHidden(next);
    try { localStorage.setItem(storeKey(user?._id), JSON.stringify([...next])); } catch { /* ignore */ }
  };
  const toggle = (id: WidgetId) => { const n = new Set(hidden); if (n.has(id)) n.delete(id); else n.add(id); save(n); };
  const show = (id: WidgetId) => !hidden.has(id);

  const products = hasModule('products');
  const customers = hasModule('customers');
  const salesMod = hasModule('sales');
  const s = today.data;

  const widgets: { group: Key; list: Widget[] }[] = [
    { group: 'd.stats', list: [
      { id: 'salesSummary', label: 'w.salesSummary', available: salesMod },
      { id: 'month', label: 'w.month', available: salesMod },
      { id: 'profit', label: 'w.profit', available: salesMod },
      { id: 'owe', label: 'w.owe', available: customers },
      { id: 'owed', label: 'w.owed', available: owes },
      { id: 'products', label: 'w.products', available: products },
      { id: 'inStock', label: 'w.inStock', available: products },
      { id: 'stockValue', label: 'w.stockValue', available: products },
    ] },
    { group: 'd.sections', list: [
      { id: 'salesList', label: 'w.salesList', available: salesMod },
      { id: 'low', label: 'w.low', available: products },
      { id: 'unpaid', label: 'w.unpaid', available: customers },
      { id: 'oweList', label: 'w.oweList', available: owes },
    ] },
  ];

  const cards = [
    month.data && { id: 'month' as WidgetId, node: <Stat label={t('d.month', { n: month.data.count })} value={money(month.data.total)} /> },
    month.data?.profit !== undefined && { id: 'profit' as WidgetId, node: <Stat label={t('d.profitMonth')} value={money(month.data.profit)} /> },
    customers && dues.data && { id: 'owe' as WidgetId, node: <Stat label={t('d.owe')} value={money(totalDue)} warn={totalDue > 0} /> },
    owed.data && { id: 'owed' as WidgetId, node: <Stat label={t('su.owe')} value={money(totalOwed)} warn={totalOwed > 0} /> },
    stock.data && { id: 'products' as WidgetId, node: <Stat label={t('d.products')} value={String(stock.data.totals.products)} /> },
    stock.data && { id: 'inStock' as WidgetId, node: <Stat label={t('d.inStock')} value={[stock.data.totals.pcs ? formatQty(stock.data.totals.pcs, 'pcs') : '', stock.data.totals.kg ? formatQty(stock.data.totals.kg, 'kg') : '', stock.data.totals.ft ? formatQty(stock.data.totals.ft, 'ft') : ''].filter(Boolean).join(' + ') || '0'} /> },
    stock.data && { id: 'stockValue' as WidgetId, node: <Stat label={t('d.stockValue')} value={money(stock.data.totals.costValue)} /> },
  ].filter(Boolean) as { id: WidgetId; node: ReactElement }[];
  const visibleCards = cards.filter((c) => show(c.id));

  return (
    <>
      <PageHeader title={t('d.welcome', { name: user?.name.split(' ')[0] ?? '' })} sub={store?.name}
        action={<Button variant="ghost" onClick={() => setCustomizing(true)}>{t('d.customize')}</Button>} />
      {!hasModule('products') && !hasModule('sales') && !hasModule('customers') && (
        <Card><Empty>{t('d.noModules')} <Link href="/billing" className="font-medium text-brand">{t('d.choosePlan')}</Link> {t('d.toStart')}</Empty></Card>
      )}

      {/* Today's sales: the same summary strip and full table as the sales history page */}
      {salesMod && show('salesSummary') && s && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <Stat label={t('sh.sales')} value={String(s.count)} />
          <Stat label={t('sh.totalSold')} value={money(s.total)} />
          <Stat label={t('sh.received')} value={money(s.paid)} />
          <Stat label={t('sh.addedDues')} value={money(s.due)} warn={s.due > 0} />
          {s.profit !== undefined && <Stat label={t('sh.profit')} value={money(s.profit)} />}
        </div>
      )}

      {salesMod && show('salesList') && (
        <Card className="mb-6">
          <h2 className="px-4 pt-4 font-semibold">{t('d.todaySales')}</h2>
          {sales.loading ? <Loading /> : !sales.data?.items.length ? <Empty>{t('d.noSales')} <Link href="/sales/new" className="font-medium text-brand">{t('d.firstSale')}</Link></Empty> : (
            <Table head={[t('sh.invoice'), t('c.date'), t('th.customer'), t('c.method'), t('c.total'), t('c.paid'), t('c.due')]}>
              {sales.data.items.map((r) => (
                <tr key={r._id}>
                  <td className="num font-medium"><button className="text-brand hover:underline" onClick={() => setOpenId(r._id)}>{r.invoiceNo}</button></td><td className="whitespace-nowrap">{fmtDate(r.createdAt)}</td><td>{r.customerId?.name ?? t('c.walkin')}</td><td>{t(`pm.${r.paymentMethod}` as Key)}</td>
                  <td className="num">{money(r.total)}</td><td className="num">{money(r.paidAmount)}</td><td className={`num ${r.dueAmount ? 'font-medium text-marigold' : 'text-ink-muted'}`}>{money(r.dueAmount)}</td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      )}

      {ready && visibleCards.length > 0 && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {visibleCards.map((c) => c.node)}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        {products && show('low') && (
          <Card>
            <h2 className="px-4 pt-4 font-semibold">{t('d.low')}</h2>
            {stock.loading ? <Loading /> : !stock.data?.lowStock.length ? <Empty>{t('d.allAbove')}</Empty> : (
              <Table head={[t('th.product'), t('d.left'), '']}>
                {stock.data.lowStock.slice(0, 8).map((p) => (
                  <tr key={p._id}><td>{p.name}</td><td className="num">{formatQty(p.stock, p.unit)}</td><td>{p.stock === 0 ? <Badge kind="bad">{t('d.out')}</Badge> : <Badge kind="warn">{t('d.lowBadge')}</Badge>}</td></tr>
                ))}
              </Table>
            )}
          </Card>
        )}
        {customers && show('unpaid') && (
          <Card>
            <h2 className="px-4 pt-4 font-semibold">{t('d.unpaid')}</h2>
            {dues.loading ? <Loading /> : !dues.data?.length ? <Empty>{t('d.nobody')}</Empty> : (
              <Table head={[t('th.customer'), t('c.due')]}>
                {[...dues.data].sort((a, b) => b.dueBalance - a.dueBalance).slice(0, 8).map((c) => (
                  <tr key={c._id}><td><Link href={`/customers/${c._id}`} className="font-medium text-brand">{c.name}</Link></td><td className="num font-medium text-marigold">{money(c.dueBalance)}</td></tr>
                ))}
              </Table>
            )}
          </Card>
        )}
        {owed.data && show('oweList') && (
          <Card>
            <h2 className="px-4 pt-4 font-semibold">{t('su.oweList')}</h2>
            {!owed.data.length ? <Empty>{t('su.nobodyOwed')}</Empty> : (
              <Table head={[t('su.company'), t('c.due')]}>
                {[...owed.data].sort((a, b) => b.dueBalance - a.dueBalance).slice(0, 8).map((s) => (
                  <tr key={s._id}><td><Link href={`/suppliers/${s._id}`} className="font-medium text-brand">{s.name}</Link></td><td className="num font-medium text-marigold">{money(s.dueBalance)}</td></tr>
                ))}
              </Table>
            )}
          </Card>
        )}
      </div>

      {customizing && (
        <Modal title={t('d.customizeTitle')} onClose={() => setCustomizing(false)}>
          <p className="mb-4 text-sm text-ink-muted">{t('d.customizeHint')}</p>
          <div className="space-y-4">
            {widgets.map(({ group, list }) => {
              const shown = list.filter((w) => w.available);
              if (!shown.length) return null;
              return (
                <fieldset key={group}>
                  <legend className="mb-2 text-sm font-medium text-ink-soft">{t(group)}</legend>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {shown.map((w) => (
                      <label key={w.id} className="flex cursor-pointer items-center gap-2.5 rounded-md border border-ink-line px-3 py-2 text-sm hover:bg-paper">
                        <input type="checkbox" checked={show(w.id)} onChange={() => toggle(w.id)} />
                        {t(w.label)}
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            })}
          </div>
          <div className="mt-5 flex justify-between">
            <Button type="button" variant="ghost" onClick={() => save(new Set())}>{t('d.reset')}</Button>
            <Button type="button" onClick={() => setCustomizing(false)}>{t('c.save')}</Button>
          </div>
        </Modal>
      )}

      {openId && <SaleDetailModal id={openId} onClose={() => setOpenId('')} />}
    </>
  );
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <Card className={`p-4 ${warn ? 'border-marigold/40' : ''}`}>
      <div className="text-sm text-ink-muted">{label}</div>
      <div className={`num mt-1 text-2xl font-semibold ${warn ? 'text-marigold' : ''}`}>{value}</div>
    </Card>
  );
}
