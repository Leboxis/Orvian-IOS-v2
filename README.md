# Orvian iOS

Client personnel Infomaniak **kDrive** pour iPhone, codé en **Rust + React (Tauri v2 iOS)** avec :
- **Design Precision Product UI** (thème clair `#F4F3EF` / sombre `#18181A`, animations `motion/react`, icônes Tabler).
- **Fluidité 120Hz ProMotion** (`CADisableMinimumFrameDurationOnPhone`, scroll natif iOS + virtualisation `@tanstack/react-virtual`).
- **Micro-plugin Swift natif (`tauri-plugin-orvian-ios`)** : lecteur vidéo natif `AVPlayerViewController`, retours haptiques `UIImpactFeedbackGenerator`, import Photos `PHPickerViewController` et feuille de partage `UIActivityViewController`.

## Source SideStore / LiveContainer

Ajoute cette URL dans **SideStore** (ou **LiveContainer**) pour recevoir automatiquement chaque nouvelle version compilée à chaque push sur `main` :

```
https://raw.githubusercontent.com/Leboxis/Orvian-IOS-v2/main/source.json
```

## Développement local

```bash
pnpm install
pnpm test
pnpm build
cargo test --manifest-path src-tauri/Cargo.toml --workspace
```
