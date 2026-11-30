'use client';
import { FormEvent, useState } from 'react';
import { Badge, Button, Card, Empty, Field, fmtDate, inputCls, Loading, Modal, Notice, PageHeader, Table } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Key, useI18n } from '@/lib/i18n';
import { MODULE_LIST, ModuleName, Plan, Store } from '@/lib/types';
import { useFetch } from '@/lib/useFetch';

export default function Stores() {
  const { isRole } = useAuth();
  const { t } = useI18n();
  const { data, loading, error, reload } = useFetch<Store[]>('/stores');
  const [creating, setCreating] = useState(false);
  const [managing, setManaging] = useState<Store | null>(null);
  const [msg, setMsg] = useState('');
  const [ok, setOk] = useState('');
  if (!isRole('superuser')) return <Notice>{t('as.onlySuper')}</Notice>;

  async function setModules(s: Store, m: ModuleName) {
    const enabledModules = s.enabledModules.includes(m) ? s.enabledModules.filter((x) => x !== m) : [...s.enabledModules, m];
    try { await api(`/stores/${s._id}/modules`, { method: 'PATCH', body: { enabledModules } }); reload(); } catch (e) { setMsg((e as Error).message); }
  }
  async function setStatus(s: Store) {
    try { await api(`/stores/${s._id}/status`, { method: 'PATCH', body: { status: s.status === 'active' ? 'suspended' : 'active' } }); reload(); } catch (e) { setMsg((e as Error).message); }
  }
  // A subscription whose date has passed is shown as expired, whatever label was stored
  const state = (s: Store): 'trial' | 'active' | 'expired' => (!s.subscription?.expiresAt || new Date(s.subscription.expiresAt) < new Date() ? 'expired' : s.subscription.status);
  return (
    <>
      <PageHeader title={t('as.title')} sub={t('as.sub')} action={<Button onClick={() => setCreating(true)}>{t('as.create')}</Button>} />
      {(error || msg) && <Notice>{error || msg}</Notice>}
      {ok && <Notice kind="success">{ok}</Notice>}
      <Card>
        {loading ? <Loading /> : !data?.length ? <Empty>{t('as.none')}</Empty> : (
          <Table head={[t('as.title'), t('as.subscription'), t('as.modules'), t('c.status')]}>
            {data.map((s) => (
              <tr key={s._id}>
                <td className="font-medium">{s.name}</td>
                <td className="text-sm"><Badge kind={state(s) === 'active' ? 'ok' : state(s) === 'trial' ? 'warn' : 'bad'}>{t(`ss.${state(s)}` as Key)}</Badge> <span className="text-ink-muted">{s.subscription?.expiresAt ? t('as.until', { date: fmtDate(s.subscription.expiresAt) }) : ''}</span>{s.subscription?.planId && <div className="mt-0.5 text-xs text-ink-muted">{s.subscription.planId.name}</div>}</td>
                <td><div className="flex flex-wrap gap-x-4 gap-y-1">{MODULE_LIST.map((m) => <label key={m} className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={s.enabledModules.includes(m)} onChange={() => setModules(s, m)} />{t(`mod.${m}` as Key)}</label>)}</div></td>
                <td className="whitespace-nowrap"><Button variant="quiet" onClick={() => setManaging(s)}>{t('sub.manage')}</Button><Button variant="quiet" className={s.status === 'active' ? '' : '!text-bad'} onClick={() => setStatus(s)}>{s.status === 'active' ? t('as.suspend') : t('as.reactivate')}</Button></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {managing && <SubscriptionModal store={managing} onClose={() => setManaging(null)} onSaved={(text) => { setManaging(null); setMsg(''); setOk(text); reload(); }} />}
      {creating && <CreateStore onClose={() => setCreating(false)} onSaved={() => { setCreating(false); reload(); }} />}
    </>
  );
}

function CreateStore({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const [f, setF] = useState({ name: '', adminName: '', adminEmail: '', adminPassword: '', validDays: '30' });
  const [mods, setMods] = useState<ModuleName[]>([...MODULE_LIST]);
  const [error, setError] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault();
    try { await api('/stores', { method: 'POST', body: { ...f, validDays: +f.validDays, enabledModules: mods } }); onSaved(); } catch (err) { setError((err as Error).message); }
  }
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal title={t('as.create')} onClose={onClose}>
      {error && <Notice>{error}</Notice>}
      <form onSubmit={submit} className="space-y-3">
        <Field label={t('as.storeName')}><input className={inputCls} required value={f.name} onChange={set('name')} /></Field>
        <Field label={t('as.adminName')}><input className={inputCls} required value={f.adminName} onChange={set('adminName')} /></Field>
        <Field label={t('as.adminEmail')}><input className={inputCls} type="email" required value={f.adminEmail} onChange={set('adminEmail')} /></Field>
        <Field label={t('as.adminPw')}><input className={inputCls} type="password" minLength={8} required value={f.adminPassword} onChange={set('adminPassword')} /></Field>
        <Field label={t('as.validDays')}><input className={inputCls} type="number" min="1" required value={f.validDays} onChange={set('validDays')} /></Field>
        <fieldset><legend className="mb-1 text-sm font-medium text-ink-soft">{t('as.modules')}</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">{MODULE_LIST.map((m) => <label key={m} className="flex items-center gap-1.5"><input type="checkbox" checked={mods.includes(m)} onChange={() => setMods(mods.includes(m) ? mods.filter((x) => x !== m) : [...mods, m])} />{t(`mod.${m}` as Key)}</label>)}</div>
        </fieldset>
        <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="ghost" onClick={onClose}>{t('c.cancel')}</Button><Button>{t('as.create')}</Button></div>
      </form>
    </Modal>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
const toInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Set a store's subscription by hand (plan, status, expiry) or delete it. */
function SubscriptionModal({ store, onClose, onSaved }: { store: Store; onClose: () => void; onSaved: (message: string) => void }) {
  const { t } = useI18n();
  const plans = useFetch<Plan[]>('/subscriptions/plans');
  const sub = store.subscription;
  const [planId, setPlanId] = useState(sub?.planId?._id ?? '');
  const [applyModules, setApplyModules] = useState(true);
  const [status, setStatus] = useState<'trial' | 'active'>(sub?.status === 'trial' ? 'trial' : 'active');
  const [expiry, setExpiry] = useState(toInput(sub?.expiresAt ? new Date(sub.expiresAt) : new Date()));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const ended = !sub?.expiresAt || new Date(sub.expiresAt) < new Date();
  const past = !!expiry && new Date(`${expiry}T23:59:59`) < new Date();
  const addDays = (n: number) => {
    // extending adds on top of the remaining time; an expired subscription starts from today
    const d = new Date(Math.max(Date.now(), new Date(`${expiry}T12:00:00`).getTime()));
    d.setDate(d.getDate() + n);
    setExpiry(toInput(d));
  };

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await api(`/stores/${store._id}/subscription`, { method: 'PATCH', body: { planId: planId || null, status, expiresAt: expiry, applyPlanModules: !!planId && applyModules } });
      onSaved(t('sub.saved'));
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }
  async function remove() {
    if (!confirm(t('sub.confirmDelete', { name: store.name }))) return;
    setBusy(true); setError('');
    try { await api(`/stores/${store._id}/subscription`, { method: 'DELETE' }); onSaved(t('sub.deleted')); } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }

  return (
    <Modal title={t('sub.title', { name: store.name })} onClose={onClose}>
      <p className="mb-3 text-sm text-ink-muted">
        {t('sub.current', { state: sub ? t(`ss.${ended ? 'expired' : sub.status}` as Key) : t('sub.noneYet'), until: sub?.expiresAt ? t('as.until', { date: fmtDate(sub.expiresAt) }) : '-' })}
      </p>
      {error && <Notice>{error}</Notice>}
      <form onSubmit={save} className="space-y-3">
        <Field label={t('sub.plan')}>
          <select className={inputCls} value={planId} onChange={(e) => setPlanId(e.target.value)}>
            <option value="">{t('sub.noPlan')}</option>
            {plans.data?.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
          </select>
        </Field>
        {planId && <label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={applyModules} onChange={(e) => setApplyModules(e.target.checked)} />{t('sub.applyModules')}</label>}
        <Field label={t('sub.status')}>
          <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as 'trial' | 'active')}>
            <option value="trial">{t('ss.trial')}</option><option value="active">{t('ss.active')}</option>
          </select>
        </Field>
        <div>
          <Field label={t('sub.expiry')}><input className={inputCls} type="date" required value={expiry} onChange={(e) => setExpiry(e.target.value)} /></Field>
          <div className="mt-2 flex flex-wrap gap-2">
            {[[30, 'sub.add30'], [90, 'sub.add90'], [365, 'sub.add365']].map(([n, k]) => <Button key={k as string} type="button" variant="ghost" onClick={() => addDays(n as number)}>{t(k as Key)}</Button>)}
          </div>
          {past && <p className="mt-2 text-xs text-bad">{t('sub.pastHint')}</p>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <Button type="button" variant="ghost" className="!text-bad" disabled={busy} onClick={remove}>{t('sub.delete')}</Button>
          <div className="flex gap-2"><Button type="button" variant="ghost" onClick={onClose}>{t('c.cancel')}</Button><Button disabled={busy || !expiry}>{t('sub.save')}</Button></div>
        </div>
      </form>
    </Modal>
  );
}
