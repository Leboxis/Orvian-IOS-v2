use serde::{ser::Serializer, Serialize};
use tauri::{
    plugin::{Builder, TauriPlugin},
    AppHandle, Manager, Runtime,
};

pub use models::*;

#[cfg(desktop)]
mod desktop;
#[cfg(mobile)]
mod mobile;
mod models;

#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error(transparent)]
    Io(#[from] std::io::Error),
    #[cfg(mobile)]
    #[error(transparent)]
    PluginInvoke(#[from] tauri::plugin::mobile::PluginInvokeError),
}

impl Serialize for Error {
    fn serialize<S>(&self, serializer: S) -> std::result::Result<S::Ok, S::Error>
    where
        S: Serializer,
    {
        serializer.serialize_str(self.to_string().as_ref())
    }
}

pub type Result<T> = std::result::Result<T, Error>;

#[cfg(desktop)]
use desktop::OrvianIos;
#[cfg(mobile)]
use mobile::OrvianIos;

pub trait OrvianIosExt<R: Runtime> {
    fn orvian_ios(&self) -> &OrvianIos<R>;
}

impl<R: Runtime, T: Manager<R>> OrvianIosExt<R> for T {
    fn orvian_ios(&self) -> &OrvianIos<R> {
        self.state::<OrvianIos<R>>().inner()
    }
}

#[tauri::command]
async fn play_native_video<R: Runtime>(
    app: AppHandle<R>,
    payload: PlayVideoRequest,
) -> Result<()> {
    app.orvian_ios().play_native_video(payload)
}

#[tauri::command]
async fn haptic<R: Runtime>(app: AppHandle<R>, payload: HapticRequest) -> Result<()> {
    app.orvian_ios().haptic(payload)
}

#[tauri::command]
async fn pick_photos<R: Runtime>(
    app: AppHandle<R>,
    payload: PickPhotosRequest,
) -> Result<PickPhotosResponse> {
    app.orvian_ios().pick_photos(payload)
}

#[tauri::command]
async fn share_files<R: Runtime>(app: AppHandle<R>, payload: ShareFilesRequest) -> Result<()> {
    app.orvian_ios().share_files(payload)
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("orvian-ios")
        .invoke_handler(tauri::generate_handler![
            play_native_video,
            haptic,
            pick_photos,
            share_files
        ])
        .setup(|app, api| {
            #[cfg(mobile)]
            let orvian_ios = mobile::init(app, api)?;
            #[cfg(desktop)]
            let orvian_ios = desktop::init(app, api)?;
            app.manage(orvian_ios);
            Ok(())
        })
        .build()
}
