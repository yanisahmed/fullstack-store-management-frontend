'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { DateFilter } from '@/components/DateFilter';
import { PurchaseDetailModal, PurchaseModal } from '@/components/PurchaseModal';
import { SupplierModal } from '@/components/SupplierModal';
import { Badge, Button, Card, Empty, Field, fmtDate, inputCls, Loading, Modal, money, Notice, PageHeader, Table } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { buildQuery, dateParams, defaultDateFilter } from '@/lib/dateFilter';
import { Key, useI18n } from '@/lib/i18n';
import { Supplier, SupplierLedgerEntry } from '@/lib/types';
import { useFetch } from '@/lib/useFetch';

const METHODS = ['cash', 'bank', 'bkash', 'nagad', 'other'];

export default function SupplierDetail() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const { isRole } = useAuth();
  const info = useFetch<{ supplier: Supplier; summary: { totalPurchased: number; totalPaid: number; opening: number; currentDue: number } }>(`/suppliers/${id}`);
  const [date, setDate] = useState(defaultDateFilter('all'));
  const [entryType, setEntryType] = useState('');
  const ledger = useFetch<{ entries: SupplierLedgerEntry[]; totals: { purchased: number; paid: number } }>(`/suppliers/${id}/ledger?${buildQuery({ ...dateParams(date), type: entryType })}`);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [note, setNote] = useState('');
  const [modal, setModal] = useState<'edit' | 'purchase' | 'adjust' | null>(null);
  const [viewPurchase, setViewPurchase] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  if (!isRole('admin', 'manager')) return <Notice>{t('err.FORBIDDEN')}</Notice>;

  const refresh = () => { info.reload(); ledger.reload(); };
  async function pay(e: FormEvent) {
    e.preventDefault();
    try {
      await api(`/suppliers/${id}/payments`, { method: 'POST', body: { amount: +amount, method, note: note || undefined } });
      setAmount(''); setNote(''); setMsg({ kind: 'success', text: t('su.paid') }); refresh();
    } catch (err) { setMsg({ kind: 'error', text: (err as Error).message }); }
  }

  if (info.loading) return <Loading />;
  if (!info.data) return <Notice>{info.error || t('su.notFound')}</Notice>;
  const { supplier: s, summary: sm } = info.data;
  const badge = (e: SupplierLedgerEntry) => e.type === 'purchase' ? <Badge kind="warn">{t('sl.purchase')}</Badge> : e.type === 'payment' ? <Badge kind="ok">{t('sl.payment')}</Badge> : <Badge>{t(`sl.${e.type}` as Key)}</Badge>;

  return (
    <>
      <Link href="/suppliers" className="mb-2 inline-block text-sm text-brand">{t('su.back')}</Link>
      <PageHeader title={s.name} sub={[s.contactPerson, s.phone, s.address].filter(Boolean).join(' • ') || undefined}
        action={<div className="flex flex-wrap gap-2"><Button variant="ghost" onClick={() => setModal('edit')}>{t('c.edit')}</Button><Button variant="ghost" onClick={() => setModal('adjust')}>{t('su.adjust')}</Button><Button onClick={() => setModal('purchase')}>{t('su.newPurchase')}</Button></div>} />
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card className="p-4"><div className="text-sm text-ink-muted">{t('su.purchased')}</div><div className="num mt-1 text-2xl font-semibold">{money(sm.totalPurchased)}</div></Card>
        <Card className="p-4"><div className="text-sm text-ink-muted">{t('su.totalPaid')}</div><div className="num mt-1 text-2xl font-semibold">{money(sm.totalPaid)}</div></Card>
        <Card className={`p-4 ${sm.currentDue > 0 ? 'border-marigold/40' : ''}`}><div className="text-sm text-ink-muted">{t('su.balance')}</div><div className={`num mt-1 text-2xl font-semibold ${sm.currentDue > 0 ? 'text-marigold' : ''}`}>{money(sm.currentDue)}</div>{!!sm.opening && <div className="num mt-1 text-xs text-ink-muted">{t('cu.includesOpening', { amt: money(sm.opening) })}</div>}</Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card>
          <div className="flex flex-wrap items-end justify-between gap-3 px-4 pt-4">
            <h2 className="font-semibold">{t('su.ledger')}</h2>
            <div className="flex flex-wrap items-end gap-3">
              <DateFilter value={date} onChange={setDate} />
              <label><span className="mb-1 block text-xs font-medium text-ink-muted">{t('su.entries')}</span>
                <select className={`${inputCls} !w-auto`} value={entryType} onChange={(e) => setEntryType(e.target.value)}>
                  <option value="">{t('c.all')}</option><option value="purchase">{t('su.purchasesOpt')}</option><option value="payment">{t('su.paymentsOpt')}</option>
                </select></label>
            </div>
          </div>
          {ledger.data && date.period !== 'all' && <p className="num px-4 pt-3 text-sm text-ink-muted">{t('su.periodTotals', { a: money(ledger.data.totals.purchased), b: money(ledger.data.totals.paid) })}</p>}
          {ledger.loading ? <Loading /> : !ledger.data?.entries.length ? <Empty>{t('su.noActivity')}</Empty> : (
            <Table head={[t('c.date'), t('su.entry'), t('c.amount'), t('cu.balance')]}>
              {ledger.data.entries.map((e) => (
                <tr key={e._id}>
                  <td className="whitespace-nowrap">{fmtDate(e.createdAt)}</td>
                  <td>{badge(e)} <span className="text-ink-muted">{e.note}</span>{e.method && e.type === 'payment' && <span className="text-ink-muted"> · {t(`pm.${e.method}` as Key)}</span>}
                    {e.type === 'purchase' && e.purchaseId && <button className="ml-2 text-sm text-brand underline" onClick={() => setViewPurchase(e.purchaseId!)}>{t('pu.view')}</button>}</td>
                  <td className="num whitespace-nowrap">{e.type === 'payment' || e.amount < 0 ? '−' : '+'}{money(Math.abs(e.amount))}</td>
                  <td className="num">{money(e.balanceAfter)}</td>
                </tr>
              ))}
            </Table>
          )}
        </Card>

        <Card className="h-fit p-4">
          <h2 className="mb-3 font-semibold">{t('su.pay')}</h2>
          {s.dueBalance <= 0 ? <p className="text-sm text-ink-muted">{t('su.nothingDue')}</p> : (
            <form onSubmit={pay} className="space-y-3">
              <Field label={t('c.amount')}><input className={`${inputCls} num`} type="number" min="0.01" max={s.dueBalance} step="any" required value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
              <button type="button" className="text-sm text-brand" onClick={() => setAmount(String(s.dueBalance))}>{t('su.payFull', { amt: money(s.dueBalance) })}</button>
              <Field label={t('c.method')}><select className={inputCls} value={method} onChange={(e) => setMethod(e.target.value)}>{METHODS.map((m) => <option key={m} value={m}>{t(`pm.${m}` as Key)}</option>)}</select></Field>
              <Field label={t('c.noteOpt')}><input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
              <Button className="w-full">{t('su.recordPay')}</Button>
            </form>
          )}
        </Card>
      </div>

      {modal === 'edit' && <SupplierModal supplier={s} onClose={() => setModal(null)} onSaved={() => { setModal(null); refresh(); }} />}
      {modal === 'purchase' && <PurchaseModal supplier={s} onClose={() => setModal(null)} onSaved={() => { setModal(null); setMsg({ kind: 'success', text: t('pu.saved') }); refresh(); }} />}
      {modal === 'adjust' && <AdjustModal id={s._id} onClose={() => setModal(null)} onSaved={() => { setModal(null); refresh(); }} />}
      {viewPurchase && <PurchaseDetailModal id={viewPurchase} onClose={() => setViewPurchase(null)} />}
    </>
  );
}

function AdjustModal({ id, onClose, onSaved }: { id: string; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault();
    try { await api(`/suppliers/${id}/adjustments`, { method: 'POST', body: { amount: +amount, note } }); onSaved(); } catch (err) { setError((err as Error).message); }
  }
  return (
    <Modal title={t('su.adjustTitle')} onClose={onClose}>
      <p className="mb-3 text-sm text-ink-muted">{t('su.adjustHint')}</p>
      {error && <Notice>{error}</Notice>}
      <form onSubmit={submit} className="space-y-3">
        <Field label={t('su.adjustAmount')}><input className={`${inputCls} num`} type="number" step="any" required value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label={t('c.note')}><input className={inputCls} required maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="ghost" onClick={onClose}>{t('c.cancel')}</Button><Button disabled={!+amount || !note.trim()}>{t('su.adjustSave')}</Button></div>
      </form>
    </Modal>
  );
}
