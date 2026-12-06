use std::path::Path;

fn dir_size_and_remove(path: &Path) -> std::io::Result<u64> {
    let mut freed = 0u64;
    if path.is_dir() {
        for entry in std::fs::read_dir(path)? {
            let entry = entry?;
            let p = entry.path();
            if p.is_dir() {
                freed = freed.saturating_add(dir_size_and_remove(&p)?);
                let _ = std::fs::remove_dir(&p);
            } else {
                freed = freed.saturating_add(entry.metadata().map(|m| m.len()).unwrap_or(0));
                let _ = std::fs::remove_file(&p);
            }
        }
    }
    Ok(freed)
}

pub fn purge_temp_dir(dir: &Path) -> std::io::Result<u64> {
    if !dir.exists() {
        std::fs::create_dir_all(dir)?;
        return Ok(0);
    }
    let freed = dir_size_and_remove(dir)?;
    std::fs::create_dir_all(dir)?;
    Ok(freed)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_cleanup_temp_dir_removes_stale_files_and_keeps_dir() {
        let tmp = tempfile::tempdir().unwrap();
        let target = tmp.path().join("orvian-ios-tmp");
        std::fs::create_dir_all(target.join("nested")).unwrap();
        std::fs::write(target.join("a.bin"), vec![1u8; 1024]).unwrap();
        std::fs::write(target.join("nested/b.bin"), vec![2u8; 512]).unwrap();

        let freed = purge_temp_dir(&target).unwrap();
        assert_eq!(freed, 1536);
        assert!(target.exists());
        assert_eq!(std::fs::read_dir(&target).unwrap().count(), 0);
    }
}
