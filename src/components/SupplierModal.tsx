'use client';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { buildQuery } from '@/lib/dateFilter';
import { useI18n } from '@/lib/i18n';
import { Supplier } from '@/lib/types';
import { Button, Field, inputCls, Modal, Notice } from './ui';

/** Add or edit a supplier (a company you buy from). Warns if the name already exists. */
export function SupplierModal({ supplier, onClose, onSaved }: { supplier: Supplier | null; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const [f, setF] = useState({ name: supplier?.name ?? '', contactPerson: supplier?.contactPerson ?? '', phone: supplier?.phone ?? '', address: supplier?.address ?? '', note: supplier?.note ?? '', openingDue: '' });
  const [dup, setDup] = useState<{ id: string; name: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!f.name.trim()) { setDup(null); setChecking(false); return; }
    setChecking(true);
    const timer = setTimeout(async () => {
      try {
        const r = await api<{ name: { id: string; name: string } | null }>(`/suppliers/check?${buildQuery({ name: f.name, exclude: supplier?._id })}`);
        if (!cancelled) setDup(r.name);
      } catch { if (!cancelled) setDup(null); }
      if (!cancelled) setChecking(false);
    }, 400);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [f.name, supplier?._id]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    const openingDue = Number(f.openingDue);
    const common = { name: f.name, contactPerson: f.contactPerson, phone: f.phone, address: f.address, note: f.note };
    try {
      await api(supplier ? `/suppliers/${supplier._id}` : '/suppliers', { method: supplier ? 'PATCH' : 'POST', body: supplier ? common : { ...common, ...(openingDue > 0 && { openingDue }) } });
      onSaved();
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }

  return (
    <Modal title={supplier ? t('su.editTitle') : t('su.addTitle')} onClose={onClose}>
      {error && <Notice>{error}</Notice>}
      <form onSubmit={submit} className="space-y-3">
        <Field label={t('su.company')} hint={checking ? t('su.checking') : undefined}><input className={inputCls} required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        {dup && <Notice kind="warn">{t('err.DUPLICATE_SUPPLIER', { name: dup.name })} <Link href={`/suppliers/${dup.id}`} className="font-semibold underline">{t('c.open')}</Link></Notice>}
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('su.contact')}><input className={inputCls} value={f.contactPerson} onChange={(e) => setF({ ...f, contactPerson: e.target.value })} /></Field>
          <Field label={t('c.phone')}><input className={inputCls} value={f.phone} inputMode="tel" onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        </div>
        <Field label={t('c.address')}><input className={inputCls} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
        {supplier ? (
          <Field label={t('c.noteOpt')}><input className={inputCls} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        ) : (
          <Field label={t('su.openingDue')} hint={t('su.openingHint')}>
            <input className={`${inputCls} num`} type="number" min="0" step="any" inputMode="decimal" value={f.openingDue} onChange={(e) => setF({ ...f, openingDue: e.target.value })} />
          </Field>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>{t('c.cancel')}</Button>
          <Button disabled={busy || checking || !!dup}>{t('su.save')}</Button>
        </div>
      </form>
    </Modal>
  );
}
