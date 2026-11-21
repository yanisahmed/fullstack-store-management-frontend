'use client';
import { api } from '@/lib/api';
import { buildQuery } from '@/lib/dateFilter';
import { useI18n } from '@/lib/i18n';
import { Customer, Paged, Product } from '@/lib/types';
import { formatQty } from '@/lib/units';
import { SearchPicker } from './SearchPicker';
import { Thumb } from './Thumb';
import { money } from './ui';

/** Names that START with what was typed come first, like a phone's contact search. */
function rank(list: Customer[], q: string) {
  const s = q.toLowerCase();
  if (!s) return list;
  const digits = s.replace(/\D/g, '');
  const starts = (c: Customer) => c.name.toLowerCase().startsWith(s) || (!!digits && (c.phone ?? '').replace(/\D/g, '').includes(digits));
  return [...list.filter(starts), ...list.filter((c) => !starts(c))];
}

function CustomerRow({ c }: { c: Customer }) {
  return (
    <span className="flex items-center gap-3">
      <Thumb token={c.imageToken} name={c.name} size={36} round />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{c.name}</span>
        {c.phone && <span className="num block text-xs text-ink-muted">{c.phone}</span>}
      </span>
      {c.dueBalance > 0 && <span className="num text-xs font-medium text-marigold">{money(c.dueBalance)}</span>}
    </span>
  );
}

export function CustomerPicker({ value, onChange }: { value: Customer | null; onChange: (c: Customer | null) => void }) {
  const { t } = useI18n();
  return (
    <SearchPicker<Customer>
      value={value} onClear={() => onChange(null)} onSelect={onChange}
      search={async (q) => rank(await api<Customer[]>(`/customers?${buildQuery({ q })}`), q.toLowerCase())}
      renderOption={(c) => <CustomerRow c={c} />}
      placeholder={t('pk.customerPh')} ariaLabel={t('sn.customer')}
    />
  );
}

export function ProductPicker({ onSelect }: { onSelect: (p: Product) => void }) {
  const { t } = useI18n();
  return (
    <SearchPicker<Product>
      onSelect={onSelect}
      search={async (q) => (await api<Paged<Product>>(`/products?${buildQuery({ q, limit: 8 })}`)).items}
      renderOption={(p) => (
        <span className="flex items-center gap-3">
          <Thumb token={p.imageToken} name={p.name} size={32} />
          <span className="min-w-0 flex-1"><span className="block truncate font-medium">{p.name}</span><span className="num block text-xs text-ink-muted">{p.sku}</span></span>
          <span className="num text-xs text-ink-muted">{formatQty(p.stock, p.unit)}</span>
        </span>
      )}
      placeholder={t('pu.searchProduct')} ariaLabel={t('pu.searchProduct')}
    />
  );
}
