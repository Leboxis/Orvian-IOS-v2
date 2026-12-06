use crate::models::*;
use serde::de::DeserializeOwned;
use tauri::{plugin::PluginApi, AppHandle, Runtime};

pub fn init<R: Runtime, C: DeserializeOwned>(
    app: &AppHandle<R>,
    _api: PluginApi<R, C>,
) -> crate::Result<OrvianIos<R>> {
    Ok(OrvianIos(app.clone()))
}

pub struct OrvianIos<R: Runtime>(AppHandle<R>);

impl<R: Runtime> OrvianIos<R> {
    pub fn play_native_video(&self, _payload: PlayVideoRequest) -> crate::Result<()> {
        Ok(())
    }

    pub fn haptic(&self, _payload: HapticRequest) -> crate::Result<()> {
        Ok(())
    }

    pub fn pick_photos(&self, _payload: PickPhotosRequest) -> crate::Result<PickPhotosResponse> {
        Ok(PickPhotosResponse { paths: Vec::new() })
    }

    pub fn share_files(&self, _payload: ShareFilesRequest) -> crate::Result<()> {
        Ok(())
    }
}
