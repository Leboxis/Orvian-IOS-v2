use crate::error::AppError;
use std::path::PathBuf;
use std::sync::{Mutex, OnceLock};

const TOKEN_FILE: &str = "kdrive.token";

static TOKEN_DIR: OnceLock<Mutex<Option<PathBuf>>> = OnceLock::new();

fn dir_lock() -> &'static Mutex<Option<PathBuf>> {
    TOKEN_DIR.get_or_init(|| Mutex::new(None))
}

pub fn init_token_store(dir: PathBuf) {
    *dir_lock().lock().unwrap_or_else(|e| e.into_inner()) = Some(dir);
}

fn token_path() -> Result<PathBuf, AppError> {
    let dir = dir_lock()
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone()
        .unwrap_or_else(|| std::env::temp_dir().join("Orvian"));
    std::fs::create_dir_all(&dir)?;
    Ok(dir.join(TOKEN_FILE))
}

pub fn get_token() -> Result<Option<String>, AppError> {
    let path = token_path()?;
    match std::fs::read_to_string(&path) {
        Ok(raw) => {
            let trimmed = raw.trim();
            if trimmed.is_empty() {
                Ok(None)
            } else {
                Ok(Some(trimmed.to_string()))
            }
        }
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(AppError::Io(e.to_string())),
    }
}

pub fn set_token(token: &str) -> Result<(), AppError> {
    let trimmed = token.trim();
    if trimmed.is_empty() {
        return Err(AppError::InvalidInput("Token cannot be empty".into()));
    }
    if trimmed.bytes().any(|b| b <= 0x1f || b == 0x7f) {
        return Err(AppError::InvalidInput(
            "Token contains invalid control characters".into(),
        ));
    }
    let path = token_path()?;
    let tmp = path.with_extension("token.tmp");
    std::fs::write(&tmp, trimmed.as_bytes())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(&tmp, std::fs::Permissions::from_mode(0o600));
    }
    std::fs::rename(&tmp, &path)?;
    Ok(())
}

pub fn delete_token() -> Result<(), AppError> {
    let path = token_path()?;
    match std::fs::remove_file(&path) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(AppError::Io(e.to_string())),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::Mutex as StdMutex;

    static TEST_GUARD: StdMutex<()> = StdMutex::new(());

    #[test]
    fn test_token_roundtrip_and_delete() {
        let _g = TEST_GUARD.lock().unwrap_or_else(|e| e.into_inner());
        let tmp = tempfile::tempdir().unwrap();
        init_token_store(tmp.path().to_path_buf());

        assert_eq!(get_token().unwrap(), None);
        set_token("  secret-token-123  ").unwrap();
        assert_eq!(get_token().unwrap(), Some("secret-token-123".to_string()));
        delete_token().unwrap();
        assert_eq!(get_token().unwrap(), None);
    }

    #[test]
    fn test_rejects_empty_and_control_chars_without_clobbering() {
        let _g = TEST_GUARD.lock().unwrap_or_else(|e| e.into_inner());
        let tmp = tempfile::tempdir().unwrap();
        init_token_store(tmp.path().to_path_buf());

        set_token("valid-token").unwrap();
        assert!(matches!(set_token("   "), Err(AppError::InvalidInput(_))));
        assert!(matches!(set_token("bad\ntoken"), Err(AppError::InvalidInput(_))));
        assert_eq!(get_token().unwrap(), Some("valid-token".to_string()));
    }
}
