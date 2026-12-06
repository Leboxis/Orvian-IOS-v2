# Orvian iOS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and ship Orvian for iOS (Tauri v2 + Rust `orvian-core` + React 19 + Swift native plugin) with 120Hz ProMotion touch UX, native `AVPlayerViewController` playback, and automated GitHub Actions `.ipa` + SideStore/LiveContainer `source.json` publishing on every push to `main`.

**Architecture:** Fork `orvian-core` from `Orvian APP` with desktop-only dependencies removed (`ort`/DirectML upscaler, `ffmpeg` sidecar, Windows `keyring`, `native-tls` → `rustls-tls`) and add a lightweight Tauri v2 Swift iOS plugin (`tauri-plugin-orvian-ios`) exposing `AVPlayerViewController`, `UIImpactFeedbackGenerator`, `PHPickerViewController`, and `UIActivityViewController`. Reuse Orvian's Precision Product UI tokens (`tokens.css`), Tabler Icons, and `motion/react` springs inside a dedicated iPhone touch shell (bottom tab bar, swipeable bottom sheets, long-press action sheets, native 120Hz momentum scroll + virtualization). Automate unsigned `.ipa` builds on `macos-latest` and SideStore `source.json` updates in public repo `Leboxis/Orvian-iOS`.

**Tech Stack:** Rust, Tauri v2 (iOS), Swift (`AVKit`, `PhotosUI`, `UIKit`), React 19, TypeScript, Tailwind CSS v4, Motion (`motion/react`), Zustand 5, `@tanstack/react-virtual`, `@tabler/icons-react`, `redb`, `axum`, `reqwest` (`rustls-tls`), Vitest, GitHub Actions (`macos-latest`).

**Spec:** [docs/superpowers/specs/2026-12-06-orvian-ios-design.md](file:///C:/Users/KEDI-ADMIN/Documents/Project/Orvian-IOS%20v2/docs/superpowers/specs/2026-12-06-orvian-ios-design.md)

## Global Constraints

- Source desktop reference: `C:\Users\KEDI-ADMIN\Documents\Project\Orvian APP` (read-only reference; never modify it).
- Target workspace: `C:\Users\KEDI-ADMIN\Documents\Project\Orvian-IOS v2`, GitHub public repo `Leboxis/Orvian-iOS`, bundle identifier `com.orvian.kdrive.ios`, `minOSVersion: "16.0"`.
- No AI upscaler (`ort`/DirectML), no `ffmpeg` external binary, no `tauri-plugin-updater`, no `tauri-plugin-process`, no `lenis`.
- `Info.plist` MUST include `CADisableMinimumFrameDurationOnPhone = true`, `NSAllowsLocalNetworking = true`, and `UIBackgroundModes = ["audio"]`.
- Token is stored in sandboxed `app_local_data_dir` (never committed to git, never dependent on iOS Keychain entitlements for LiveContainer compatibility).
- Every push to `main` (ignoring `source.json`, `README.md`, `docs/**`) builds `0.1.<run_number>`, publishes GitHub Release `v0.1.<run_number>` with unsigned `.ipa`, and updates `source.json` with `[skip ci]`.
- Exact design tokens from `Orvian APP/src/styles/tokens.css` (`#F4F3EF` light / `#18181A` dark) and Tabler Icons are preserved; all interactive controls ≥ 44×44 px, input font-size ≥ 16px, animations GPU-only (`transform`, `opacity`).

## Review Focus

1. **Invalid/empty token in sandboxed `auth.rs`**: whitespace-only or control-char tokens must be rejected without corrupting or overwriting an existing valid token file (covered in Task 1).
2. **`AVPlayer` HTTP `Range: bytes=0-1` probe on `MediaProxy`**: `MediaProxy` must forward `Range` headers and preserve `206 Partial Content` + `Content-Range` without `ffmpeg` code paths (covered in Task 1).
3. **Long-press vs 120Hz scroll conflict**: dragging > 10px during a touch hold must cancel the long-press timer so fast scrolling never opens `ItemActionSheet` (covered in Task 4).
4. **Malformed commit messages or duplicate versions in `source.json`**: `update-source-json.mjs` must escape arbitrary strings, deduplicate matching versions, and always keep the newest release at `apps[0].versions[0]` (covered in Task 6).
5. **Orphaned temp media files on iOS**: temp files exported by `pick_photos` or downloaded for `share_files` must be purged on app startup (`cleanup_temp_dir`) so repeated uploads/downloads do not bloat iPhone storage (covered in Task 2).

---

### Task 1: Workspace Scaffold, `orvian-core` iOS Port & Rust Unit Tests

**Files:**
- Create: `.gitignore`, `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `README.md`
- Create: `src-tauri/orvian-core/Cargo.toml`
- Create: `src-tauri/orvian-core/src/lib.rs`, `error.rs`, `auth.rs`, `api/*`, `cache/*`, `proxy/mod.rs`, `thumbs/mod.rs`, `transfers/mod.rs`

**Interfaces:**
- Consumes: `Orvian APP/src-tauri/orvian-core/src/*` (as reference to port)
- Produces:
  - `orvian_core::auth::{init_token_store(dir: PathBuf), get_token() -> Result<Option<String>, AppError>, set_token(token: &str) -> Result<(), AppError>, delete_token() -> Result<(), AppError>}`
  - `orvian_core::proxy::MediaProxy::start(client: Arc<KDriveClient>) -> Result<Self, AppError>` (no `upscale_cache_dir`, no `ffmpeg`)
  - `orvian_core::{api::client::KDriveClient, cache::db::CacheDb, thumbs::ThumbCache, transfers::TransferManager, INFOMANIAK_API_BASE, DRIVE_ID}`

- [ ] **Step 1: Initialize git repo & copy/adapt frontend toolchain config**
  - Initialize `git init -b main` in `Orvian-IOS v2`.
  - Create `.gitignore` (ignoring `node_modules`, `dist`, `src-tauri/target`, `src-tauri/gen/apple/build`, `*.ipa`, `.DS_Store`).
  - Create `package.json` based on `Orvian APP/package.json` without `lenis`, `@tauri-apps/plugin-process`, `@tauri-apps/plugin-updater`; keep React 19, Tailwind v4, `motion`, `zustand`, `@tanstack/react-virtual`, `@tabler/icons-react`, `@base-ui/react`, `@tauri-apps/api`, `@tauri-apps/plugin-dialog`, `@tauri-apps/plugin-opener`, Vitest.
  - Create `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, and `index.html` (with `<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, viewport-fit=cover">` and `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`).

- [ ] **Step 2: Port `orvian-core` without `ort`, `ffmpeg`, or `keyring`**
  - Copy `api/`, `cache/`, `thumbs/`, `transfers/`, `error.rs` from `Orvian APP/src-tauri/orvian-core/src/`.
  - Write `src-tauri/orvian-core/Cargo.toml`: remove `ort` and `keyring`, switch `reqwest` TLS feature from `native-tls` to `rustls-tls`.
  - Update `src-tauri/orvian-core/src/lib.rs`: remove `pub mod upscale;`.
  - Update `src-tauri/orvian-core/src/proxy/mod.rs`: remove `upscale_cache_dir`, `ffmpeg_sem`, transcode endpoints, and `tokio::process::Command`; keep direct kDrive streaming with `Range` header forwarding, `206 Partial Content` pass-through, and CORS for `tauri://localhost` / `http://tauri.localhost` / `https://tauri.localhost`.

- [ ] **Step 3: Write failing tests for sandboxed `auth.rs` and `MediaProxy` Range pass-through**
  - In `src-tauri/orvian-core/src/auth.rs` `#[cfg(test)]`:
    - `test_token_roundtrip_and_delete`: `init_token_store(tempdir)` → `set_token("abc123")` → `get_token() == Ok(Some("abc123"))` → `delete_token()` → `get_token() == Ok(None)`.
    - `test_rejects_empty_and_control_chars_without_clobbering`: after `set_token("valid")`, `set_token("   ")` and `set_token("bad\ntoken")` return `Err(AppError::InvalidInput(_))` and `get_token()` still returns `Ok(Some("valid"))`.
  - In `src-tauri/orvian-core/src/proxy/mod.rs` `#[cfg(test)]`:
    - `test_proxy_forwards_range_206`: mock kDrive server with `wiremock` returning `206 Partial Content` + `Content-Range: bytes 0-1/10` when `Range: bytes=0-1` is sent; verify `MediaProxy` returns `206` and exact 2 bytes.

- [ ] **Step 4: Implement sandboxed `auth.rs` and verify `orvian-core` tests**
  - Implement `auth.rs` storing token in `<dir>/kdrive.token` via atomic write (write temp + rename; `0600` on Unix) backed by `OnceLock<RwLock<Option<PathBuf>>>` (or `Mutex<Option<PathBuf>>` so tests can re-init per tempdir).
  - Run: `cargo test --manifest-path src-tauri/orvian-core/Cargo.toml --lib`
  - Expected: all `orvian-core` unit tests PASS.

- [ ] **Step 5: Commit**
  - Commit scaffold + `orvian-core` iOS port.

---

### Task 2: Native iOS Swift Plugin (`tauri-plugin-orvian-ios`) & Tauri v2 App Wiring

**Files:**
- Create: `src-tauri/plugins/tauri-plugin-orvian-ios/Cargo.toml`, `build.rs`, `src/lib.rs`, `src/models.rs`, `src/desktop.rs`, `src/mobile.rs`, `permissions/default.toml`
- Create: `src-tauri/plugins/tauri-plugin-orvian-ios/ios/Package.swift`, `ios/Sources/OrvianIosPlugin.swift`
- Create: `src-tauri/Cargo.toml`, `src-tauri/build.rs`, `src-tauri/tauri.conf.json`, `src-tauri/capabilities/default.json`, `src-tauri/capabilities/mobile.json`
- Create: `src-tauri/src/main.rs`, `src-tauri/src/lib.rs`, `src-tauri/src/state.rs`, `src-tauri/src/commands/mod.rs`
- Create: `src-tauri/icons/` (copied from `Orvian APP` + `1024x1024.png` / iOS icon set source)

**Interfaces:**
- Consumes: `orvian_core` from Task 1
- Produces:
  - Tauri plugin commands (invoked as `plugin:orvian-ios|<cmd>`):
    - `play_native_video({ url: String, title?: String }) -> Result<(), Error>`
    - `haptic({ style: String }) -> Result<(), Error>`
    - `pick_photos({ multiple: bool }) -> Result<PickPhotosResponse { paths: Vec<String> }, Error>`
    - `share_files({ paths: Vec<String> }) -> Result<(), Error>`
  - Tauri app commands in `src-tauri/src/commands/mod.rs`: all kDrive commands from `Orvian APP` minus `upscale_image`, `cancel_upscale`, `save_upscaled_local`, `upload_upscaled_kdrive`, plus `download_to_temp(file_ids: Vec<u64>, transfer_id: String, in_trash?: bool, on_event: Channel<TransferEvent>) -> Result<Vec<String>, AppError>` and `cleanup_temp_dir(state) -> Result<u64, AppError>`.

- [ ] **Step 1: Create `tauri-plugin-orvian-ios` Rust + Swift structure**
  - Rust side: `init<R: Runtime>() -> TauriPlugin<R>` registering `play_native_video`, `haptic`, `pick_photos`, `share_files`; `mobile.rs` delegates via `register_ios_plugin!(init_plugin_orvian_ios)` + `handle.run_mobile_plugin(...)`; `desktop.rs` returns clean no-op / empty `Vec` fallback for Windows dev & tests.
  - Swift side (`ios/Sources/OrvianIosPlugin.swift`):
    - `playNativeVideo`: sets `AVAudioSession.sharedInstance().setCategory(.playback, mode: .moviePlayback)`, creates `AVPlayer(url:)`, presents `AVPlayerViewController` on top view controller on `DispatchQueue.main`, starts playback.
    - `haptic`: switches on `light`/`medium`/`heavy` (`UIImpactFeedbackGenerator`), `selection` (`UISelectionFeedbackGenerator`), `success`/`warning`/`error` (`UINotificationFeedbackGenerator`).
    - `pickPhotos`: configures `PHPickerConfiguration` (`selectionLimit = multiple ? 0 : 1`, filter `.any(of: [.images, .videos])`), copies selected `NSItemProvider` file representations into `FileManager.default.temporaryDirectory.appendingPathComponent("orvian-imports")`, resolves with `{ paths }`.
    - `shareFiles`: converts paths to `URL(fileURLWithPath:)`, presents `UIActivityViewController` on main thread (with iPad popover source fallback).
  - `ios/Package.swift` targeting `.iOS(.v16)` depending on `Tauri` (`../.tauri/tauri-api` or Tauri v2 standard `tauri-plugin` Swift package layout verified against Tauri v2 mobile plugin conventions).

- [ ] **Step 2: Write failing Rust test for temp-directory cleanup**
  - In `src-tauri/src/commands/mod.rs` (or `src-tauri/src/temp_cleanup.rs` `#[cfg(test)]`):
    - `test_cleanup_temp_dir_removes_stale_files_and_keeps_dir`: creates dummy files inside a temp `orvian-ios-tmp` dir, calls `purge_temp_dir(&dir)`, asserts returned byte count > 0, directory still exists, and contains 0 entries.

- [ ] **Step 3: Wire `src-tauri` app crate, capabilities, and `tauri.conf.json`**
  - Configure `src-tauri/Cargo.toml` workspace with `members = [".", "orvian-core", "plugins/tauri-plugin-orvian-ios"]`.
  - Write `src-tauri/src/lib.rs`:
    - `#[cfg_attr(mobile, tauri::mobile_entry_point)] pub fn run()`
    - Register `tauri_plugin_dialog`, `tauri_plugin_opener`, `tauri_plugin_orvian_ios::init()`.
    - Register `kdrive-thumb` URI scheme protocol (allowing `tauri://localhost` and `http://tauri.localhost` CORS).
    - In `.setup()`: call `auth::init_token_store(data_dir.clone())`, purge stale `orvian-ios-tmp` dir, open `CacheDb`, `ThumbCache`, `MediaProxy::start(client.clone())`, `TransferManager`.
  - Port `src-tauri/src/commands/mod.rs`: strip all 4 upscale commands; add `download_to_temp` (downloads selected items into `<app_cache_dir>/orvian-ios-tmp/<transfer_id>/` and returns local paths for `share_files`).
  - Configure `src-tauri/tauri.conf.json` (`identifier: "com.orvian.kdrive.ios"`, `bundle.iOS.minimumSystemVersion: "16.0"`, CSP allowing `http://127.0.0.1:*`, `kdrive-thumb:`, `tauri://localhost`).
  - Write `src-tauri/capabilities/default.json` and `mobile.json` with `core:default`, `dialog:default`, `opener:default`, `orvian-ios:default`.

- [ ] **Step 4: Verify Rust workspace compiles and tests pass**
  - Run: `cargo test --manifest-path src-tauri/Cargo.toml --workspace`
  - Expected: compiles cleanly with zero errors and all tests PASS.

- [ ] **Step 5: Commit**
  - Commit `tauri-plugin-orvian-ios` and `src-tauri` app wiring.

---

### Task 3: Design Tokens, 120Hz Mobile CSS Hygiene, IPC Wrappers & Stores

**Files:**
- Create: `src/styles/tokens.css`, `src/styles/app.css`, `src/main.tsx`
- Create: `src/lib/format.ts`, `src/lib/searchQuery.ts`, `src/lib/preload.ts`, `src/lib/tauri.ts`, `src/lib/iosPlugin.ts`
- Create: `src/stores/driveStore.ts`, `src/stores/prefsStore.ts`
- Test: `src/__tests__/setup.ts`, `src/__tests__/searchQuery.test.ts`, `src/__tests__/iosPlugin.test.ts`

**Interfaces:**
- Consumes: Tauri commands & `plugin:orvian-ios|*` from Task 2
- Produces:
  - `orvianIos`: `{ playNativeVideo(url: string, title?: string): Promise<void>, haptic(style: HapticStyle): Promise<void>, pickPhotos(multiple?: boolean): Promise<string[]>, shareFiles(paths: string[]): Promise<void> }`
  - `api` object in `src/lib/tauri.ts` (all kDrive commands + `downloadToTemp`, zero upscale methods)
  - `useDriveStore`, `usePrefsStore`

- [ ] **Step 1: Install frontend dependencies & port tokens + 120Hz mobile CSS**
  - Run `pnpm install`.
  - Copy `src/styles/tokens.css` verbatim from `Orvian APP` (preserving light `#F4F3EF` and dark `#18181A` palettes, radii, shadows, typography, motion variables).
  - Port `src/styles/app.css` with mobile-native additions:
    - `html, body, #root { height: 100dvh; overscroll-behavior: none; -webkit-tap-highlight-color: transparent; }`
    - Safe-area helper utilities (`--sat: env(safe-area-inset-top)`, `--sab: env(safe-area-inset-bottom)`).
    - `input, textarea, select { font-size: 16px; }` on mobile viewports to prevent iOS Safari zoom.
    - `button, a, [role="button"] { touch-action: manipulation; -webkit-user-select: none; user-select: none; }`.

- [ ] **Step 2: Write failing tests for `iosPlugin.ts` and `searchQuery.ts`**
  - `src/__tests__/iosPlugin.test.ts`: mocks `@tauri-apps/api/core` `invoke`; asserts `orvianIos.playNativeVideo(url, title)` calls `invoke('plugin:orvian-ios|play_native_video', { payload: { url, title } })`, `orvianIos.haptic('medium')` calls `invoke('plugin:orvian-ios|haptic', { payload: { style: 'medium' } })`, `orvianIos.pickPhotos(true)` returns `paths`, and `orvianIos.shareFiles(['/tmp/a.jpg'])` forwards `paths`.
  - Port `src/__tests__/searchQuery.test.ts` from `Orvian APP`.

- [ ] **Step 3: Implement `iosPlugin.ts`, `tauri.ts`, `format.ts`, `searchQuery.ts`, `preload.ts`, and Zustand stores**
  - Implement `src/lib/iosPlugin.ts` with safe fallback when not running inside Tauri mobile.
  - Port `src/lib/tauri.ts` removing upscale types/methods and adding `downloadToTemp`.
  - Port `src/stores/driveStore.ts` and `src/stores/prefsStore.ts` (no `updateStore`, no desktop sidebar state).

- [ ] **Step 4: Run Vitest to verify**
  - Run: `pnpm test`
  - Expected: `searchQuery.test.ts` and `iosPlugin.test.ts` PASS.

- [ ] **Step 5: Commit**
  - Commit tokens, mobile CSS, IPC layer, and stores.

---

### Task 4: iPhone Navigation Shell, 120Hz Virtualized Grid/List & Touch Bottom Sheets

**Files:**
- Create: `src/hooks/useLongPress.ts`
- Create: `src/components/BottomSheet.tsx`, `src/components/MobileTopBar.tsx`, `src/components/MobileTabBar.tsx`, `src/components/ItemActionSheet.tsx`, `src/components/MoreView.tsx`
- Create: `src/components/FileGrid.tsx`, `src/components/FileList.tsx`, `src/components/FileCard.tsx`, `src/components/BulkActionBar.tsx`, `src/components/SubHeaderBar.tsx`, `src/components/SearchBar.tsx`, `src/components/SortableCategoryStack.tsx`, `src/components/StorageView.tsx`, `src/components/TransferPill.tsx`, `src/components/ThemeToggle.tsx`, `src/components/CopyButton.tsx`, `src/components/ColorPicker.tsx`, `src/components/MediaActions.tsx`
- Create: `src/components/FolderPickerModal.tsx`, `src/components/FolderColorModal.tsx`, `src/components/ConfirmTrashModal.tsx`, `src/components/PromptModal.tsx`, `src/components/TokenOnboardingModal.tsx`, `src/components/PersonalizeDrawer.tsx`
- Create: `src/App.tsx`
- Test: `src/__tests__/useLongPress.test.tsx`, `src/__tests__/shell.test.tsx`

**Interfaces:**
- Consumes: `useDriveStore`, `usePrefsStore`, `api`, `orvianIos` from Task 3
- Produces: Complete touch-first iPhone app shell, `useLongPress(onLongPress, { delayMs?: number, moveThresholdPx?: number })`, `BottomSheet({ open, onClose, title?, children })`, `ItemActionSheet`

- [ ] **Step 1: Write failing tests for `useLongPress` (scroll cancellation) and `MobileTabBar` / `App` shell**
  - `src/__tests__/useLongPress.test.tsx`:
    - `triggers_after_400ms_stationary_hold`: `pointerDown` at `(50, 50)` + advance timers 400ms → calls `onLongPress`.
    - `cancels_when_pointer_moves_more_than_10px`: `pointerDown` at `(50, 50)`, `pointerMove` to `(50, 68)` at 150ms, advance timers 400ms → does NOT call `onLongPress`.
  - `src/__tests__/shell.test.tsx`: renders `App` with mocked Tauri APIs, verifies 5 bottom tabs (`Drive`, `Favoris`, `Catégories`, `Récents`, `Plus`), switching tabs updates active view and triggers `orvianIos.haptic('selection')`.

- [ ] **Step 2: Implement `useLongPress.ts` and `BottomSheet.tsx`**
  - `useLongPress`: tracks initial `(clientX, clientY)`, cancels timer on `pointerMove` delta > 10px, `pointerUp`, or `pointerCancel`.
  - `BottomSheet`: `motion.div` with spring transition (`stiffness: 420, damping: 36`), vertical drag-to-dismiss (`drag="y"`, `dragConstraints={{ top: 0 }}`, closes when offset > 90px or velocity > 500), backdrop blur, `pb-[env(safe-area-inset-bottom)]`.

- [ ] **Step 3: Implement iPhone shell (`MobileTopBar`, `MobileTabBar`, `MoreView`, `ItemActionSheet`) and port touch-adapted views & sheets**
  - `MobileTopBar`: respects `pt-[env(safe-area-inset-top)]`, shows Back button when nested in folder/trash, compact breadcrumb/title, Search toggle, Filter/Sort/Shuffle toggle, `+` button opening Import/New Folder sheet (`Importer depuis Photos` → `orvianIos.pickPhotos(true)` → `uploadLocalPaths`, `Importer depuis Fichiers` → `dialog.open`, `Nouveau dossier`).
  - `MobileTabBar`: 5 tabs (`Drive`, `Favoris`, `Catégories`, `Récents`, `Plus` with trash badge), `pb-[env(safe-area-inset-bottom)]`, 44px+ hit targets.
  - `FileGrid` & `FileList` & `FileCard`: native scroll container with `@tanstack/react-virtual` (2-col or 3-col responsive grid on iPhone, comfortable list rows), `useLongPress` + visible `⋯` button on cards to open `ItemActionSheet` with `orvianIos.haptic('medium')`.
  - `MoreView`: Corbeille (with count), Espace/Stockage (`StorageView`), Personnaliser (`PersonalizeDrawer` without desktop-only `download_dir` or shortcuts), Thème (`ThemeToggle`), Compte & Token kDrive.
  - Convert all modals (`FolderPickerModal`, `FolderColorModal`, `ConfirmTrashModal`, `PromptModal`, `TokenOnboardingModal`) to `BottomSheet` wrappers.
  - Wire `App.tsx` (no `lenis`, no `UpdateToast`, no desktop drag-drop window chrome, download action uses `api.downloadToTemp` → `orvianIos.shareFiles`).

- [ ] **Step 4: Run Vitest and production TypeScript/Vite build**
  - Run: `pnpm test` and `pnpm build`
  - Expected: all tests PASS and `tsc && vite build` succeeds with 0 errors.

- [ ] **Step 5: Commit**
  - Commit iPhone navigation shell, touch grid/list, and bottom sheets.

---

### Task 5: Touch QuickLook, Native `AVPlayerViewController` Trigger & Pinch-to-Zoom `ImageViewer`

**Files:**
- Create: `src/components/ImageViewer.tsx`, `src/components/QuickLookModal.tsx`
- Test: `src/__tests__/quicklook.test.tsx`

**Interfaces:**
- Consumes: `api.getQuicklookInfo`, `api.readTextPreview`, `api.saveTextFile`, `orvianIos.playNativeVideo`, `orvianIos.shareFiles`, `orvianIos.haptic`
- Produces: Full-screen touch `QuickLookModal` & pinch/swipe `ImageViewer`

- [ ] **Step 1: Write failing tests for video native player handoff and image viewer actions**
  - `src/__tests__/quicklook.test.tsx`:
    - `video_item_launches_native_avplayer`: opening QuickLook on a `.mp4` item fetches `getQuicklookInfo` and invokes `orvianIos.playNativeVideo(info.media_url, item.name)`.
    - `image_item_renders_touch_viewer_with_favorite_and_share`: opening QuickLook on a `.jpg` renders the image and triggers `onDownload`/Share action cleanly.

- [ ] **Step 2: Implement touch `ImageViewer.tsx` and `QuickLookModal.tsx`**
  - `ImageViewer`: two-finger pinch-to-zoom + pan, double-tap toggle 1x/2.5x zoom, horizontal swipe for prev/next image, vertical swipe down (when zoom === 1) to dismiss, floating top/bottom translucent bars respecting safe areas (Title, Close, Favorite, Categories, Download/Share). No AI upscale button.
  - `QuickLookModal`:
    - For video items: on iOS calls `orvianIos.playNativeVideo(info.media_url, item.name)` immediately and shows a minimal overlay card with "Relire dans le lecteur natif", Favorite, Categories, and "Partager / Ouvrir dans une autre app" (for MKV/unsupported codecs via `downloadToTemp` + `shareFiles`).
    - For audio: `<audio controls>` with `MediaProxy` URL.
    - For text/code: readable viewer + mobile editor with `16px` font and Save button.
    - For PDF / other: preview or direct "Ouvrir / Partager" button.

- [ ] **Step 3: Run tests and production build**
  - Run: `pnpm test` and `pnpm build`
  - Expected: all tests PASS and `pnpm build` succeeds.

- [ ] **Step 4: Commit**
  - Commit touch QuickLook and ImageViewer.

---

### Task 6: SideStore/LiveContainer `source.json`, GitHub Actions `.ipa` Pipeline & Live CI Verification

**Files:**
- Create: `scripts/update-source-json.mjs`, `scripts/patch-ios-plist.mjs`
- Create: `source.json`
- Create: `.github/workflows/ios-release.yml`
- Test: `src/__tests__/sourceJson.test.ts`

**Interfaces:**
- Consumes: Tauri iOS project (`src-tauri/`) + GitHub Release metadata
- Produces:
  - `scripts/update-source-json.mjs`: CLI & exported `updateSourceJson(existing, release)` function
  - `scripts/patch-ios-plist.mjs`: patches generated `Info.plist` with `CADisableMinimumFrameDurationOnPhone`, `NSAllowsLocalNetworking`, `UIBackgroundModes`
  - Live public GitHub repo `https://github.com/Leboxis/Orvian-iOS` with green CI run, `.ipa` Release asset, and live `https://raw.githubusercontent.com/Leboxis/Orvian-iOS/main/source.json`

- [ ] **Step 1: Write failing tests for `update-source-json.mjs`**
  - `src/__tests__/sourceJson.test.ts`:
    - `prepends_new_version_and_preserves_sidestore_schema`: verifies `name`, `identifier`, `apps[0].bundleIdentifier === "com.orvian.kdrive.ios"`, `apps[0].versions[0].version === "0.1.2"`, `downloadURL`, `size`, `minOSVersion === "16.0"`.
    - `deduplicates_version_and_escapes_commit_messages`: passing a version already present replaces it cleanly; quotes/newlines in commit message serialize to valid JSON.

- [ ] **Step 2: Implement `update-source-json.mjs`, `patch-ios-plist.mjs`, initial `source.json`, and `.github/workflows/ios-release.yml`**
  - `scripts/update-source-json.mjs`: updates `source.json` (AltStore/SideStore v2 format), keeps up to 20 recent versions, sets `iconURL` to raw icon in repo, `tintColor: "#0066FF"`.
  - `scripts/patch-ios-plist.mjs`: idempotently injects `CADisableMinimumFrameDurationOnPhone=true`, `NSAppTransportSecurity.NSAllowsLocalNetworking=true`, `UIBackgroundModes=["audio"]`, and `CFBundleShortVersionString`/`CFBundleVersion` into `src-tauri/gen/apple/orvian_iOS/Info.plist` (or detected `Info.plist` path).
  - `.github/workflows/ios-release.yml`:
    - `on: push: branches: [main]`, `paths-ignore: ['source.json', 'README.md', 'docs/**']`, plus `workflow_dispatch`.
    - `permissions: contents: write`.
    - Runs on `macos-latest`:
      1. Setup Node 22, pnpm, Rust (`aarch64-apple-ios`), `pnpm install`, `pnpm build`.
      2. Compute `VERSION="0.1.${GITHUB_RUN_NUMBER}"`, patch version in `tauri.conf.json`.
      3. Run `pnpm tauri ios init --ci` (or skip if generated), run `node scripts/patch-ios-plist.mjs --version "$VERSION"`.
      4. Build Rust iOS staticlib + `xcodebuild` Release for `generic/platform=iOS` with `CODE_SIGN_IDENTITY="" CODE_SIGNING_REQUIRED=NO CODE_SIGNING_ALLOWED=NO`.
      5. Package `Payload/Orvian.app` into `Orvian-iOS-${VERSION}.ipa`.
      6. Create GitHub Release `v${VERSION}` with `gh release create` attaching the `.ipa`.
      7. Run `node scripts/update-source-json.mjs` and commit/push `source.json` with `[skip ci]`.

- [ ] **Step 3: Run all local tests**
  - Run: `pnpm test`, `pnpm build`, `cargo test --manifest-path src-tauri/Cargo.toml --workspace`
  - Expected: 100% PASS.

- [ ] **Step 4: Create public GitHub repo `Leboxis/Orvian-iOS`, push `main`, and verify live CI**
  - Commit all files.
  - Run: `gh repo create Leboxis/Orvian-iOS --public --source=. --remote=origin --push`
  - Watch the GitHub Actions run (`gh run list` / `gh run watch`); if any Xcode/Swift/Tauri iOS CI step fails on `macos-latest`, inspect logs (`gh run view --log-failed`), fix, push, and re-verify until the workflow succeeds, the `.ipa` Release asset is published, and `source.json` is automatically updated on `main`.
