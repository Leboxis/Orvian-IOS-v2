const COMMANDS: &[&str] = &[
    "play_native_video",
    "haptic",
    "pick_photos",
    "share_files",
];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .ios_path("ios")
        .build();
}
