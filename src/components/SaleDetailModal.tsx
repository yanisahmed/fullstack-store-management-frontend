'use client';
import { Badge, fmtDate, Loading, money, Modal, Notice, Table } from './ui';
import { Key, useI18n } from '@/lib/i18n';
import { SaleDetail } from '@/lib/types';
import { formatQty, perUnit } from '@/lib/units';
import { useFetch } from '@/lib/useFetch';

/** Read-only view of one saved sale, with its line items. */
export function SaleDetailModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useI18n();
  const { data, loading, error } = useFetch<SaleDetail>(`/sales/${id}`);
  return (
    <Modal title={data ? t('sd.title', { no: data.invoiceNo }) : t('sd.title', { no: '' })} onClose={onClose} wide>
      {error && <Notice>{error}</Notice>}
      {loading || !data ? <Loading /> : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
            <span>{fmtDate(data.createdAt)}</span>
            <span>{t('th.customer')}: {data.customerId ? `${data.customerId.name}${data.customerId.phone ? ` · ${data.customerId.phone}` : ''}` : t('c.walkin')}</span>
            <span>{t('c.method')}: {t(`pm.${data.paymentMethod}` as Key)}</span>
            {data.dueAmount > 0 ? <Badge kind="warn">{t('c.due')}</Badge> : <Badge kind="ok">{t('sh.fullyPaid')}</Badge>}
          </div>
          <Table head={[t('th.product'), t('pr.sku'), t('st.qty'), t('sn.unitPrice'), t('c.total')]}>
            {data.items.map((i) => (
              <tr key={i.productId}>
                <td>{i.name}</td>
                <td className="num text-ink-muted">{i.sku}</td>
                <td className="num">{formatQty(i.quantity, i.unit)}</td>
                <td className="num">{money(i.unitPrice)}{i.unit !== 'pcs' && ` ${perUnit(i.unit)}`}</td>
                <td className="num">{money(Math.round(i.quantity * i.unitPrice * 100) / 100)}</td>
              </tr>
            ))}
          </Table>
          <dl className="num mt-4 ml-auto max-w-xs space-y-1 text-sm">
            <div className="flex justify-between"><dt className="text-ink-muted">{t('pu.subtotal')}</dt><dd>{money(data.subtotal)}</dd></div>
            {data.discount > 0 && <div className="flex justify-between"><dt className="text-ink-muted">{t('sn.discount')}</dt><dd>−{money(data.discount)}</dd></div>}
            <div className="flex justify-between font-semibold"><dt>{t('c.total')}</dt><dd>{money(data.total)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-muted">{t('c.paid')}</dt><dd>{money(data.paidAmount)}</dd></div>
            <div className={`flex justify-between font-medium ${data.dueAmount > 0 ? 'text-marigold' : ''}`}><dt>{t('c.due')}</dt><dd>{money(data.dueAmount)}</dd></div>
          </dl>
        </>
      )}
    </Modal>
  );
}
