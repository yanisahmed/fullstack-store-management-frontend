'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { SupplierModal } from '@/components/SupplierModal';
import { Button, Card, Empty, inputCls, Loading, money, Notice, PageHeader, Table } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { Supplier } from '@/lib/types';
import { useFetch } from '@/lib/useFetch';

export default function Suppliers() {
  const { t } = useI18n();
  const { isRole } = useAuth();
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');
  const [dueOnly, setDueOnly] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setDq(q), 300); return () => clearTimeout(timer); }, [q]);
  const { data, loading, error, reload } = useFetch<Supplier[]>(`/suppliers?q=${encodeURIComponent(dq)}${dueOnly ? '&hasDue=true' : ''}`);
  const [editing, setEditing] = useState<Supplier | 'new' | null>(null);
  const totalDue = data?.reduce((s, c) => s + c.dueBalance, 0) ?? 0;
  if (!isRole('admin', 'manager')) return <Notice>{t('err.FORBIDDEN')}</Notice>;

  return (
    <>
      <PageHeader title={t('su.title')} sub={data ? t('su.sub', { amt: money(totalDue), n: data.filter((s) => s.dueBalance > 0).length }) : undefined} action={<Button onClick={() => setEditing('new')}>{t('su.add')}</Button>} />
      {error && <Notice>{error}</Notice>}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input className={`${inputCls} max-w-xs`} placeholder={t('su.search')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('su.search')} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={dueOnly} onChange={(e) => setDueOnly(e.target.checked)} /> {t('su.dueOnly')}</label>
      </div>
      <Card>
        {loading ? <Loading /> : !data?.length ? <Empty>{t('su.none')}</Empty> : (
          <Table head={[t('su.company'), t('su.contact'), t('c.phone'), t('su.balance'), '']}>
            {data.map((s) => (
              <tr key={s._id}>
                <td><Link href={`/suppliers/${s._id}`} className="font-medium text-brand">{s.name}</Link></td>
                <td className="text-ink-muted">{s.contactPerson || '-'}</td>
                <td className="num text-ink-muted">{s.phone || '-'}</td>
                <td className={`num ${s.dueBalance > 0 ? 'font-medium text-marigold' : 'text-ink-muted'}`}>{money(s.dueBalance)}</td>
                <td className="text-right"><Button variant="quiet" onClick={() => setEditing(s)}>{t('c.edit')}</Button></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {editing && <SupplierModal supplier={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </>
  );
}
