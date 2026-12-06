import { Suspense, lazy, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconFile,
  IconLoader2,
  IconPencil,
  IconPlayerPlayFilled,
  IconShare,
  IconStar,
  IconStarFilled,
  IconX,
} from '@tabler/icons-react';
import { classifyPreview, formatBytes } from '../lib/format';
import { orvianIos } from '../lib/iosPlugin';
import { api, type FileItem, type QuickLookInfo } from '../lib/tauri';
import { useDriveStore } from '../stores/driveStore';

const ImageViewer = lazy(() =>
  import('./ImageViewer').then((m) => ({ default: m.ImageViewer })),
);

interface QuickLookModalProps {
  items: FileItem[];
  onDownload: (item: FileItem) => void;
}

export const QuickLookModal = memo(function QuickLookModal(props: QuickLookModalProps) {
  const isOpen = useDriveStore((s) => s.quickLookId != null);
  if (!isOpen) return null;
  return <QuickLookModalContent {...props} />;
});

function QuickLookModalContent({ items, onDownload }: QuickLookModalProps) {
  const quickLookId = useDriveStore((s) => s.quickLookId);
  const quickLookAdHoc = useDriveStore((s) => s.quickLookAdHoc);
  const openQuickLook = useDriveStore((s) => s.openQuickLook);
  const optimisticFavorite = useDriveStore((s) => s.optimisticFavorite);
  const toggleFavorite = useCallback(
    async (target: FileItem) => {
      const next = !target.is_favorite;
      optimisticFavorite([target.id], next);
      await api.toggleFavorite(target.id, next).catch(() => {
        optimisticFavorite([target.id], !next);
      });
    },
    [optimisticFavorite],
  );

  const previewable = useMemo(() => items.filter((i) => i.type !== 'dir'), [items]);
  const currentIdx = previewable.findIndex((i) => i.id === quickLookId);
  const item =
    currentIdx >= 0
      ? previewable[currentIdx]
      : quickLookAdHoc && quickLookAdHoc.id === quickLookId
        ? quickLookAdHoc
        : null;

  const [info, setInfo] = useState<QuickLookInfo | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [tooLarge, setTooLarge] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const launchedVideoIdRef = useRef<number | null>(null);

  const kind = item ? classifyPreview(item.name, item.mime_type) : 'other';

  const close = useCallback(() => {
    launchedVideoIdRef.current = null;
    openQuickLook(null);
  }, [openQuickLook]);

  useEffect(() => {
    if (!item) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setInfo(null);
    setTextContent(null);
    setTooLarge(false);
    setIsEditing(false);

    (async () => {
      try {
        if (kind === 'text') {
          const res = await api.readTextPreview(item.id, item.size ?? 0);
          if (cancelled) return;
          setTooLarge(res.too_large);
          setTextContent(res.content);
          setDraft(res.content ?? '');
        } else {
          const ql = await api.getQuicklookInfo(item.id);
          if (cancelled) return;
          setInfo(ql);
          if (kind === 'video' && launchedVideoIdRef.current !== item.id) {
            launchedVideoIdRef.current = item.id;
            void orvianIos.playNativeVideo(ql.media_url, item.name).catch(() => {});
          }
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [item, kind]);

  if (!item) return null;

  const hasPrev = currentIdx > 0;
  const hasNext = currentIdx >= 0 && currentIdx < previewable.length - 1;
  const goPrev = () => {
    if (hasPrev) openQuickLook(previewable[currentIdx - 1].id);
  };
  const goNext = () => {
    if (hasNext) openQuickLook(previewable[currentIdx + 1].id);
  };

  if (kind === 'image' && info) {
    return (
      <Suspense
        fallback={
          <div className="fixed inset-0 z-[95] bg-black flex items-center justify-center text-white">
            <IconLoader2 size={28} className="animate-spin" />
          </div>
        }
      >
        <ImageViewer
          src={info.media_url}
          title={item.name}
          isFavorite={item.is_favorite}
          onToggleFavorite={() => void toggleFavorite(item)}
          onClose={close}
          onDownload={() => onDownload(item)}
          onPrev={goPrev}
          onNext={goNext}
          hasPrev={hasPrev}
          hasNext={hasNext}
        />
      </Suspense>
    );
  }

  const handleSaveText = async () => {
    setSaving(true);
    try {
      await api.saveTextFile(item.id, draft);
      setTextContent(draft);
      setIsEditing(false);
      void orvianIos.haptic('success');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[95] bg-canvas flex flex-col">
      <header
        className="shrink-0 bg-glass backdrop-blur-xl border-b border-border-subtle px-3 pb-2.5 flex items-center justify-between gap-2"
        style={{ paddingTop: 'calc(8px + env(safe-area-inset-top, 0px))' }}
      >
        <button
          type="button"
          onClick={close}
          aria-label="Fermer"
          className="w-11 h-11 rounded-full bg-tray text-ink flex items-center justify-center active:scale-95 shrink-0"
        >
          <IconX size={20} stroke={2} />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <div className="text-[15px] font-semibold text-ink truncate">{item.name}</div>
          {item.size != null && (
            <div className="text-[11.5px] text-ink-secondary tabular-nums">
              {formatBytes(item.size)}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              void orvianIos.haptic('light');
              void toggleFavorite(item);
            }}
            aria-label="Favori"
            className="w-11 h-11 rounded-full bg-tray text-ink flex items-center justify-center active:scale-95"
          >
            {item.is_favorite ? (
              <IconStarFilled size={19} className="text-amber-400" />
            ) : (
              <IconStar size={19} stroke={1.8} />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              void orvianIos.haptic('light');
              onDownload(item);
            }}
            aria-label="Partager"
            className="w-11 h-11 rounded-full bg-tray text-ink flex items-center justify-center active:scale-95"
          >
            <IconShare size={19} stroke={1.8} />
          </button>
        </div>
      </header>

      <main
        className="flex-1 min-h-0 scroll-native p-4 flex flex-col items-center justify-center"
        style={{ paddingBottom: 'calc(20px + env(safe-area-inset-bottom, 0px))' }}
      >
        {loading && (
          <div className="flex flex-col items-center gap-3 text-ink-secondary">
            <IconLoader2 size={28} className="animate-spin" />
            <span className="text-[14px]">Chargement…</span>
          </div>
        )}

        {!loading && loadError && (
          <div className="max-w-sm p-4 rounded-[16px] bg-surface border border-rose-500/30 text-center flex flex-col items-center gap-2">
            <IconAlertTriangle size={26} className="text-rose-500" />
            <p className="text-[14px] text-ink">{loadError}</p>
          </div>
        )}

        {!loading && !loadError && kind === 'video' && info && (
          <div className="w-full max-w-md flex flex-col items-center gap-4">
            <video
              src={info.media_url}
              controls
              playsInline
              className="w-full rounded-[16px] bg-black max-h-[50dvh]"
            />
            <button
              type="button"
              onClick={() => {
                void orvianIos.haptic('medium');
                void orvianIos.playNativeVideo(info.media_url, item.name);
              }}
              className="w-full h-12 rounded-[14px] bg-cta text-cta-ink font-medium text-[15px] flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              <IconPlayerPlayFilled size={18} />
              <span>Lire dans le lecteur natif iOS</span>
            </button>
            <button
              type="button"
              onClick={() => onDownload(item)}
              className="w-full h-11 rounded-[14px] bg-surface border border-border-default text-ink font-medium text-[14px] flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              <IconShare size={18} />
              <span>Partager / Ouvrir dans VLC…</span>
            </button>
          </div>
        )}

        {!loading && !loadError && kind === 'audio' && info && (
          <div className="w-full max-w-md p-6 rounded-[20px] bg-surface border border-border-subtle flex flex-col items-center gap-4">
            <audio src={info.media_url} controls className="w-full" />
          </div>
        )}

        {!loading && !loadError && kind === 'text' && (
          <div className="w-full h-full flex flex-col gap-3">
            {tooLarge ? (
              <div className="m-auto text-center text-ink-secondary">
                <p className="text-[14px] mb-3">Fichier trop volumineux pour l'aperçu (&gt; 2 Mo).</p>
                <button
                  type="button"
                  onClick={() => onDownload(item)}
                  className="h-11 px-4 rounded-[12px] bg-cta text-cta-ink text-[14px] font-medium"
                >
                  Télécharger / Partager
                </button>
              </div>
            ) : (
              <>
                <div className="flex justify-end gap-2">
                  {isEditing ? (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveText()}
                      className="h-10 px-4 rounded-[10px] bg-cta text-cta-ink text-[14px] font-medium flex items-center gap-1.5"
                    >
                      <IconCheck size={17} />
                      <span>{saving ? 'Enregistrement…' : 'Enregistrer'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      className="h-10 px-4 rounded-[10px] bg-surface border border-border-default text-ink text-[14px] font-medium flex items-center gap-1.5"
                    >
                      <IconPencil size={16} />
                      <span>Modifier</span>
                    </button>
                  )}
                </div>
                {isEditing ? (
                  <textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    className="flex-1 w-full p-3.5 rounded-[14px] bg-surface border border-border-default font-mono text-[16px] text-ink resize-none outline-none"
                  />
                ) : (
                  <pre className="flex-1 w-full p-3.5 rounded-[14px] bg-surface border border-border-subtle font-mono text-[13.5px] text-ink whitespace-pre-wrap break-words overflow-auto">
                    {textContent ?? ''}
                  </pre>
                )}
              </>
            )}
          </div>
        )}

        {!loading && !loadError && kind === 'pdf' && info && (
          <iframe
            src={info.media_url}
            title={item.name}
            className="w-full h-full rounded-[14px] border border-border-subtle bg-white"
          />
        )}

        {!loading && !loadError && kind === 'other' && (
          <div className="flex flex-col items-center gap-4 text-center">
            <IconFile size={48} stroke={1.4} className="text-ink-muted" />
            <p className="text-[14px] text-ink-secondary">Aperçu non disponible pour ce format.</p>
            <button
              type="button"
              onClick={() => onDownload(item)}
              className="h-11 px-5 rounded-[12px] bg-cta text-cta-ink text-[14.5px] font-medium flex items-center gap-2"
            >
              <IconShare size={18} />
              <span>Télécharger / Partager</span>
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
