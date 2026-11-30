import { translate } from './i18n';

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const round3 = (n: number) => Math.round((n + Number.EPSILON) * 1000) / 1000;

/**
 * 2.5 kg -> "2 kg 500 g" (or "2 কেজি 500 গ্রাম"), 0.25 kg -> "250 g",
 * 2.5 ft -> "2 ft 6 in" (or "2 ফুট 6 ইঞ্চি"), 12 pcs -> "12 pcs".
 * Feet are kept as a multiple of 1/12 foot, so the inches shown are always exact.
 */
export function formatQty(q: number, unit: string) {
  if (unit === 'ft') {
    const total = Math.round(q * 12), ft = Math.floor(total / 12), inch = total % 12;
    const F = translate('u.ft'), I = translate('u.in');
    if (ft && inch) return `${ft} ${F} ${inch} ${I}`;
    return ft ? `${ft} ${F}` : `${inch} ${I}`;
  }
  const n = round3(q);
  if (unit !== 'kg') return `${n} ${translate('u.pcs')}`;
  const kg = Math.floor(n);
  const g = Math.round((n - kg) * 1000);
  const K = translate('u.kg'), G = translate('u.g');
  if (kg && g) return `${kg} ${K} ${g} ${G}`;
  return kg ? `${kg} ${K}` : `${g} ${G}`;
}

/** "/kg", "/ft" (empty for pieces) */
export const perUnit = (unit: string) => (unit === 'kg' ? translate('u.perKg') : unit === 'ft' ? translate('u.perFt') : '');
/** "per kg", "per foot" (empty for pieces) */
export const perUnitLong = (unit: string) => (unit === 'kg' ? translate('u.perKgLong') : unit === 'ft' ? translate('u.perFtLong') : '');
