'use client';
import { FormEvent, useState } from 'react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { Button, Field, inputCls, Modal, Notice } from './ui';

/** Fix a balance: a positive number adds, a negative number subtracts. A note is required. Used for customers and suppliers. */
export function AdjustBalanceModal({ endpoint, title, hint, amountLabel, saveLabel, onClose, onSaved }: {
  endpoint: string; title: string; hint: string; amountLabel: string; saveLabel: string; onClose: () => void; onSaved: () => void;
}) {
  const { t } = useI18n();
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault();
    try { await api(endpoint, { method: 'POST', body: { amount: +amount, note } }); onSaved(); } catch (err) { setError((err as Error).message); }
  }
  return (
    <Modal title={title} onClose={onClose}>
      <p className="mb-3 text-sm text-ink-muted">{hint}</p>
      {error && <Notice>{error}</Notice>}
      <form onSubmit={submit} className="space-y-3">
        <Field label={amountLabel}><input className={`${inputCls} num`} type="number" step="any" required value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label={t('c.note')}><input className={inputCls} required maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="ghost" onClick={onClose}>{t('c.cancel')}</Button><Button disabled={!+amount || !note.trim()}>{saveLabel}</Button></div>
      </form>
    </Modal>
  );
}
