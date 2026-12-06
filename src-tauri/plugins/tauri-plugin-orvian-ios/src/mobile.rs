use crate::models::*;
use serde::de::DeserializeOwned;
use tauri::{
    plugin::{PluginApi, PluginHandle},
    AppHandle, Runtime,
};

#[cfg(target_os = "ios")]
tauri::ios_plugin_binding!(init_plugin_orvian_ios);

pub fn init<R: Runtime, C: DeserializeOwned>(
    _app: &AppHandle<R>,
    api: PluginApi<R, C>,
) -> crate::Result<OrvianIos<R>> {
    #[cfg(target_os = "ios")]
    let handle = api.register_ios_plugin(init_plugin_orvian_ios)?;
    #[cfg(not(target_os = "ios"))]
    let handle = api.register_android_plugin("com.orvian.kdrive.ios", "OrvianIosPlugin")?;
    Ok(OrvianIos(handle))
}

pub struct OrvianIos<R: Runtime>(PluginHandle<R>);

impl<R: Runtime> OrvianIos<R> {
    pub fn play_native_video(&self, payload: PlayVideoRequest) -> crate::Result<()> {
        self.0
            .run_mobile_plugin("playNativeVideo", payload)
            .map_err(Into::into)
    }

    pub fn haptic(&self, payload: HapticRequest) -> crate::Result<()> {
        self.0
            .run_mobile_plugin("haptic", payload)
            .map_err(Into::into)
    }

    pub fn pick_photos(&self, payload: PickPhotosRequest) -> crate::Result<PickPhotosResponse> {
        self.0
            .run_mobile_plugin("pickPhotos", payload)
            .map_err(Into::into)
    }

    pub fn share_files(&self, payload: ShareFilesRequest) -> crate::Result<()> {
        self.0
            .run_mobile_plugin("shareFiles", payload)
            .map_err(Into::into)
    }
}
