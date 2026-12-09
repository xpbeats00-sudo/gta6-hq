//! Garment models the reader supplies themselves ("native assets") for the Wardrobe.
//!
//! The app ships no game files. A reader who has 3D garments they are entitled to use (their own
//! exports, or anything else they hold the rights to) can put `.glb` files and a `manifest.json`
//! in one folder on their own computer; the Wardrobe then shows those in place of its stand-in
//! garments. Nothing here is sent anywhere, and the folder is outside the app's own files, so an
//! update never touches it and it can never end up in a release.
//!
//! This side only reads: it lists the manifest (`/api/wardrobe-assets`) and serves the folder's
//! `.glb` files (`/wardrobe-assets/<file>`). `scripts/wardrobe_native.py` writes and checks the
//! folder. Only safely named files that start with the GLB magic and are under the size limit are
//! listed or served; the limits are those of the import tool (`limits.json` in the folder may
//! change them, within the ceilings below).

use std::io::Read;
use std::path::{Path, PathBuf};

use serde_json::{json, Value};

/// How many entries a manifest may list, unless `limits.json` says otherwise (`max_assets`).
const MAX_ASSETS: usize = 500;
/// The most `limits.json` may raise that to.
const MAX_ASSETS_CEILING: usize = 5000;
/// The largest model file served, unless `limits.json` says otherwise (`max_file_mb`).
const MAX_FILE_MB: f64 = 64.0;
/// The most `limits.json` may raise that to.
const MAX_FILE_MB_CEILING: f64 = 1024.0;

/// The folder's limits: `(most assets, largest file in bytes)`.
pub fn limits(folder: &Path) -> (usize, u64) {
    let read: Value = std::fs::read_to_string(folder.join("limits.json"))
        .ok()
        .and_then(|t| serde_json::from_str(&t).ok())
        .unwrap_or(Value::Null);
    let assets = read
        .get("max_assets")
        .and_then(Value::as_f64)
        .filter(|v| *v >= 1.0)
        .map_or(MAX_ASSETS, |v| (v as usize).min(MAX_ASSETS_CEILING));
    let mb = read
        .get("max_file_mb")
        .and_then(Value::as_f64)
        .filter(|v| *v > 0.0)
        .map_or(MAX_FILE_MB, |v| v.min(MAX_FILE_MB_CEILING));
    (assets, (mb * 1_048_576.0) as u64)
}

/// Why a model file is not served.
#[derive(Debug, PartialEq, Eq)]
pub enum Refused {
    /// Not a safe name, or not there.
    NotFound,
    /// Over the size limit.
    TooLarge,
    /// Does not start with the GLB magic `glTF`.
    NotGlb,
}

/// Checks a file the folder may list or serve: a regular file, at most `max_bytes`, starting with
/// a GLB header (`glTF`, then version and length: 12 bytes).
fn check_glb(path: &Path, max_bytes: u64) -> Result<(), Refused> {
    let meta = std::fs::metadata(path).map_err(|_| Refused::NotFound)?;
    if !meta.is_file() {
        return Err(Refused::NotFound);
    }
    if meta.len() > max_bytes {
        return Err(Refused::TooLarge);
    }
    let mut head = [0u8; 12];
    let mut file = std::fs::File::open(path).map_err(|_| Refused::NotFound)?;
    if file.read_exact(&mut head).is_err() || &head[..4] != b"glTF" {
        return Err(Refused::NotGlb);
    }
    Ok(())
}

/// The bytes of one model file in the folder, for `/wardrobe-assets/<file>`.
pub fn read_model(folder: &Path, name: &str) -> Result<Vec<u8>, Refused> {
    if !safe_file(name) {
        return Err(Refused::NotFound);
    }
    let path = folder.join(name);
    let max_bytes = limits(folder).1;
    check_glb(&path, max_bytes)?;
    let bytes = std::fs::read(&path).map_err(|_| Refused::NotFound)?;
    // The file may have changed between the check and the read: check what is actually sent.
    if bytes.len() as u64 > max_bytes {
        return Err(Refused::TooLarge);
    }
    if !bytes.starts_with(b"glTF") {
        return Err(Refused::NotGlb);
    }
    Ok(bytes)
}

/// Where the folder is: `GTA6_HQ_WARDROBE_ASSETS` if set, else `wardrobe-assets` beside the
/// settings file.
pub fn folder(root: &Path) -> PathBuf {
    if let Some(explicit) = std::env::var_os("GTA6_HQ_WARDROBE_ASSETS").filter(|v| !v.is_empty()) {
        return PathBuf::from(explicit);
    }
    crate::settings::file(root).with_file_name("wardrobe-assets")
}

/// A file name the folder may serve: letters, digits, dot, dash and underscore, ending in `.glb`.
fn safe_file(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 120
        && name.to_ascii_lowercase().ends_with(".glb")
        && !name.starts_with('.')
        && name
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-' | b'_'))
}

/// The manifest as the page reads it: `{ "assets": [...] }` holding only entries that name a
/// catalogue item and a GLB file that is present in the folder and within the size limit, and at
/// most the folder's limit of entries. A missing or unreadable manifest is an empty list, never an
/// error: the Wardrobe then uses its own garments.
pub fn manifest(folder: &Path) -> Value {
    let Ok(text) = std::fs::read_to_string(folder.join("manifest.json")) else {
        return json!({ "assets": [] });
    };
    let Ok(parsed) = serde_json::from_str::<Value>(&text) else {
        return json!({ "assets": [], "problem": "manifest.json is not valid JSON" });
    };
    let listed = parsed
        .get("assets")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let (max_assets, max_bytes) = limits(folder);
    let usable = |file: &str| safe_file(file) && check_glb(&folder.join(file), max_bytes).is_ok();
    let assets: Vec<Value> = listed
        .into_iter()
        .take(max_assets)
        .filter(|a| {
            let item = a.get("item").and_then(Value::as_str).unwrap_or_default();
            let file = a.get("file").and_then(Value::as_str).unwrap_or_default();
            !item.is_empty() && usable(file)
        })
        .map(|mut a| {
            // Colour variants with a file of their own: only safely named GLB files that are there.
            if let Some(variants) = a.get_mut("variants").and_then(Value::as_object_mut) {
                variants.retain(|_, f| f.as_str().is_some_and(usable));
            }
            a
        })
        .collect();
    json!({ "assets": assets })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A GLB header (magic, version 2, length) and an empty chunk header: enough for the checks here.
    const GLB: &[u8] = b"glTF\x02\0\0\0\x14\0\0\0\0\0\0\0JSON";

    fn temp(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("gta6-hq-native-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn lists_only_files_that_are_glb_and_within_the_limits() {
        let dir = temp("limits");
        std::fs::write(dir.join("a.glb"), GLB).unwrap();
        std::fs::write(dir.join("fake.glb"), b"PK\x03\x04 a zip renamed").unwrap();
        std::fs::write(dir.join("short.glb"), b"glTF").unwrap();
        let entries: Vec<String> = (0..12)
            .map(|k| format!(r#"{{"item":"game-{k}","file":"a.glb"}}"#))
            .chain([
                r#"{"item":"game-fake","file":"fake.glb"}"#.to_string(),
                r#"{"item":"game-short","file":"short.glb"}"#.to_string(),
            ])
            .collect();
        std::fs::write(
            dir.join("manifest.json"),
            format!(r#"{{"assets":[{}]}}"#, entries.join(",")),
        )
        .unwrap();
        // Defaults: all twelve good entries, none of the files that are not GLB.
        assert_eq!(limits(&dir), (500, 64 * 1_048_576));
        assert_eq!(manifest(&dir)["assets"].as_array().unwrap().len(), 12);
        // limits.json lowers the number of entries and the file size; the ceilings cap a raise.
        std::fs::write(dir.join("limits.json"), r#"{"max_assets": 5}"#).unwrap();
        assert_eq!(manifest(&dir)["assets"].as_array().unwrap().len(), 5);
        std::fs::write(dir.join("limits.json"), r#"{"max_assets": 1e9, "max_file_mb": 1e9}"#).unwrap();
        assert_eq!(
            limits(&dir),
            (MAX_ASSETS_CEILING, (MAX_FILE_MB_CEILING * 1_048_576.0) as u64)
        );
        std::fs::write(dir.join("limits.json"), r#"{"max_file_mb": 0.00001}"#).unwrap();
        assert_eq!(manifest(&dir)["assets"].as_array().unwrap().len(), 0);
        std::fs::write(dir.join("limits.json"), "not json").unwrap();
        assert_eq!(limits(&dir), (MAX_ASSETS, (MAX_FILE_MB * 1_048_576.0) as u64));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn serves_only_safe_glb_files_under_the_size_limit() {
        let dir = temp("serve");
        std::fs::write(dir.join("coat.glb"), GLB).unwrap();
        std::fs::write(dir.join("fake.glb"), b"<html>not a model</html>").unwrap();
        std::fs::write(dir.join("manifest.json"), "{}").unwrap();
        assert_eq!(read_model(&dir, "coat.glb").unwrap(), GLB);
        assert_eq!(read_model(&dir, "fake.glb"), Err(Refused::NotGlb));
        assert_eq!(read_model(&dir, "gone.glb"), Err(Refused::NotFound));
        assert_eq!(read_model(&dir, "manifest.json"), Err(Refused::NotFound));
        assert_eq!(read_model(&dir, "../coat.glb"), Err(Refused::NotFound));
        std::fs::create_dir_all(dir.join("dir.glb")).unwrap();
        assert_eq!(read_model(&dir, "dir.glb"), Err(Refused::NotFound));
        std::fs::write(dir.join("limits.json"), r#"{"max_file_mb": 0.00001}"#).unwrap();
        assert_eq!(read_model(&dir, "coat.glb"), Err(Refused::TooLarge));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn lists_only_entries_whose_file_is_there_and_safely_named() {
        let dir = std::env::temp_dir().join(format!("gta6-hq-native-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        assert_eq!(manifest(&dir)["assets"].as_array().unwrap().len(), 0);
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("jacket.glb"), GLB).unwrap();
        std::fs::write(
            dir.join("manifest.json"),
            r#"{"assets":[
                {"item":"game-a","file":"jacket.glb","state":8},
                {"item":"game-b","file":"missing.glb"},
                {"item":"game-c","file":"../jacket.glb"},
                {"item":"","file":"jacket.glb"},
                {"item":"game-d","file":"notes.txt"}]}"#,
        )
        .unwrap();
        let read = manifest(&dir);
        let assets = read["assets"].as_array().unwrap();
        assert_eq!(assets.len(), 1);
        assert_eq!(assets[0]["item"], "game-a");
        std::fs::write(dir.join("manifest.json"), "not json").unwrap();
        assert_eq!(manifest(&dir)["assets"].as_array().unwrap().len(), 0);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn colour_variants_keep_only_files_that_are_there() {
        let dir = std::env::temp_dir().join(format!("gta6-hq-native-v-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("tee.glb"), GLB).unwrap();
        std::fs::write(dir.join("tee-red.glb"), GLB).unwrap();
        std::fs::write(
            dir.join("manifest.json"),
            r#"{"assets":[{"item":"game-a","file":"tee.glb",
                "variants":{"1":"tee-red.glb","2":"gone.glb","3":"../tee.glb","4":7}}]}"#,
        )
        .unwrap();
        let read = manifest(&dir);
        let variants = read["assets"][0]["variants"].as_object().unwrap();
        assert_eq!(variants.len(), 1);
        assert_eq!(variants["1"], "tee-red.glb");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn file_names_are_kept_inside_the_folder() {
        assert!(safe_file("vest_01-black.glb"));
        assert!(!safe_file("a/b.glb"));
        assert!(!safe_file(r"..\b.glb"));
        assert!(!safe_file(".hidden.glb"));
        assert!(!safe_file("model.gltf"));
    }
}
