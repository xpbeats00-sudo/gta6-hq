//! Screenshots for map pins.
//!
//! The pictures come from Open GTA 6 Map (fbritoferreira, <https://github.com/fbritoferreira/gta6>),
//! which publishes one screenshot per place for other maps to use. A picture is fetched the first
//! time its pin is opened and kept in `cache/map-shots/`, so it is asked for once and then works
//! offline. Nothing is fetched until a pin with a picture is opened. Delete `cache/map-shots/` to
//! reset the cache.

use std::{
    collections::HashMap,
    fs,
    path::Path,
    sync::{Mutex, OnceLock},
    time::{Duration, Instant},
};

const UPSTREAM: &str = "https://gta6.fbritoferreira.com/screenshots";
/// Anything larger than this is not a pin's screenshot.
const MAX_BYTES: u64 = 4 * 1024 * 1024;
/// A picture that could not be fetched is not asked for again for this long.
const RETRY_AFTER: Duration = Duration::from_secs(60);

#[derive(Debug, PartialEq, Eq)]
pub enum ShotError {
    /// Not a screenshot's file name, or the provider has no such picture.
    NotFound,
    /// Offline, timed out, rate limited or a provider error.
    Unavailable,
}

/// A screenshot's file name as the data gives it: `stunt-jump-012.webp`. Letters, digits, dashes,
/// underscores and one extension, so a request can never name another folder or another site.
pub fn valid_name(file: &str) -> bool {
    let Some((stem, ext)) = file.rsplit_once('.') else {
        return false;
    };
    matches!(ext, "webp" | "jpg")
        && !stem.is_empty()
        && stem.len() <= 80
        && stem
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

/// The picture's bytes and its content type.
pub fn get(root: &Path, file: &str) -> Result<(Vec<u8>, &'static str), ShotError> {
    if !valid_name(file) {
        return Err(ShotError::NotFound);
    }
    let cached = crate::cache_dir(root).join("map-shots").join(file);
    if let Ok(bytes) = fs::read(&cached) {
        if let Some(kind) = picture_type(&bytes) {
            return Ok((bytes, kind));
        }
    }

    static FAILED: OnceLock<Mutex<HashMap<String, Instant>>> = OnceLock::new();
    let failed = FAILED.get_or_init(|| Mutex::new(HashMap::new()));
    if let Ok(guard) = failed.lock() {
        if guard.get(file).is_some_and(|at| at.elapsed() < RETRY_AFTER) {
            return Err(ShotError::Unavailable);
        }
    }
    match fetch(&format!("{UPSTREAM}/{file}")) {
        Ok((bytes, kind)) => {
            store(&cached, &bytes);
            Ok((bytes, kind))
        }
        Err(error) => {
            if error == ShotError::Unavailable {
                if let Ok(mut guard) = failed.lock() {
                    guard.insert(file.to_string(), Instant::now());
                }
            }
            Err(error)
        }
    }
}

fn fetch(url: &str) -> Result<(Vec<u8>, &'static str), ShotError> {
    static AGENT: OnceLock<ureq::Agent> = OnceLock::new();
    let agent = AGENT.get_or_init(|| {
        ureq::Agent::config_builder()
            .timeout_global(Some(Duration::from_secs(15)))
            .user_agent("gta6-hq-desktop")
            .build()
            .into()
    });
    let mut response = agent.get(url).call().map_err(|error| match error {
        ureq::Error::StatusCode(404) => ShotError::NotFound,
        _ => ShotError::Unavailable,
    })?;
    let bytes = response
        .body_mut()
        .with_config()
        .limit(MAX_BYTES)
        .read_to_vec()
        .map_err(|_| ShotError::Unavailable)?;
    // A captive portal or error page must never be cached as a picture.
    picture_type(&bytes)
        .map(|kind| (bytes, kind))
        .ok_or(ShotError::Unavailable)
}

/// Write to a temporary file and rename, so a crash can never leave half a picture in the cache.
fn store(path: &Path, bytes: &[u8]) {
    let Some(dir) = path.parent() else { return };
    if fs::create_dir_all(dir).is_err() {
        return;
    }
    let temporary = path.with_extension(format!("tmp{}", std::process::id()));
    if fs::write(&temporary, bytes).is_ok() && fs::rename(&temporary, path).is_err() {
        let _ = fs::remove_file(&temporary);
    }
}

fn picture_type(bytes: &[u8]) -> Option<&'static str> {
    if bytes.len() > 12 && &bytes[..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        Some("image/webp")
    } else if bytes.len() > 3 && bytes[..3] == [0xFF, 0xD8, 0xFF] {
        Some("image/jpeg")
    } else {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_plain_picture_names_are_accepted() {
        assert!(valid_name("stunt-jump-012.webp"));
        assert!(valid_name("clothing-001.jpg"));
        assert!(!valid_name("../settings.json"));
        assert!(!valid_name("a/b.webp"));
        assert!(!valid_name("a.b.webp"));
        assert!(!valid_name("shot.png"));
        assert!(!valid_name(".webp"));
        assert_eq!(get(Path::new("does-not-exist"), "..\\x.webp"), Err(ShotError::NotFound));
    }

    #[test]
    fn only_picture_data_counts_as_a_picture() {
        assert_eq!(picture_type(b"RIFF\x10\x00\x00\x00WEBPVP8 ..."), Some("image/webp"));
        assert_eq!(picture_type(&[0xFF, 0xD8, 0xFF, 0xE0, 0, 0]), Some("image/jpeg"));
        assert_eq!(picture_type(b"<html>Sign in to the wifi</html>"), None);
    }

    #[test]
    fn a_cached_picture_is_served_without_the_network() {
        let root = std::env::temp_dir().join(format!("gta6hq-shots-{}", std::process::id()));
        let dir = root.join("cache").join("map-shots");
        fs::create_dir_all(&dir).unwrap();
        let shot = b"RIFF\x10\x00\x00\x00WEBPVP8 test".to_vec();
        store(&dir.join("bar-001.webp"), &shot);
        let served = get(&root, "bar-001.webp");
        fs::remove_dir_all(&root).unwrap();
        assert_eq!(served, Ok((shot, "image/webp")));
    }
}
