import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import {
  IconAlertTriangle,
  IconFileUpload,
  IconFolderPlus,
  IconPhoto,
  IconRefresh,
  IconX,
} from '@tabler/icons-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BottomSheet } from './components/BottomSheet';
import { BulkActionBar } from './components/BulkActionBar';
import { ConfirmTrashModal } from './components/ConfirmTrashModal';
import { FileGrid } from './components/FileGrid';
import { FileList } from './components/FileList';
import { FolderColorModal } from './components/FolderColorModal';
import { FolderPickerModal } from './components/FolderPickerModal';
import { ItemActionSheet } from './components/ItemActionSheet';
import { MobileTabBar, type MobileTab } from './components/MobileTabBar';
import { MobileTopBar } from './components/MobileTopBar';
import { MoreView } from './components/MoreView';
import { PersonalizeDrawer } from './components/PersonalizeDrawer';
import { PromptModal } from './components/PromptModal';
import { QuickLookModal } from './components/QuickLookModal';
import { SearchBar } from './components/SearchBar';
import { SubHeaderBar } from './components/SubHeaderBar';
import { TokenOnboardingModal } from './components/TokenOnboardingModal';
import { TransferPill } from './components/TransferPill';
import { orvianIos } from './lib/iosPlugin';
import { matchesSearchQuery, parseSearchQuery } from './lib/searchQuery';
import { api, type FileItem } from './lib/tauri';
import { classifyFileFilterType, useDriveStore } from './stores/driveStore';
import { usePrefsStore } from './stores/prefsStore';

const SortableCategoryStack = lazy(() =>
  import('./components/SortableCategoryStack').then((m) => ({ default: m.SortableCategoryStack })),
);
const StorageView = lazy(() =>
  import('./components/StorageView').then((m) => ({ default: m.StorageView })),
);

function newTransferId(prefix: string): string {
  const rnd =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rnd}`;
}

export function App() {
  const reducedMotion = useReducedMotion();

  const authenticated = useDriveStore((s) => s.authenticated);
  const view = useDriveStore((s) => s.view);
  const rootFolder = useDriveStore((s) => s.rootFolder);
  const breadcrumbs = useDriveStore((s) => s.breadcrumbs);
  const items = useDriveStore((s) => s.items);
  const categories = useDriveStore((s) => s.categories);
  const activeCategoryId = useDriveStore((s) => s.activeCategoryId);
  const activeCategoryIds = useDriveStore((s) => s.activeCategoryIds);
  const viewMode = useDriveStore((s) => s.viewMode);
  const sortBy = useDriveStore((s) => s.sortBy);
  const sortDir = useDriveStore((s) => s.sortDir);
  const fileTypeFilter = useDriveStore((s) => s.fileTypeFilter);
  const videoOrientationFilter = useDriveStore((s) => s.videoOrientationFilter);
  const videoOrientations = useDriveStore((s) => s.videoOrientations);
  const searchQuery = useDriveStore((s) => s.searchQuery);
  const trashCount = useDriveStore((s) => s.trashCount);
  const hasMore = useDriveStore((s) => s.hasMore);
  const loadingMore = useDriveStore((s) => s.loadingMore);
  const error = useDriveStore((s) => s.error);
  const apiError = useDriveStore((s) => s.apiError);
  const selectedIds = useDriveStore((s) => s.selectedIds);

  const bootstrap = useDriveStore((s) => s.bootstrap);
  const openFolder = useDriveStore((s) => s.openFolder);
  const openSpecialView = useDriveStore((s) => s.openSpecialView);
  const openStorageView = useDriveStore((s) => s.openStorageView);
  const openQuickLook = useDriveStore((s) => s.openQuickLook);
  const optimisticFavorite = useDriveStore((s) => s.optimisticFavorite);
  const toggleSelect = useDriveStore((s) => s.toggleSelect);
  const clearSelection = useDriveStore((s) => s.clearSelection);
  const refreshCurrent = useDriveStore((s) => s.refreshCurrent);
  const loadMore = useDriveStore((s) => s.loadMore);
  const setAuthenticated = useDriveStore((s) => s.setAuthenticated);
  const startOptimisticTransfer = useDriveStore((s) => s.startOptimisticTransfer);
  const handleTransferEvent = useDriveStore((s) => s.handleTransferEvent);
  const failTransfer = useDriveStore((s) => s.failTransfer);

  const loadPrefs = usePrefsStore((s) => s.loadPrefs);
  const setPersonalizeOpen = usePrefsStore((s) => s.setPersonalizeOpen);

  const [moreRootOpen, setMoreRootOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [tokenModalOpen, setTokenModalOpen] = useState(false);
  const [actionItem, setActionItem] = useState<FileItem | null>(null);

  const [renameTarget, setRenameTarget] = useState<FileItem | null>(null);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [colorTarget, setColorTarget] = useState<FileItem | null>(null);
  const [pickerState, setPickerState] = useState<{ mode: 'move' | 'copy'; ids: number[] } | null>(null);
  const [trashConfirm, setTrashConfirm] = useState<{
    mode: 'trash' | 'permanent' | 'empty';
    targets: { id: number; name: string }[];
  } | null>(null);

  useEffect(() => {
    void loadPrefs();
    void bootstrap();
    let unlistenAuth: (() => void) | undefined;
    void listen('auth-required', () => setAuthenticated(false))
      .then((fn) => {
        unlistenAuth = fn;
      })
      .catch(() => {});
    return () => {
      unlistenAuth?.();
    };
  }, [bootstrap, loadPrefs, setAuthenticated]);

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

  const activeTab: MobileTab = useMemo(() => {
    if (moreRootOpen || view === 'trash' || view === 'storage') return 'more';
    if (view === 'favorites') return 'favorites';
    if (view === 'categories') return 'categories';
    if (view === 'recents') return 'recents';
    return 'drive';
  }, [moreRootOpen, view]);

  const handleSelectTab = useCallback(
    (tab: MobileTab) => {
      clearSelection();
      setSearchOpen(false);
      if (tab === 'more') {
        setMoreRootOpen(true);
        return;
      }
      setMoreRootOpen(false);
      if (tab === 'drive') {
        void openFolder(rootFolder.id, rootFolder.name);
      } else {
        void openSpecialView(tab);
      }
    },
    [clearSelection, openFolder, openSpecialView, rootFolder.id, rootFolder.name],
  );

  const currentDirId = useMemo(() => {
    const last = breadcrumbs[breadcrumbs.length - 1];
    return last && last.id > 0 ? last.id : rootFolder.id;
  }, [breadcrumbs, rootFolder.id]);

  const visibleItems = useMemo(() => {
    let list = items;
    if (fileTypeFilter !== 'all') {
      list = list.filter((it) => classifyFileFilterType(it) === fileTypeFilter);
    }
    if (videoOrientationFilter !== 'all') {
      list = list.filter((it) => videoOrientations[it.id] === videoOrientationFilter);
    }
    if (view === 'search' && searchQuery.trim()) {
      const parsed = parseSearchQuery(searchQuery);
      list = list.filter((it) => matchesSearchQuery(it.name, parsed));
    }
    if (sortBy !== 'default') {
      const dir = sortDir === 'asc' ? 1 : -1;
      list = [...list].sort((a, b) => {
        if (a.type === 'dir' && b.type !== 'dir') return -1;
        if (a.type !== 'dir' && b.type === 'dir') return 1;
        if (sortBy === 'name') return a.name.localeCompare(b.name) * dir;
        if (sortBy === 'size') return ((a.size ?? 0) - (b.size ?? 0)) * dir;
        if (sortBy === 'added_at') return ((a.added_at ?? 0) - (b.added_at ?? 0)) * dir;
        if (sortBy === 'last_modified_at')
          return ((a.last_modified_at ?? 0) - (b.last_modified_at ?? 0)) * dir;
        return (a.extension_type ?? '').localeCompare(b.extension_type ?? '') * dir;
      });
    }
    return list;
  }, [
    items,
    fileTypeFilter,
    videoOrientationFilter,
    videoOrientations,
    view,
    searchQuery,
    sortBy,
    sortDir,
  ]);

  const handleUploadPaths = useCallback(
    async (paths: string[]) => {
      if (paths.length === 0) return;
      const transferId = newTransferId('up');
      const label =
        paths.length === 1
          ? paths[0].split(/[\\/]/).pop() ?? 'Fichier'
          : `${paths.length} éléments`;
      startOptimisticTransfer(transferId, label, 'upload', { localPaths: paths });
      try {
        await api.uploadLocalPaths(transferId, paths, currentDirId, handleTransferEvent);
        void orvianIos.haptic('success');
        void refreshCurrent();
      } catch (err) {
        failTransfer(transferId, err instanceof Error ? err.message : String(err));
      }
    },
    [currentDirId, failTransfer, handleTransferEvent, refreshCurrent, startOptimisticTransfer],
  );

  const handleImportPhotos = useCallback(async () => {
    setAddSheetOpen(false);
    const paths = await orvianIos.pickPhotos(true);
    await handleUploadPaths(paths);
  }, [handleUploadPaths]);

  const handleImportFiles = useCallback(async () => {
    setAddSheetOpen(false);
    const picked = await openDialog({ multiple: true });
    if (!picked) return;
    const paths = Array.isArray(picked) ? picked : [picked];
    await handleUploadPaths(paths);
  }, [handleUploadPaths]);

  const handleShareDownload = useCallback(
    async (targets: FileItem[]) => {
      if (targets.length === 0) return;
      const transferId = newTransferId('dl');
      const label = targets.length === 1 ? targets[0].name : `${targets.length} fichiers`;
      startOptimisticTransfer(transferId, label, 'download');
      try {
        const tuples: [number, string, boolean][] = targets.map((f) => [
          f.id,
          f.name,
          f.type === 'dir',
        ]);
        const localPaths = await api.downloadToTemp(transferId, tuples, handleTransferEvent);
        void orvianIos.haptic('success');
        await orvianIos.shareFiles(localPaths);
      } catch (err) {
        failTransfer(transferId, err instanceof Error ? err.message : String(err));
      }
    },
    [failTransfer, handleTransferEvent, startOptimisticTransfer],
  );

  const handleOpenItem = useCallback(
    (item: FileItem) => {
      if (selectedIds.size > 0) {
        void orvianIos.haptic('selection');
        toggleSelect(item.id);
        return;
      }
      if (item.type === 'dir') {
        void orvianIos.haptic('light');
        void openFolder(item.id, item.name);
      } else {
        openQuickLook(item.id);
      }
    },
    [openFolder, openQuickLook, selectedIds.size, toggleSelect],
  );

  const topTitle = useMemo(() => {
    if (moreRootOpen) return 'Plus';
    if (view === 'storage') return 'Espace & Stats';
    if (view === 'trash') return 'Corbeille';
    if (view === 'favorites') return 'Favoris';
    if (view === 'recents') return 'Récents';
    if (view === 'categories') {
      const activeCat = categories.find((c) => c.id === activeCategoryId);
      return activeCat ? activeCat.name : 'Catégories';
    }
    if (view === 'search') return 'Recherche';
    return breadcrumbs[breadcrumbs.length - 1]?.name ?? 'Orvian';
  }, [activeCategoryId, breadcrumbs, categories, moreRootOpen, view]);

  const canGoBack =
    (!moreRootOpen && view === 'drive' && breadcrumbs.length > 1) ||
    (!moreRootOpen && (view === 'trash' || view === 'storage'));

  const handleGoBack = useCallback(() => {
    if (view === 'trash' || view === 'storage') {
      setMoreRootOpen(true);
      return;
    }
    if (breadcrumbs.length > 1) {
      const parent = breadcrumbs[breadcrumbs.length - 2];
      void openFolder(parent.id, parent.name);
    }
  }, [breadcrumbs, openFolder, view]);

  const selectedItems = useMemo(
    () => visibleItems.filter((it) => selectedIds.has(it.id)),
    [selectedIds, visibleItems],
  );

  const scrollKey = `${view}:${currentDirId}:${activeCategoryIds.join(',')}`;

  return (
    <div className="h-[100dvh] w-full bg-canvas text-ink flex flex-col overflow-hidden">
      <MobileTopBar
        title={topTitle}
        canGoBack={canGoBack}
        onGoBack={handleGoBack}
        searchOpen={searchOpen}
        onToggleSearch={() => setSearchOpen((v) => !v)}
        filtersOpen={filtersOpen}
        onToggleFilters={() => setFiltersOpen((v) => !v)}
        onOpenAddSheet={() => setAddSheetOpen(true)}
        showAdd={!moreRootOpen && view !== 'trash' && view !== 'storage'}
        showControls={!moreRootOpen && view !== 'storage'}
      />

      {searchOpen && !moreRootOpen && (
        <div className="px-3 py-2 bg-surface border-b border-border-subtle shrink-0">
          <SearchBar />
        </div>
      )}

      {filtersOpen && !moreRootOpen && view !== 'storage' && (
        <div className="bg-surface/90 border-b border-border-subtle shrink-0 overflow-x-auto no-scrollbar">
          <SubHeaderBar
            visibleCount={visibleItems.length}
            onEmptyTrash={() =>
              setTrashConfirm({
                mode: 'empty',
                targets: [{ id: 0, name: 'toute la corbeille' }],
              })
            }
          />
        </div>
      )}

      {!moreRootOpen && view === 'categories' && activeCategoryId === null && (
        <Suspense fallback={null}>
          <div className="flex-1 min-h-0 scroll-native p-3">
            <SortableCategoryStack
              categories={categories}
              onOpenCategory={(catId) => void openSpecialView('categories', catId)}
            />
          </div>
        </Suspense>
      )}

      {!(view === 'categories' && activeCategoryId === null && !moreRootOpen) && (
        <main className="flex-1 min-h-0 flex flex-col relative overflow-hidden">
          {moreRootOpen ? (
            <MoreView
              onOpenTrash={() => {
                setMoreRootOpen(false);
                void openSpecialView('trash');
              }}
              onOpenStorage={() => {
                setMoreRootOpen(false);
                openStorageView();
              }}
              onOpenPersonalize={() => setPersonalizeOpen(true)}
              onOpenToken={() => setTokenModalOpen(true)}
            />
          ) : view === 'storage' ? (
            <Suspense fallback={null}>
              <StorageView />
            </Suspense>
          ) : viewMode === 'list' ? (
            <FileList
              items={visibleItems}
              inTrash={view === 'trash'}
              scrollKey={scrollKey}
              error={error}
              onRetry={() => void refreshCurrent()}
              onOpenItem={handleOpenItem}
              onContextMenu={(item) => {
                void orvianIos.haptic('medium');
                setActionItem(item);
              }}
              onDropMove={() => {}}
              onEndReached={() => void loadMore()}
              hasMore={hasMore}
              loadingMore={loadingMore}
            />
          ) : (
            <FileGrid
              items={visibleItems}
              categories={categories}
              inTrash={view === 'trash'}
              scrollKey={scrollKey}
              error={error}
              onRetry={() => void refreshCurrent()}
              onOpenItem={handleOpenItem}
              onContextMenu={(item) => {
                void orvianIos.haptic('medium');
                setActionItem(item);
              }}
              onDropMove={() => {}}
              onEndReached={() => void loadMore()}
              hasMore={hasMore}
              loadingMore={loadingMore}
            />
          )}

          <TransferPill />

          {selectedIds.size > 0 && !moreRootOpen && (
            <BulkActionBar
              visibleItems={visibleItems}
              categories={categories}
              inTrash={view === 'trash'}
              onSelectAll={() =>
                useDriveStore.setState({ selectedIds: new Set(visibleItems.map((i) => i.id)) })
              }
              onClear={clearSelection}
              onMove={() => setPickerState({ mode: 'move', ids: selectedItems.map((i) => i.id) })}
              onCopy={() => setPickerState({ mode: 'copy', ids: selectedItems.map((i) => i.id) })}
              onDuplicate={async () => {
                await api.duplicateItems(selectedItems.map((i) => i.id));
                clearSelection();
                void refreshCurrent();
              }}
              onToggleCategory={async (categoryId, assign) => {
                await api.setItemsCategory(
                  selectedItems.map((i) => i.id),
                  categoryId,
                  assign,
                );
                void refreshCurrent();
              }}
              onToggleFavorite={async (fav) => {
                const ids = selectedItems.map((i) => i.id);
                optimisticFavorite(ids, fav);
                await api.setItemsFavorite(ids, fav);
              }}
              onTrash={() =>
                setTrashConfirm({
                  mode: 'trash',
                  targets: selectedItems.map((i) => ({ id: i.id, name: i.name })),
                })
              }
              onRestore={async () => {
                await api.restoreTrashItems(
                  selectedItems.map((i): [number, number] => [i.id, i.parent_id ?? rootFolder.id]),
                );
                clearSelection();
                void refreshCurrent();
              }}
              onPermanentDelete={() =>
                setTrashConfirm({
                  mode: 'permanent',
                  targets: selectedItems.map((i) => ({ id: i.id, name: i.name })),
                })
              }
            />
          )}

          <AnimatePresence>
            {apiError && (
              <motion.div
                role="alert"
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                className="fixed left-4 right-4 bottom-20 z-[70] px-3 py-2 rounded-full bg-surface/95 backdrop-blur-md border border-rose-500/30 shadow-[var(--shadow-popover)] flex items-center gap-2"
              >
                <IconAlertTriangle size={16} className="text-rose-500 shrink-0" />
                <span className="text-[13px] text-ink truncate flex-1">{apiError.message}</span>
                {apiError.retry && (
                  <button
                    type="button"
                    onClick={() => {
                      useDriveStore.getState().clearApiError();
                      apiError.retry?.();
                    }}
                    className="h-8 px-2.5 rounded-full bg-tray text-[12px] font-medium text-ink flex items-center gap-1"
                  >
                    <IconRefresh size={13} />
                    <span>Réessayer</span>
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Fermer"
                  onClick={() => useDriveStore.getState().clearApiError()}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-ink-muted"
                >
                  <IconX size={15} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      )}

      <MobileTabBar
        activeTab={activeTab}
        trashCount={trashCount}
        onSelectTab={handleSelectTab}
      />

      <BottomSheet
        open={addSheetOpen}
        onClose={() => setAddSheetOpen(false)}
        title="Ajouter à kDrive"
      >
        <div className="flex flex-col gap-2 pb-2">
          <button
            type="button"
            onClick={() => void handleImportPhotos()}
            className="w-full min-h-[52px] px-4 rounded-[14px] bg-tray/70 active:bg-surface-active flex items-center gap-3 text-[15px] font-medium text-ink"
          >
            <IconPhoto size={21} stroke={1.8} className="text-[var(--accent-blue)]" />
            <span>Importer depuis Photos</span>
          </button>
          <button
            type="button"
            onClick={() => void handleImportFiles()}
            className="w-full min-h-[52px] px-4 rounded-[14px] bg-tray/70 active:bg-surface-active flex items-center gap-3 text-[15px] font-medium text-ink"
          >
            <IconFileUpload size={21} stroke={1.8} className="text-[var(--accent-emerald)]" />
            <span>Importer depuis Fichiers</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAddSheetOpen(false);
              setNewFolderOpen(true);
            }}
            className="w-full min-h-[52px] px-4 rounded-[14px] bg-tray/70 active:bg-surface-active flex items-center gap-3 text-[15px] font-medium text-ink"
          >
            <IconFolderPlus size={21} stroke={1.8} className="text-[var(--accent-orange)]" />
            <span>Nouveau dossier</span>
          </button>
        </div>
      </BottomSheet>

      <ItemActionSheet
        item={actionItem}
        inTrash={view === 'trash'}
        categories={categories}
        onClose={() => setActionItem(null)}
        onToggleFavorite={(it) => void toggleFavorite(it)}
        onToggleCategory={async (it, catId, assign) => {
          await api.setItemCategory(it.id, catId, assign);
          void refreshCurrent();
        }}
        onRename={(it) => setRenameTarget(it)}
        onMove={(it) => setPickerState({ mode: 'move', ids: [it.id] })}
        onCopy={(it) => setPickerState({ mode: 'copy', ids: [it.id] })}
        onDuplicate={async (it) => {
          await api.duplicateItem(it.id);
          void refreshCurrent();
        }}
        onColor={(it) => setColorTarget(it)}
        onShareDownload={(it) => void handleShareDownload([it])}
        onSelectMultiple={(it) => toggleSelect(it.id)}
        onTrash={(it) => setTrashConfirm({ mode: 'trash', targets: [{ id: it.id, name: it.name }] })}
        onRestore={async (it) => {
          await api.restoreTrashItems([[it.id, it.parent_id ?? rootFolder.id]]);
          void refreshCurrent();
        }}
        onDeletePermanent={(it) =>
          setTrashConfirm({ mode: 'permanent', targets: [{ id: it.id, name: it.name }] })
        }
      />

      <QuickLookModal
        items={visibleItems}
        onDownload={(it) => void handleShareDownload([it])}
      />

      <PersonalizeDrawer />

      {(!authenticated || tokenModalOpen) && <TokenOnboardingModal />}

      <PromptModal
        open={newFolderOpen}
        mode="new-folder"
        title="Nouveau dossier"
        placeholder="Nom du dossier"
        submitLabel="Créer"
        onCancel={() => setNewFolderOpen(false)}
        onSubmit={async (name, color) => {
          setNewFolderOpen(false);
          await api.createFolder(currentDirId, name, color);
          void refreshCurrent();
        }}
      />

      <PromptModal
        open={renameTarget !== null}
        mode="rename"
        title="Renommer"
        placeholder="Nouveau nom"
        initialValue={renameTarget?.name ?? ''}
        submitLabel="Renommer"
        onCancel={() => setRenameTarget(null)}
        onSubmit={async (name) => {
          if (!renameTarget) return;
          const target = renameTarget;
          setRenameTarget(null);
          await api.renameItem(target.id, name);
          void refreshCurrent();
        }}
      />

      <FolderColorModal
        open={colorTarget !== null}
        folderName={colorTarget?.name ?? ''}
        initialColor={colorTarget?.color ?? '#FF007A'}
        onCancel={() => setColorTarget(null)}
        onConfirm={async (hex) => {
          if (!colorTarget) return;
          const target = colorTarget;
          setColorTarget(null);
          await api.setFolderColor(target.id, hex);
          void refreshCurrent();
        }}
      />

      <FolderPickerModal
        open={pickerState !== null}
        mode={pickerState?.mode ?? 'move'}
        itemCount={pickerState?.ids.length ?? 0}
        excludedIds={pickerState?.ids ?? []}
        rootFolder={rootFolder}
        onCancel={() => setPickerState(null)}
        onConfirm={async (destId) => {
          if (!pickerState) return;
          const st = pickerState;
          setPickerState(null);
          if (st.mode === 'move') await api.moveItems(st.ids, destId);
          else await api.copyItems(st.ids, destId);
          clearSelection();
          void refreshCurrent();
        }}
      />

      <ConfirmTrashModal
        items={trashConfirm?.targets ?? []}
        permanent={trashConfirm?.mode === 'permanent' || trashConfirm?.mode === 'empty'}
        onCancel={() => setTrashConfirm(null)}
        onConfirm={async () => {
          if (!trashConfirm) return;
          const st = trashConfirm;
          setTrashConfirm(null);
          if (st.mode === 'empty') await api.emptyTrash();
          else if (st.mode === 'permanent')
            await api.permanentlyDeleteTrashItems(st.targets.map((t) => t.id));
          else await api.trashItems(st.targets.map((t) => t.id));
          clearSelection();
          void refreshCurrent();
        }}
      />
    </div>
  );
}
