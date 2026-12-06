import {
  IconChevronRight,
  IconCloud,
  IconKey,
  IconPalette,
  IconTrash,
} from '@tabler/icons-react';
import { formatBytes } from '../lib/format';
import { useDriveStore } from '../stores/driveStore';
import { ThemeToggle } from './ThemeToggle';

interface MoreViewProps {
  onOpenTrash: () => void;
  onOpenStorage: () => void;
  onOpenPersonalize: () => void;
  onOpenToken: () => void;
}

export function MoreView({
  onOpenTrash,
  onOpenStorage,
  onOpenPersonalize,
  onOpenToken,
}: MoreViewProps) {
  const profile = useDriveStore((s) => s.profile);
  const driveInfo = useDriveStore((s) => s.driveInfo);
  const trashCount = useDriveStore((s) => s.trashCount);

  const usedPct =
    driveInfo && driveInfo.size > 0
      ? Math.min(100, Math.round((driveInfo.used_size / driveInfo.size) * 100))
      : 0;

  const rowClass =
    'w-full min-h-[54px] px-4 rounded-[14px] bg-surface border border-border-subtle flex items-center justify-between gap-3 active:scale-[0.99] transition-transform';

  return (
    <div className="scroll-native flex-1 px-4 py-4 flex flex-col gap-3">
      <div className="p-4 rounded-[16px] bg-surface border border-border-subtle flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[16px] font-semibold text-ink truncate">
            {profile?.display_name ?? 'Orvian kDrive'}
          </div>
          <div className="text-[12.5px] text-ink-secondary truncate">
            {profile?.email ?? 'Compte personnel'}
          </div>
        </div>
        <ThemeToggle />
      </div>

      <button type="button" onClick={onOpenStorage} className={rowClass}>
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <IconCloud size={21} stroke={1.8} className="text-ink-secondary shrink-0" />
          <div className="min-w-0 flex-1 text-left">
            <div className="text-[15px] font-medium text-ink">Espace & Statistiques</div>
            {driveInfo && (
              <div className="text-[12px] text-ink-secondary tabular-nums mt-0.5">
                {formatBytes(driveInfo.used_size)} / {formatBytes(driveInfo.size)} ({usedPct}%)
              </div>
            )}
          </div>
        </div>
        <IconChevronRight size={18} className="text-ink-muted shrink-0" />
      </button>

      <button type="button" onClick={onOpenTrash} className={rowClass}>
        <div className="flex items-center gap-3">
          <IconTrash size={21} stroke={1.8} className="text-rose-500 shrink-0" />
          <span className="text-[15px] font-medium text-ink">Corbeille</span>
        </div>
        <div className="flex items-center gap-2">
          {trashCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-500 text-[12px] font-semibold tabular-nums">
              {trashCount}
            </span>
          )}
          <IconChevronRight size={18} className="text-ink-muted" />
        </div>
      </button>

      <button type="button" onClick={onOpenPersonalize} className={rowClass}>
        <div className="flex items-center gap-3">
          <IconPalette size={21} stroke={1.8} className="text-ink-secondary shrink-0" />
          <span className="text-[15px] font-medium text-ink">Personnaliser & Cache</span>
        </div>
        <IconChevronRight size={18} className="text-ink-muted" />
      </button>

      <button type="button" onClick={onOpenToken} className={rowClass}>
        <div className="flex items-center gap-3">
          <IconKey size={21} stroke={1.8} className="text-ink-secondary shrink-0" />
          <span className="text-[15px] font-medium text-ink">Token API kDrive</span>
        </div>
        <IconChevronRight size={18} className="text-ink-muted" />
      </button>
    </div>
  );
}
