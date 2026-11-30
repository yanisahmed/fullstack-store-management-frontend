'use client';
import { Key, useI18n } from '@/lib/i18n';
import { inputCls } from './ui';

// kg is entered as kg + grams, feet as feet + inches. Typing more than fits carries over (1500 g -> 1 kg 500 g, 15 in -> 1 ft 3 in).
const SPLIT: Record<string, { big: Key; small: Key; per: number }> = {
  kg: { big: 'u.kg', small: 'u.g', per: 1000 },
  ft: { big: 'u.ft', small: 'u.in', per: 12 },
};

export function QtyInput({ unit, value, onChange, label = 'Quantity' }: { unit: string; value: number; onChange: (v: number) => void; label?: string }) {
  const { t } = useI18n();
  const sp = SPLIT[unit];
  if (!sp) {
    return <input aria-label={label} className={`${inputCls} num`} type="number" min="0" step="1" value={value}
      onChange={(e) => onChange(Math.max(Math.floor(+e.target.value || 0), 0))} />;
  }
  const total = Math.round(value * sp.per); // whole grams / whole inches
  const big = Math.floor(total / sp.per);
  const small = total % sp.per;
  const set = (b: number, s: number) => onChange((Math.max(b, 0) * sp.per + Math.max(s, 0)) / sp.per);
  return (
    <div className="flex items-center gap-1.5">
      <input aria-label={`${label} ${t(sp.big)}`} className={`${inputCls} num !w-20`} type="number" min="0" step="1" value={big} onChange={(e) => set(Math.floor(+e.target.value || 0), small)} />
      <span className="text-sm text-ink-muted">{t(sp.big)}</span>
      <input aria-label={`${label} ${t(sp.small)}`} className={`${inputCls} num !w-20`} type="number" min="0" step="1" value={small} onChange={(e) => set(big, Math.floor(+e.target.value || 0))} />
      <span className="text-sm text-ink-muted">{t(sp.small)}</span>
    </div>
  );
}
