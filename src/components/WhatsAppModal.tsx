'use client';
import { useEffect, useState } from 'react';
import { api, apiBlob, saveBlob } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { Button, Loading, Modal, Notice } from './ui';

/** File name for the statement. The PDF and the message are always in Bengali, whatever language the app is shown in. */
export const statementFileName = (name: string) => `হিসাব-বিবরণী-${name.replace(/[\\/:*?"<>|]/g, '').trim() || 'customer'}.pdf`;

export function WhatsAppModal({ customer, onClose }: { customer: { _id: string; name: string }; onClose: () => void }) {
  const { t } = useI18n();
  const [data, setData] = useState<{ message: string; url: string; file: File } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [wa, blob] = await Promise.all([api<{ message: string; url: string }>(`/customers/${customer._id}/whatsapp-dues`), apiBlob(`/customers/${customer._id}/statement.pdf`)]);
        if (!cancelled) setData({ ...wa, file: new File([blob], statementFileName(customer.name), { type: 'application/pdf' }) });
      } catch (e) { if (!cancelled) setError((e as Error).message); }
    })();
    return () => { cancelled = true; };
  }, [customer._id, customer.name]);

  // Phones can hand the PDF straight to WhatsApp through the share sheet. Computers usually can't.
  const canShare = !!data && typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [data.file] });

  async function share() {
    if (!data) return;
    try { await navigator.share({ files: [data.file], text: data.message, title: data.file.name }); }
    catch (e) { if ((e as Error).name !== 'AbortError') setError((e as Error).message); }
  }

  return (
    <Modal title={t('wa.title')} onClose={onClose}>
      {error && <Notice>{error}</Notice>}
      {!data && !error && <Loading />}
      {!data && !error && <p className="text-center text-sm text-ink-muted">{t('wa.preparing')}</p>}
      {data && (
        <div className="space-y-4">
          <div>
            <div className="mb-1 text-sm font-medium text-ink-soft">{t('wa.message')}</div>
            <pre lang="bn" className="whitespace-pre-wrap rounded-md border border-ink-line bg-paper p-3 font-[inherit] text-sm leading-relaxed">{data.message}</pre>
          </div>
          <p className="num text-sm text-ok">✓ {t('wa.ready', { kb: Math.max(1, Math.round(data.file.size / 1024)) })}</p>
          <div className="flex flex-wrap gap-2">
            {canShare && <Button onClick={share}>{t('wa.share')}</Button>}
            <Button variant={canShare ? 'ghost' : 'primary'} onClick={() => saveBlob(data.file, data.file.name)}>{t('wa.download')}</Button>
            <Button variant="ghost" onClick={() => window.open(data.url, '_blank', 'noopener')}>{t('wa.open')}</Button>
          </div>
          <p className="text-xs text-ink-muted">{t('wa.note')}</p>
        </div>
      )}
    </Modal>
  );
}
