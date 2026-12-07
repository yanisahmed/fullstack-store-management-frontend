'use client';
import { FormEvent, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Key, useI18n } from '@/lib/i18n';
import { Product, PurchaseDoc } from '@/lib/types';
import { formatQty, perUnit, perUnitLong, round2 } from '@/lib/units';
import { useFetch } from '@/lib/useFetch';
import { ProductPicker } from './pickers';
import { QtyInput } from './QtyInput';
import { Thumb } from './Thumb';
import { Button, Field, fmtDate, inputCls, Loading, Modal, money, Notice, Table } from './ui';

const METHODS = ['cash', 'bank', 'bkash', 'nagad', 'other'];
interface Line { product: Product; quantity: number; unitCost: number }

/** Record a bill from a supplier: pick products (adds stock) or just enter the bill amount. */
export function PurchaseModal({ supplier, onClose, onSaved }: { supplier: { _id: string; name: string }; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const { hasModule } = useAuth();
  const canList = hasModule('products');
  const [mode, setMode] = useState<'items' | 'amount'>(canList ? 'items' : 'amount');
  const [billNo, setBillNo] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [amount, setAmount] = useState('');
  const [discount, setDiscount] = useState('');
  const [paid, setPaid] = useState('');
  const [method, setMethod] = useState('cash');
  const [updateCost, setUpdateCost] = useState(true);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const subtotal = useMemo(() => (mode === 'items' ? round2(lines.reduce((s, l) => s + round2(l.quantity * l.unitCost), 0)) : round2(+amount || 0)), [mode, lines, amount]);
  const total = round2(Math.max(subtotal - (+discount || 0), 0));
  const paidNum = Math.min(+paid || 0, total);
  const due = round2(total - paidNum);
  const valid = total > 0 && (mode === 'amount' || lines.every((l) => l.quantity > 0));

  function addProduct(p: Product) {
    setLines((ls) => (ls.find((l) => l.product._id === p._id) ? ls.map((l) => (l.product._id === p._id ? { ...l, quantity: l.quantity + 1 } : l)) : [...ls, { product: p, quantity: 0, unitCost: p.costPrice }]));
  }
  const patch = (id: string, k: 'quantity' | 'unitCost', v: number) => setLines((ls) => ls.map((l) => (l.product._id === id ? { ...l, [k]: v } : l)));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await api(`/suppliers/${supplier._id}/purchases`, { method: 'POST', body: {
        billNo: billNo || undefined, discount: +discount || undefined, paidAmount: paidNum, paymentMethod: method, note: note || undefined,
        ...(mode === 'items' ? { items: lines.map((l) => ({ productId: l.product._id, quantity: l.quantity, unitCost: l.unitCost })), updateCost } : { amount: +amount }),
      } });
      onSaved();
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }

  const tab = (m: 'items' | 'amount', label: Key, disabled = false) => (
    <button type="button" disabled={disabled} aria-pressed={mode === m} onClick={() => setMode(m)}
      className={`flex-1 rounded-md px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40 ${mode === m ? 'bg-brand text-white' : 'border border-ink-line bg-white'}`}>{t(label)}</button>
  );

  return (
    <Modal title={t('pu.title', { name: supplier.name })} onClose={onClose} wide>
      {error && <Notice>{error}</Notice>}
      <form onSubmit={submit} className="space-y-4">
        <Field label={t('pu.bill')}><input className={inputCls} value={billNo} onChange={(e) => setBillNo(e.target.value)} /></Field>

        <div>
          <div className="flex gap-2">{tab('items', 'pu.itemised', !canList)}{tab('amount', 'pu.amountOnly')}</div>
          {!canList && <p className="mt-1 text-xs text-ink-muted">{t('pu.needsProducts')}</p>}
        </div>

        {mode === 'items' ? (
          <div className="space-y-3">
            <ProductPicker onSelect={addProduct} />
            {!lines.length ? <p className="rounded-md border border-dashed border-ink-line py-6 text-center text-sm text-ink-muted">{t('pu.noItems')}</p> : (
              <ul className="divide-y divide-ink-line rounded-md border border-ink-line">
                {lines.map((l) => (
                  <li key={l.product._id} className="p-3">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex items-center gap-2 font-medium"><Thumb token={l.product.imageToken} name={l.product.name} size={28} />{l.product.name}</span>
                      <button type="button" className="text-bad" onClick={() => setLines(lines.filter((x) => x !== l))}>{t('c.remove')}</button>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                      <QtyInput unit={l.product.unit} label={t('pu.qty')} value={l.quantity} onChange={(v) => patch(l.product._id, 'quantity', v)} />
                      <span className="text-ink-muted">×</span>
                      <input aria-label={l.product.unit === 'kg' ? t('pu.costPerKg') : l.product.unit === 'ft' ? t('pu.costPerFt') : t('pu.costPerUnit')} className={`${inputCls} num !w-28`} type="number" min="0" step="any" value={l.unitCost} onChange={(e) => patch(l.product._id, 'unitCost', +e.target.value)} />
                      <span className="text-xs text-ink-muted">{perUnitLong(l.product.unit)}</span>
                      <span className="num ml-auto font-medium">{money(round2(l.quantity * l.unitCost))}</span>
                    </div>
                    <p className="num mt-1 text-xs text-ink-muted">{t('d.inStock')}: {formatQty(l.product.stock, l.product.unit)}</p>
                  </li>
                ))}
              </ul>
            )}
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={updateCost} onChange={(e) => setUpdateCost(e.target.checked)} /> {t('pu.updateCost')}</label>
          </div>
        ) : (
          <Field label={t('pu.amount')}><input className={`${inputCls} num`} type="number" min="0" step="any" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        )}

        <div className="grid gap-3 border-t-2 border-ink pt-3 sm:grid-cols-2">
          <Field label={t('pu.discount')}><input className={`${inputCls} num`} type="number" min="0" step="any" value={discount} onChange={(e) => setDiscount(e.target.value)} /></Field>
          <div className="num flex items-end justify-between pb-2 text-base font-semibold"><span>{t('pu.total')}</span><span>{money(total)}</span></div>
          <Field label={t('pu.paidNow')}>
            <input className={`${inputCls} num`} type="number" min="0" max={total} step="any" inputMode="decimal" placeholder="0" value={paid} onChange={(e) => setPaid(e.target.value)} />
            <button type="button" className="mt-1 text-xs text-brand" onClick={() => setPaid(String(total))}>{t('pu.paidFull')}</button>
          </Field>
          <Field label={t('c.method')}>
            <select className={inputCls} value={method} onChange={(e) => setMethod(e.target.value)} disabled={paidNum <= 0}>{METHODS.map((m) => <option key={m} value={m}>{t(`pm.${m}` as Key)}</option>)}</select>
          </Field>
        </div>
        {due > 0 && <div className="num flex justify-between rounded-md bg-marigold-tint px-3 py-2 text-sm font-medium text-marigold"><span>{t('pu.goesDue')}</span><span>{money(due)}</span></div>}
        <Field label={t('c.noteOpt')}><input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>{t('c.cancel')}</Button><Button disabled={busy || !valid}>{busy ? t('c.saving') : t('pu.save')}</Button></div>
      </form>
    </Modal>
  );
}

/** Read-only view of one saved bill. */
export function PurchaseDetailModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useI18n();
  const { data, loading, error } = useFetch<PurchaseDoc>(`/suppliers/purchases/${id}`);
  return (
    <Modal title={data ? t('pu.detailTitle', { no: data.purchaseNo }) : t('pu.items')} onClose={onClose} wide>
      {error && <Notice>{error}</Notice>}
      {loading || !data ? <Loading /> : (
        <>
          <p className="mb-3 text-sm text-ink-muted">{fmtDate(data.createdAt)}{data.billNo ? ` · ${t('pu.billNo', { no: data.billNo })}` : ''}</p>
          {data.items.length ? (
            <Table head={[t('th.product'), t('pu.qty'), t('pu.costPerUnit'), t('c.total')]}>
              {data.items.map((i) => (
                <tr key={i.productId}><td>{i.name}</td><td className="num">{formatQty(i.quantity, i.unit)}</td><td className="num">{money(i.unitCost)}{i.unit !== 'pcs' && ` ${perUnit(i.unit)}`}</td><td className="num">{money(round2(i.quantity * i.unitCost))}</td></tr>
              ))}
            </Table>
          ) : <p className="rounded-md bg-paper px-3 py-4 text-sm text-ink-muted">{t('pu.amountOnlyBill')}</p>}
          <dl className="num mt-4 ml-auto max-w-xs space-y-1 text-sm">
            <div className="flex justify-between"><dt className="text-ink-muted">{t('pu.subtotal')}</dt><dd>{money(data.subtotal)}</dd></div>
            {data.discount > 0 && <div className="flex justify-between"><dt className="text-ink-muted">{t('pu.discount')}</dt><dd>−{money(data.discount)}</dd></div>}
            <div className="flex justify-between font-semibold"><dt>{t('pu.total')}</dt><dd>{money(data.total)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-muted">{t('c.paid')}</dt><dd>{money(data.paidAmount)}</dd></div>
            <div className={`flex justify-between font-medium ${data.dueAmount > 0 ? 'text-marigold' : ''}`}><dt>{t('c.due')}</dt><dd>{money(data.dueAmount)}</dd></div>
          </dl>
          {data.note && <p className="mt-3 text-sm text-ink-muted">{data.note}</p>}
        </>
      )}
    </Modal>
  );
}
