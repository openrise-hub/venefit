import { useState } from 'react';
import useSWR from 'swr';
import { ModalBackdrop, ModalBody, ModalContainer, ModalDialog, ModalHeader, ModalHeading } from '@heroui/react';
import { Check, Copy, ExternalLink, Link2, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { createClientShareLink, getClientShareLink, revokeClientShareLink } from '../lib/api';
import { useT } from '../lib/i18n';
import { showToast } from '../lib/toastStore';
import type { Client, ShareLinkRecord } from '../types';
import ModalCloseButton from './ModalCloseButton';

interface ShareClientModalProps {
  isOpen: boolean;
  onClose: () => void;
  client: Client;
}

function buildShareUrl(token: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/share/${encodeURIComponent(token)}`;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function ShareLinkBody({
  isLoading,
  shareLink,
  shareUrl,
  busy,
  copied,
  onCopy,
  onGenerate,
  onRevoke
}: {
  isLoading: boolean;
  shareLink: ShareLinkRecord | null;
  shareUrl: string;
  busy: boolean;
  copied: boolean;
  onCopy: () => void;
  onGenerate: () => void;
  onRevoke: () => void;
}) {
  const { t } = useT();
  if (isLoading && !shareLink) {
    return <div className="skeleton-block h-20 w-full" />;
  }
  if (!shareLink) {
    return (
      <div className="text-center py-3">
        <button
          type="button"
          disabled={busy}
          onClick={onGenerate}
          className="h-10 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Link2 className="w-4 h-4" aria-hidden="true" />
          <span>{busy ? t('Generando…', 'Generating…') : t('Crear enlace de solo lectura', 'Create read-only link')}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <label htmlFor="client-share-url" className="text-xs font-semibold text-muted block">
          {t('Enlace activo para el atleta', 'Active athlete link')}
        </label>
        <div className="flex items-center gap-1.5">
          <input
            id="client-share-url"
            type="text"
            readOnly
            value={shareUrl}
            onFocus={(e) => e.currentTarget.select()}
            className="flex-1 h-9 px-3 rounded-lg border border-border bg-background text-xs font-mono text-foreground"
          />
          <button
            type="button"
            onClick={onCopy}
            className="h-9 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{copied ? t('Copiado', 'Copied') : t('Copiar', 'Copy')}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <a
          href={shareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="h-8 px-3 rounded-lg border border-border bg-surface-secondary hover:border-foreground/30 text-xs font-semibold text-foreground inline-flex items-center gap-1.5"
        >
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('Abrir vista', 'Open preview')}</span>
        </a>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={onGenerate}
            className="h-8 px-2.5 rounded-lg border border-border bg-surface-secondary hover:border-foreground/30 text-xs font-semibold text-muted hover:text-foreground inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('Regenerar', 'Rotate')}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onRevoke}
            className="h-8 px-2.5 rounded-lg border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-semibold text-rose-400 inline-flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('Revocar', 'Revoke')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ShareClientModal({ isOpen, onClose, client }: ShareClientModalProps) {
  const { t } = useT();
  const { data: shareLink = null, isLoading, mutate } = useSWR<ShareLinkRecord | null>(
    isOpen ? ['share_link', client.id] : null,
    () => getClientShareLink(client.id),
    { revalidateOnFocus: false }
  );
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const shareUrl = shareLink ? buildShareUrl(shareLink.token) : '';

  const handleGenerate = async () => {
    try {
      setBusy(true);
      const created = await createClientShareLink(client.id);
      await mutate(created, { revalidate: false });
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    try {
      setBusy(true);
      const ok = await revokeClientShareLink(client.id);
      if (ok) await mutate(null, { revalidate: false });
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!shareUrl) return;
    const ok = await copyText(shareUrl);
    if (ok) {
      setCopied(true);
      showToast(t('Enlace copiado al portapapeles', 'Link copied to clipboard'), 'success');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <ModalBackdrop isOpen={isOpen} onOpenChange={(open) => !open && onClose()}>
      <ModalContainer size="md" placement="center" className="p-2 sm:p-4">
        <ModalDialog className="w-full max-w-lg mx-auto overflow-hidden border border-border bg-surface rounded-xl">
          <ModalHeader className="flex items-center justify-between border-b border-border pb-3.5 gap-2">
            <ModalHeading className="text-sm sm:text-base font-bold text-foreground truncate flex items-center gap-2">
              <Link2 className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
              <span>{t(`Compartir con ${client.name}`, `Share with ${client.name}`)}</span>
            </ModalHeading>
            <ModalCloseButton onClick={onClose} ariaLabel={t('Cerrar compartir cliente', 'Close share modal')} />
          </ModalHeader>

          <ModalBody className="py-4 space-y-4">
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/[0.06] px-3 py-2.5 flex items-start gap-2 text-xs text-foreground/90">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-snug">
                {t(
                  'Enlace de solo lectura sin inicio de sesión. Muestra el plan semanal, adherencia y últimas medidas, ocultando correo, teléfono y notas privadas.',
                  'Read-only link with no login required. Shows weekly plan, adherence, and latest measurements while hiding email, phone, and private notes.'
                )}
              </p>
            </div>

            <ShareLinkBody
              isLoading={isLoading}
              shareLink={shareLink}
              shareUrl={shareUrl}
              busy={busy}
              copied={copied}
              onCopy={() => void handleCopy()}
              onGenerate={() => void handleGenerate()}
              onRevoke={() => void handleRevoke()}
            />
          </ModalBody>
        </ModalDialog>
      </ModalContainer>
    </ModalBackdrop>
  );
}
