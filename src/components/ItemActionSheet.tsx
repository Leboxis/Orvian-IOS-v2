import {
  IconArrowBackUp,
  IconChecks,
  IconCopy,
  IconFolderSymlink,
  IconPalette,
  IconPencil,
  IconShare,
  IconStar,
  IconStarFilled,
  IconTag,
  IconTrash,
  IconTrashX,
} from '@tabler/icons-react';
import { BottomSheet } from './BottomSheet';
import { formatBytes } from '../lib/format';
import type { Category, FileItem } from '../lib/tauri';

interface ItemActionSheetProps {
  item: FileItem | null;
  inTrash: boolean;
  categories: Category[];
  onClose: () => void;
  onToggleFavorite: (item: FileItem) => void;
  onToggleCategory: (item: FileItem, categoryId: number, assign: boolean) => void;
  onRename: (item: FileItem) => void;
  onMove: (item: FileItem) => void;
  onCopy: (item: FileItem) => void;
  onDuplicate: (item: FileItem) => void;
  onColor: (item: FileItem) => void;
  onShareDownload: (item: FileItem) => void;
  onSelectMultiple: (item: FileItem) => void;
  onTrash: (item: FileItem) => void;
  onRestore: (item: FileItem) => void;
  onDeletePermanent: (item: FileItem) => void;
}

export function ItemActionSheet({
  item,
  inTrash,
  categories,
  onClose,
  onToggleFavorite,
  onToggleCategory,
  onRename,
  onMove,
  onCopy,
  onDuplicate,
  onColor,
  onShareDownload,
  onSelectMultiple,
  onTrash,
  onRestore,
  onDeletePermanent,
}: ItemActionSheetProps) {
  const isDir = item?.type === 'dir';
  const assignedIds = new Set(
    (item?.categories ?? [])
      .map((c) => c.category_id ?? c.id)
      .filter((n): n is number => typeof n === 'number'),
  );

  const rowClass =
    'w-full min-h-[48px] px-3.5 rounded-[12px] flex items-center gap-3 text-[15px] text-ink bg-tray/60 active:bg-surface-active transition-colors text-left';

  return (
    <BottomSheet
      open={item !== null}
      onClose={onClose}
      title={item?.name}
      subtitle={
        item
          ? isDir
            ? 'Dossier'
            : item.size != null
              ? formatBytes(item.size)
              : 'Fichier'
          : undefined
      }
    >
      {item && (
        <div className="flex flex-col gap-2 pb-2">
          {inTrash ? (
            <>
              <button
                type="button"
                className={rowClass}
                onClick={() => {
                  onClose();
                  onRestore(item);
                }}
              >
                <IconArrowBackUp size={20} stroke={1.8} />
                <span>Restaurer</span>
              </button>
              <button
                type="button"
                className={`${rowClass} text-rose-500`}
                onClick={() => {
                  onClose();
                  onDeletePermanent(item);
                }}
              >
                <IconTrashX size={20} stroke={1.8} />
                <span>Supprimer définitivement</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={rowClass}
                onClick={() => {
                  onClose();
                  onToggleFavorite(item);
                }}
              >
                {item.is_favorite ? (
                  <IconStarFilled size={20} className="text-amber-400" />
                ) : (
                  <IconStar size={20} stroke={1.8} />
                )}
                <span>{item.is_favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}</span>
              </button>

              {!isDir && (
                <button
                  type="button"
                  className={rowClass}
                  onClick={() => {
                    onClose();
                    onShareDownload(item);
                  }}
                >
                  <IconShare size={20} stroke={1.8} />
                  <span>Télécharger / Partager</span>
                </button>
              )}

              <button
                type="button"
                className={rowClass}
                onClick={() => {
                  onClose();
                  onSelectMultiple(item);
                }}
              >
                <IconChecks size={20} stroke={1.8} />
                <span>Sélectionner</span>
              </button>

              {categories.length > 0 && (
                <div className="p-3 rounded-[12px] bg-tray/50 border border-border-subtle">
                  <div className="flex items-center gap-2 text-[12.5px] font-medium text-ink-secondary mb-2">
                    <IconTag size={15} stroke={1.8} />
                    <span>Catégories</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {categories.map((cat) => {
                      const active = assignedIds.has(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => onToggleCategory(item, cat.id, !active)}
                          className={`h-8 px-2.5 rounded-full text-[12.5px] font-medium flex items-center gap-1.5 border transition-colors active:scale-95 ${
                            active
                              ? 'bg-cta text-cta-ink border-transparent'
                              : 'bg-surface text-ink-secondary border-border-default'
                          }`}
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: cat.color ?? '#008AFD' }}
                          />
                          <span>{cat.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className={rowClass}
                  onClick={() => {
                    onClose();
                    onRename(item);
                  }}
                >
                  <IconPencil size={19} stroke={1.8} />
                  <span>Renommer</span>
                </button>
                <button
                  type="button"
                  className={rowClass}
                  onClick={() => {
                    onClose();
                    onMove(item);
                  }}
                >
                  <IconFolderSymlink size={19} stroke={1.8} />
                  <span>Déplacer</span>
                </button>
                <button
                  type="button"
                  className={rowClass}
                  onClick={() => {
                    onClose();
                    onCopy(item);
                  }}
                >
                  <IconCopy size={19} stroke={1.8} />
                  <span>Copier</span>
                </button>
                <button
                  type="button"
                  className={rowClass}
                  onClick={() => {
                    onClose();
                    onDuplicate(item);
                  }}
                >
                  <IconCopy size={19} stroke={1.8} />
                  <span>Dupliquer</span>
                </button>
              </div>

              {isDir && (
                <button
                  type="button"
                  className={rowClass}
                  onClick={() => {
                    onClose();
                    onColor(item);
                  }}
                >
                  <IconPalette size={20} stroke={1.8} />
                  <span>Couleur du dossier</span>
                </button>
              )}

              <button
                type="button"
                className={`${rowClass} text-rose-500 mt-1`}
                onClick={() => {
                  onClose();
                  onTrash(item);
                }}
              >
                <IconTrash size={20} stroke={1.8} />
                <span>Mettre à la corbeille</span>
              </button>
            </>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
