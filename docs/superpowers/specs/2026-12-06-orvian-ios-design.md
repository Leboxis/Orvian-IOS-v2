# Orvian iOS — Design Specification

**Date :** 2026-12-06  
**Source de référence :** `C:\Users\KEDI-ADMIN\Documents\Project\Orvian APP` (`Leboxis/Orvian-PC`)  
**Workspace cible :** `C:\Users\KEDI-ADMIN\Documents\Project\Orvian-IOS v2`  
**Repo GitHub cible :** `https://github.com/Leboxis/Orvian-iOS` *(public — choix proposé pour la compatibilité SideStore/LiveContainer)*

---

## 1. Intention & Pourquoi

Porter **Orvian** (client personnel Infomaniak kDrive) sur **iPhone** en **Rust + React**, en conservant le design *Precision Product UI* et les animations de la version Windows, tout en offrant une ergonomie 100 % tactile, une fluidité **120Hz ProMotion**, un **lecteur vidéo natif iOS** et une distribution continue ultra-simple via **GitHub Actions → `.ipa` → source JSON SideStore / LiveContainer** à chaque push sur `main`.

---

## 2. Objectifs, Non-objectifs & Anti-objectifs

### Objectifs (Goals)
1. **Parité fonctionnelle avec Orvian PC** (hors Upscaler IA) : navigation dossiers, Favoris, Récents, Catégories (et multi-catégories / piles triables), Corbeille (restauration, suppression définitive, vidage), Recherche avancée avec filtres (type, orientation vidéo, tri serveur, shuffle), Espace/Statistiques du Drive, création de dossiers, couleur de dossier, renommage, déplacement, copie, duplication, sélection multiple, upload (Fichiers/Photos), téléchargement + partage iOS, QuickLook (images, vidéos, audio, texte/code éditable, PDF), préférences et thème clair/sombre.
2. **Fluidité 120Hz ProMotion** : activation matérielle 120Hz dans `Info.plist`, scroll natif iOS (sans `lenis`), listes/grilles virtualisées (`@tanstack/react-virtual`), animations `motion` compositées GPU (`transform`/`opacity`).
3. **Lecteur vidéo natif iOS & haptique** : lecture via `AVPlayerViewController` natif (décodage matériel H.264/HEVC, AirPlay, PiP, gestes iOS) et retours haptiques natifs (`UIImpactFeedbackGenerator`) via un micro-plugin Swift Tauri.
4. **Ergonomie tactile iPhone** : barre d'onglets basse, bottom sheets glissables, appui long à la place du clic droit, safe areas (Dynamic Island / encoche / barre Home), gestes natifs dans la visionneuse d'images.
5. **Livraison continue SideStore / LiveContainer** : à chaque push sur `main`, GitHub Actions compile un `.ipa` installable sans compte Apple Developer payant, publie une GitHub Release et met à jour `source.json` à la racine du repo.

### Non-objectifs (Non-Goals)
- **Upscaler IA** (`ort` / DirectML / modèles ONNX) : explicitement exclu sur iOS.
- **Distribution App Store / TestFlight** : pas de signature Apple Developer payante requise ; l'`.ipa` est non signé / ad-hoc pour SideStore et LiveContainer.
- **Transcodage FFmpeg embarqué** : iOS interdit l'exécution de binaires sidecar externes.
- **Auto-updater desktop (`tauri-plugin-updater`)** et contrôles de fenêtre Windows.
- **Layout multi-colonnes iPad/macOS** : priorité absolue à l'écran iPhone (même si le responsive reste propre).

### Anti-objectifs (Anti-Goals)
- Scroll bridé à 60Hz ou `lenis` qui casse l'inertie tactile native iOS.
- Actions accessibles uniquement au survol souris (`hover`) ou au clic droit, inutilisables au doigt.
- Stockage du token dépendant d'un Keychain qui échoue dans **LiveContainer**.
- Pipeline CI cassée par des boucles infinies sur le commit de `source.json` ou générant un JSON invalide pour SideStore.

---

## 3. Contraintes techniques

- **iOS Sandbox & réseau local** : `MediaProxy` (`axum` sur `127.0.0.1:<port>`) est conservé pour relayer les flux kDrive (avec en-têtes `Range` pour le seek vidéo) sans exposer le token Bearer à l'extérieur. `Info.plist` doit définir `NSAppTransportSecurity` avec `NSAllowsLocalNetworking = true`.
- **ProMotion 120Hz** : `Info.plist` doit définir `CADisableMinimumFrameDurationOnPhone = true` pour débloquer le 120Hz dans `WKWebView`.
- **Audio/Vidéo natif** : `AVAudioSession` en catégorie `.playback` pour lire le son même si le bouton silencieux de l'iPhone est actif.
- **LiveContainer & token** : application personnelle. Le token kDrive est stocké dans `orvian.redb` (ou fichier `0600` dans `app_local_data_dir`) au lieu de `keyring`, évitant les problèmes d'entitlements Keychain sous LiveContainer.
- **Cross-compilation / macOS CI** : `reqwest` utilise `rustls-tls` (au lieu de `native-tls`) pour éviter toute dépendance OpenSSL sur `aarch64-apple-ios`.
- **Visibilité GitHub** : le repo `Leboxis/Orvian-iOS` doit être **public** afin que SideStore et LiveContainer puissent lire `https://raw.githubusercontent.com/Leboxis/Orvian-iOS/main/source.json` et télécharger l'`.ipa` des Releases sans authentification.

---

## 4. Approches étudiées

| Approche | Résumé | Compromis | Décision |
|---|---|---|---|
| **Approche 1 — Tauri v2 iOS pur** | `orvian-core` + React/Tailwind/Motion + `<video controls>` dans `WKWebView` | Zéro Swift à maintenir, mais pas de contrôle direct `AVPlayerViewController` ni d'haptique natif | Non retenue |
| **Approche 2 — Tauri v2 iOS + micro-plugin Swift (`AVPlayer` + Haptique + Share Sheet)** | Même base Rust + React, enrichie d'un petit plugin Tauri Swift iOS pour `AVPlayerViewController`, `UIImpactFeedbackGenerator` et `UIActivityViewController` | Un peu de Swift/Xcode à maintenir dans le plugin et la CI, mais ressenti natif iOS sur la vidéo, le toucher et le partage | **Retenue par l'utilisateur** |
| **Approche 3 — React Native + Rust (UniFFI)** | Réécriture complète de l'UI en composants RN natifs | Perte de la parité design/animations avec Orvian PC, coût de réécriture massif | Écartée |

---

## 5. Architecture retenue (Approche 2)

### 5.1 Backend Rust (`src-tauri/` + `src-tauri/orvian-core/`)
- **Base** : reprise d'`orvian-core` depuis `Orvian APP`.
- **Nettoyage iOS** :
  - Suppression complète du module `upscale` et de la dépendance `ort`.
  - Suppression des chemins `ffmpeg` / `Command` dans `proxy/mod.rs` (conservation du streaming direct HTTP avec support `Range` + CORS compatible `tauri://localhost` / `http://tauri.localhost`).
  - Remplacement de `keyring` (`windows-native`) par un stockage local sandboxé (`app_local_data_dir/token` ou table dédiée dans `orvian.redb`), en gardant la même interface IPC (`auth_status`, `auth_save_token`, `auth_clear_token`).
  - Passage de `reqwest` sur `rustls-tls`.
  - Suppression de `tauri-plugin-updater`, `tauri-plugin-process` et `externalBin`.
- **Conservation** : `kdrive-thumb://` (protocole asynchrone de miniatures + cache disque LRU), `CacheDb` (`redb`), `TransferManager` (uploads/downloads avec progression via `Channel`/events), toutes les commandes kDrive existantes.
- **Capabilities** : `capabilities/default.json` + `capabilities/mobile.json` adaptées à iOS (sans `core:window:allow-*` desktop).

### 5.2 Micro-plugin Swift iOS (`src-tauri/plugins/tauri-plugin-orvian-ios/`)
Un plugin Tauri v2 mobile léger exposant 4 commandes vers React :
1. **`play_native_video(url: string, title?: string)`** : configure `AVAudioSession(.playback)`, instancie `AVPlayer(url:)` pointant sur le `MediaProxy` local (`http://127.0.0.1:<port>/...`) et présente un `AVPlayerViewController` natif plein écran (PiP, AirPlay, décodage matériel, contrôles iOS).
2. **`haptic(style: 'light' | 'medium' | 'heavy' | 'selection' | 'success' | 'warning' | 'error')`** : déclenche `UIImpactFeedbackGenerator` / `UISelectionFeedbackGenerator` / `UINotificationFeedbackGenerator`.
3. **`pick_photos(multiple?: boolean)`** *(choix proposé)* : ouvre le sélecteur natif iOS `PHPickerViewController` (aucune permission Photos globale requise sur iOS 14+), exporte les photos/vidéos choisies vers un dossier temporaire et renvoie leurs chemins locaux à `upload_local_paths` (avec nettoyage automatique des fichiers temporaires après upload). L'import depuis l'app Fichiers passe par `tauri-plugin-dialog`.
4. **`share_files(paths: string[])`** *(choix proposé)* : présente `UIActivityViewController` (Share Sheet iOS) pour un ou plusieurs fichiers téléchargés (enregistrement dans Fichiers / Photos ou ouverture dans VLC / Infuse). Les téléchargements passent par un dossier temporaire vidé après partage/au démarrage (le réglage desktop `download_dir` est masqué sur iOS).

*(En environnement de dev/test desktop ou web, le plugin fournit un fallback propre no-op / `<video>` pour garder les tests Vitest fonctionnels.)*

### 5.3 Frontend React — Design & UX tactile iPhone (120Hz)
- **Design System conservé à l'identique** :
  - Tokens CSS [tokens.css](file:///C:/Users/KEDI-ADMIN/Documents/Project/Orvian%20APP/src/styles/tokens.css) (`#F4F3EF` clair / `#18181A` charcoal sombre, bordures 1px hairline, rayons concentriques, badges pastel, polices `SF Pro` / `Inter`).
  - Icônes `@tabler/icons-react` et springs `motion/react`.
- **Hygiène mobile native & 120Hz** :
  - Suppression de `lenis` ; scroll natif iOS + `@tanstack/react-virtual`.
  - Layout `100dvh`, gestion complète de `env(safe-area-inset-top/bottom/left/right)`.
  - `-webkit-tap-highlight-color: transparent`, `touch-action: manipulation`, `user-select: none` sur les contrôles UI, taille minimale `16px` sur les champs `<input>` pour empêcher le zoom automatique iOS, cibles tactiles ≥ 44×44 px.
  - Animations exclusivement sur `transform` et `opacity` (respect de `prefers-reduced-motion`).
- **Structure de navigation iPhone** :
  - **Barre d'onglets basse (Tab Bar)** fixe en verre dépoli (`bg-glass backdrop-blur-xl`), respectant `safe-area-inset-bottom`, 5 entrées :
    1. **Drive** (accueil / dossiers)
    2. **Favoris**
    3. **Catégories**
    4. **Récents**
    5. **Plus** (tiroir/vue regroupant Corbeille avec badge compteur, Espace/Stockage, Personnaliser/Thème, Paramètres & Token)
  - **En-tête compact** sous la Dynamic Island (`safe-area-inset-top`) : bouton retour + titre/fil d'Ariane compact, bouton Recherche (déploie la barre de recherche + filtres), bouton Vue/Tri/Shuffle, bouton `+` (Importer fichiers/photos ou Nouveau dossier).
- **Interactions tactiles** :
  - **Tap** : ouvre un dossier ou lance QuickLook (pour une vidéo → appelle `play_native_video` directement, avec option de voir les métadonnées/actions avant ou via appui long).
  - **Appui long (~400 ms)** : retour haptique `medium` + ouverture d'une **Bottom Sheet d'actions** (remplace le `ContextMenu` clic droit) : Favori, Catégories, Renommer, Déplacer, Copier, Dupliquer, Couleur de dossier, Télécharger / Partager (Share Sheet), Sélectionner, Mettre à la corbeille.
  - **Sélection multiple** : `BulkActionBar` flottante au-dessus de la safe area basse.
  - **Visionneuse d'images (`ImageViewer`)** : plein écran, pinch-to-zoom, double-tap zoom, swipe gauche/droite entre médias, swipe vers le bas pour fermer, barre d'actions (Favori, Catégories, Partager/Télécharger).
  - **Modales & tiroirs** : `PersonalizeDrawer`, `FolderPickerModal`, `FolderColorModal`, `ConfirmTrashModal`, `PromptModal`, `TokenOnboardingModal` adaptés en **Bottom Sheets** tactiles avec poignée de fermeture.

### 5.4 GitHub Repo, GitHub Actions (`.ipa`) & Source SideStore / LiveContainer
- **Dépôt GitHub** : création et push du repo `Leboxis/Orvian-iOS` (**public**, sans aucun token/secret dans le code — *choix proposé* requis pour que SideStore/LiveContainer lisent `source.json` et l'`.ipa` sans authentification), branche principale `main`. La vérification finale inclut le déclenchement et la validation du premier build CI `macos-latest` produisant la Release `.ipa` + `source.json`.
- **Workflow `.github/workflows/ios-release.yml`** :
  - **Déclencheur** : `on: push: branches: [main]` (avec `paths-ignore: ['source.json', 'README.md', 'docs/**']` + `[skip ci]` sur le commit auto de `source.json` pour éviter toute boucle).
  - **Versionnement automatique** *(choix proposé)* : `0.1.${{ github.run_number }}` (injecté dans `tauri.conf.json` / `Info.plist` `CFBundleShortVersionString` & `CFBundleVersion` pendant le build CI) afin que chaque push sur `main` produise une version strictement supérieure reconnue automatiquement comme mise à jour par SideStore et LiveContainer.
  - **Build sur `macos-latest`** :
    1. Checkout + setup Node/pnpm + Rust (`aarch64-apple-ios`).
    2. Build frontend (`pnpm build`) et initialisation/synchronisation projet iOS Tauri (`pnpm tauri ios init` si non généré, application des clés `Info.plist` requises : `CADisableMinimumFrameDurationOnPhone`, `NSAllowsLocalNetworking`, `UIBackgroundModes`).
    3. Compilation Rust + `xcodebuild` pour `generic/platform=iOS` en mode Release **sans signature** (`CODE_SIGN_IDENTITY="" CODE_SIGNING_REQUIRED=NO CODE_SIGNING_ALLOWED=NO`).
    4. Empaquetage `Payload/Orvian.app` → `Orvian-iOS-<version>.ipa`.
    5. Création de la GitHub Release `v<version>` avec l'`.ipa` en asset.
    6. Mise à jour automatique de `source.json` à la racine (format AltStore / SideStore v2 : `name`, `identifier: "com.orvian.kdrive.ios"`, `apps[0].versions` avec la nouvelle version en tête, `downloadURL` vers la Release, `size` en octets, `date` ISO-8601, `minOSVersion: "16.0"`, `localizedDescription` basé sur le message de commit) et push sur `main` avec `[skip ci]`.
- **URL à ajouter dans SideStore / LiveContainer** :  
  `https://raw.githubusercontent.com/Leboxis/Orvian-iOS/main/source.json`

---

## 6. Points laissés au constructeur (Builder)

- Implémentation exacte du pont Rust ↔ Swift du plugin `tauri-plugin-orvian-ios` (génération via `tauri plugin new --ios` ou intégration locale dans `src-tauri/plugins/`).
- Découpage précis des composants React tactiles, gestures (`pointer`/touch) et animations de transition entre onglets / bottom sheets.
- Détails du script de mise à jour JSON (Node/Python) dans le workflow GitHub Actions et icône/captures d'écran par défaut référencées dans `source.json`.
- Stratégie de tests (Vitest frontend + `cargo test -p orvian-core --lib` backend).
