'use client';
import { ReactNode, useEffect, useId, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { inputCls } from './ui';

export interface SearchPickerProps<T extends { _id: string }> {
  search: (q: string) => Promise<T[]>;
  renderOption: (item: T) => ReactNode;
  onSelect: (item: T) => void;
  placeholder: string;
  ariaLabel: string;
  /** When set, a chip with the chosen item is shown instead of the search box. */
  value?: T | null;
  renderValue?: (item: T) => ReactNode;
  onClear?: () => void;
  maxResults?: number;
}

/**
 * Search-as-you-type picker, like searching your phone contacts.
 * Opens with the first few items, narrows as you type, works with arrow keys + Enter.
 */
export function SearchPicker<T extends { _id: string }>(p: SearchPickerProps<T>) {
  const { t } = useI18n();
  const uid = useId();
  const listId = `${uid}-list`;
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const searchRef = useRef(p.search);
  searchRef.current = p.search;
  const max = p.maxResults ?? 8;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const r = await searchRef.current(q.trim());
        if (!cancelled) { setItems(r.slice(0, max)); setActive(0); }
      } catch { if (!cancelled) setItems([]); }
      if (!cancelled) setLoading(false);
    }, q.trim() ? 250 : 0);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [q, open, max]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  useEffect(() => { if (open) document.getElementById(`${uid}-opt-${active}`)?.scrollIntoView({ block: 'nearest' }); }, [active, open, uid]);

  function choose(item: T) { p.onSelect(item); setQ(''); setOpen(false); }

  if (p.value) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-md border border-ink-line bg-white px-3 py-2">
        <div className="min-w-0 flex-1">{p.renderValue ? p.renderValue(p.value) : p.renderOption(p.value)}</div>
        <button type="button" onClick={p.onClear} aria-label={t('pk.clear')} className="rounded px-2 text-xl leading-none text-ink-muted hover:bg-paper">×</button>
      </div>
    );
  }

  return (
    <div ref={root} className="relative">
      <input
        className={inputCls} type="text" autoComplete="off" value={q} placeholder={p.placeholder} aria-label={p.ariaLabel}
        role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={open && items[active] ? `${uid}-opt-${active}` : undefined}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, Math.max(items.length - 1, 0))); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          else if (e.key === 'Enter' && open && items[active]) { e.preventDefault(); choose(items[active]); }
          else if (e.key === 'Escape') setOpen(false);
        }}
      />
      {open && (
        <ul id={listId} role="listbox" className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-md border border-ink-line bg-white py-1 shadow-lg">
          {items.map((item, i) => (
            <li key={item._id} id={`${uid}-opt-${i}`} role="option" aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); choose(item); }} onMouseEnter={() => setActive(i)}
              className={`cursor-pointer px-3 py-2 text-sm ${i === active ? 'bg-brand-tint' : ''}`}>
              {p.renderOption(item)}
            </li>
          ))}
          {!items.length && <li className="px-3 py-3 text-center text-sm text-ink-muted">{loading ? t('c.loading') : t('pk.none')}</li>}
        </ul>
      )}
    </div>
  );
}
