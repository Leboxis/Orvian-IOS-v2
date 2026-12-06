import { memo } from 'react';
import {
  IconClock,
  IconDotsCircleHorizontal,
  IconHome,
  IconHomeFilled,
  IconStar,
  IconStarFilled,
  IconTag,
} from '@tabler/icons-react';
import { orvianIos } from '../lib/iosPlugin';

export type MobileTab = 'drive' | 'favorites' | 'categories' | 'recents' | 'more';

interface MobileTabBarProps {
  activeTab: MobileTab;
  trashCount: number;
  onSelectTab: (tab: MobileTab) => void;
}

const TABS: { id: MobileTab; label: string }[] = [
  { id: 'drive', label: 'Drive' },
  { id: 'favorites', label: 'Favoris' },
  { id: 'categories', label: 'Catégories' },
  { id: 'recents', label: 'Récents' },
  { id: 'more', label: 'Plus' },
];

export const MobileTabBar = memo(function MobileTabBar({
  activeTab,
  trashCount,
  onSelectTab,
}: MobileTabBarProps) {
  const renderIcon = (id: MobileTab, active: boolean) => {
    switch (id) {
      case 'drive':
        return active ? <IconHomeFilled size={22} /> : <IconHome size={22} stroke={1.75} />;
      case 'favorites':
        return active ? <IconStarFilled size={22} /> : <IconStar size={22} stroke={1.75} />;
      case 'categories':
        return <IconTag size={22} stroke={active ? 2.1 : 1.75} />;
      case 'recents':
        return <IconClock size={22} stroke={active ? 2.1 : 1.75} />;
      case 'more':
        return <IconDotsCircleHorizontal size={22} stroke={active ? 2.1 : 1.75} />;
    }
  };

  return (
    <nav
      aria-label="Navigation principale"
      className="shrink-0 bg-glass backdrop-blur-xl border-t border-border-subtle z-30"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="h-[58px] px-1 grid grid-cols-5 items-center">
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          const showBadge = tab.id === 'more' && trashCount > 0;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                void orvianIos.haptic('selection');
                onSelectTab(tab.id);
              }}
              className={`h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-[12px] active:scale-95 transition-colors ${
                active ? 'text-ink font-medium' : 'text-ink-muted font-normal'
              }`}
            >
              <span className="relative flex items-center justify-center">
                {renderIcon(tab.id, active)}
                {showBadge && (
                  <span
                    aria-label={`${trashCount} dans la corbeille`}
                    className="absolute -top-1 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-semibold flex items-center justify-center"
                  >
                    {trashCount > 99 ? '99+' : trashCount}
                  </span>
                )}
              </span>
              <span className="text-[10.5px] leading-tight">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
});
