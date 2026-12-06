import { useState } from 'react';
import { IconCheck, IconTrash } from '@tabler/icons-react';
import { BottomSheet } from './BottomSheet';
import { formatBytes } from '../lib/format';
import { usePrefsStore } from '../stores/prefsStore';
import { orvianIos } from '../lib/iosPlugin';

const ACCENTS = ['#FF007A', '#0066FF', '#5A0EF4', '#10B981', '#E85D22', '#F5577A'];

export function PersonalizeDrawer() {
  const open = usePrefsStore((s) => s.personalizeOpen);
  const setOpen = usePrefsStore((s) => s.setPersonalizeOpen);
  const prefs = usePrefsStore((s) => s.prefs);
  const cacheStats = usePrefsStore((s) => s.cacheStats);
  const updatePrefs = usePrefsStore((s) => s.updatePrefs);
  const clearThumbCache = usePrefsStore((s) => s.clearThumbCache);
  const [clearing, setClearing] = useState(false);

  const handleClearCache = async () => {
    setClearing(true);
    try {
      await clearThumbCache();
      void orvianIos.haptic('success');
    } finally {
      setClearing(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={() => setOpen(false)}
      title="Personnaliser"
      subtitle="Apparence, affichage et cache local"
    >
      <div className="flex flex-col gap-4 pb-4">
        <section>
          <div className="text-[12.5px] font-medium text-ink-secondary mb-2">Couleur d'accent</div>
          <div className="flex items-center gap-2.5 flex-wrap">
            {ACCENTS.map((hex) => {
              const active = prefs.accent.toLowerCase() === hex.toLowerCase();
              return (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Accent ${hex}`}
                  onClick={() => {
                    void orvianIos.haptic('selection');
                    void updatePrefs({ accent: hex });
                  }}
                  className="w-10 h-10 rounded-full flex items-center justify-center active:scale-95 border border-black/10"
                  style={{ backgroundColor: hex }}
                >
                  {active && <IconCheck size={18} className="text-white" stroke={2.4} />}
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <div className="text-[12.5px] font-medium text-ink-secondary mb-2">Ratio des vignettes</div>
          <div className="grid grid-cols-3 gap-2">
            {(['4:3', '16:10', '1:1'] as const).map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => {
                  void orvianIos.haptic('selection');
                  void updatePrefs({ card_aspect: ratio });
                }}
                className={`h-11 rounded-[12px] text-[14px] font-medium border active:scale-95 ${
                  prefs.card_aspect === ratio
                    ? 'bg-cta text-cta-ink border-transparent'
                    : 'bg-tray text-ink-secondary border-border-default'
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <div className="text-[12.5px] font-medium text-ink-secondary">Métadonnées affichées</div>
          {(
            [
              ['show_size', 'Taille du fichier'],
              ['show_categories', 'Badges de catégories'],
              ['show_extension', "Badge d'extension"],
            ] as const
          ).map(([key, label]) => {
            const checked = Boolean(prefs[key]);
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  void orvianIos.haptic('selection');
                  void updatePrefs({ [key]: !checked });
                }}
                className="w-full min-h-[48px] px-3.5 rounded-[12px] bg-tray/60 flex items-center justify-between"
              >
                <span className="text-[14.5px] text-ink">{label}</span>
                <span
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                    checked ? 'bg-[var(--user-accent)] justify-end' : 'bg-border-strong justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
                </span>
              </button>
            );
          })}
        </section>

        <section>
          <div className="text-[12.5px] font-medium text-ink-secondary mb-2">
            Conflits d'upload / déplacement
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['rename', 'Renommer'],
                ['version', 'Versionner'],
                ['error', 'Bloquer'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  void orvianIos.haptic('selection');
                  void updatePrefs({ conflict_policy: val });
                }}
                className={`h-11 rounded-[12px] text-[13.5px] font-medium border active:scale-95 ${
                  prefs.conflict_policy === val
                    ? 'bg-cta text-cta-ink border-transparent'
                    : 'bg-tray text-ink-secondary border-border-default'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        <section className="p-3.5 rounded-[14px] bg-tray/60 border border-border-subtle flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[14px] font-medium text-ink">Cache miniatures</span>
            <span className="text-[12.5px] text-ink-secondary tabular-nums">
              {formatBytes(cacheStats.disk_bytes)} / {prefs.thumb_cache_mb} Mo
            </span>
          </div>
          <button
            type="button"
            disabled={clearing}
            onClick={() => void handleClearCache()}
            className="w-full h-11 rounded-[12px] bg-surface border border-border-default text-rose-500 text-[14px] font-medium flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            <IconTrash size={17} stroke={1.8} />
            <span>{clearing ? 'Vidage…' : 'Vider le cache miniatures'}</span>
          </button>
        </section>
      </div>
    </BottomSheet>
  );
}
