import { memo } from 'react';
import {
  IconAdjustmentsHorizontal,
  IconChevronLeft,
  IconLayoutGrid,
  IconList,
  IconPlus,
  IconSearch,
  IconX,
} from '@tabler/icons-react';
import { useDriveStore } from '../stores/driveStore';
import { orvianIos } from '../lib/iosPlugin';

interface MobileTopBarProps {
  title: string;
  canGoBack: boolean;
  onGoBack: () => void;
  searchOpen: boolean;
  onToggleSearch: () => void;
  filtersOpen: boolean;
  onToggleFilters: () => void;
  onOpenAddSheet: () => void;
  showAdd?: boolean;
  showControls?: boolean;
}

export const MobileTopBar = memo(function MobileTopBar({
  title,
  canGoBack,
  onGoBack,
  searchOpen,
  onToggleSearch,
  filtersOpen,
  onToggleFilters,
  onOpenAddSheet,
  showAdd = true,
  showControls = true,
}: MobileTopBarProps) {
  const viewMode = useDriveStore((s) => s.viewMode);
  const setViewMode = useDriveStore((s) => s.setViewMode);

  return (
    <header
      className="shrink-0 bg-glass backdrop-blur-xl border-b border-border-subtle z-30"
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
    >
      <div className="h-[52px] px-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {canGoBack && (
            <button
              type="button"
              onClick={() => {
                void orvianIos.haptic('light');
                onGoBack();
              }}
              aria-label="Retour"
              className="w-11 h-11 -ml-1.5 rounded-full flex items-center justify-center text-ink active:scale-95 shrink-0"
            >
              <IconChevronLeft size={22} stroke={2} />
            </button>
          )}
          <h1 className="text-[18px] font-semibold tracking-[-0.02em] text-ink truncate pl-1">
            {title}
          </h1>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {showControls && (
            <>
              <button
                type="button"
                onClick={() => {
                  void orvianIos.haptic('light');
                  onToggleSearch();
                }}
                aria-label="Rechercher"
                className={`w-11 h-11 rounded-full flex items-center justify-center active:scale-95 transition-colors ${
                  searchOpen ? 'bg-surface-active text-ink' : 'text-ink-secondary'
                }`}
              >
                {searchOpen ? <IconX size={20} stroke={1.85} /> : <IconSearch size={20} stroke={1.85} />}
              </button>

              <button
                type="button"
                onClick={() => {
                  void orvianIos.haptic('selection');
                  setViewMode(viewMode === 'grid' ? 'list' : 'grid');
                }}
                aria-label="Changer d'affichage"
                className="w-11 h-11 rounded-full flex items-center justify-center text-ink-secondary active:scale-95"
              >
                {viewMode === 'grid' ? (
                  <IconList size={20} stroke={1.85} />
                ) : (
                  <IconLayoutGrid size={20} stroke={1.85} />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  void orvianIos.haptic('light');
                  onToggleFilters();
                }}
                aria-label="Filtres et tri"
                className={`w-11 h-11 rounded-full flex items-center justify-center active:scale-95 transition-colors ${
                  filtersOpen ? 'bg-surface-active text-ink' : 'text-ink-secondary'
                }`}
              >
                <IconAdjustmentsHorizontal size={20} stroke={1.85} />
              </button>
            </>
          )}

          {showAdd && (
            <button
              type="button"
              onClick={() => {
                void orvianIos.haptic('light');
                onOpenAddSheet();
              }}
              aria-label="Ajouter ou importer"
              className="w-9 h-9 ml-0.5 rounded-full bg-cta text-cta-ink flex items-center justify-center active:scale-95 shadow-[var(--shadow-xs)]"
            >
              <IconPlus size={19} stroke={2.1} />
            </button>
          )}
        </div>
      </div>
    </header>
  );
});
