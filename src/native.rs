//! Garment models the reader supplies themselves ("native assets") for the Wardrobe.
//!
//! The app ships no game files. A reader who has 3D garments they are entitled to use (their own
//! exports, or anything else they hold the rights to) can put `.glb` files and a `manifest.json`
//! in one folder on their own computer; the Wardrobe then shows those in place of its stand-in
//! garments. Nothing here is sent anywhere, and the folder is outside the app's own files, so an
//! update never touches it and it can never end up in a release.
//!
//! This side only reads: it lists the manifest (`/api/wardrobe-assets`) and serves the folder's
//! files (`/wardrobe-assets/<file>`). `scripts/wardrobe_native.py` writes and checks the folder.

use std::path::{Path, PathBuf};

use serde_json::{json, Value};

/// The most entries a manifest may list.
const MAX_ASSETS: usize = 5000;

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
/// catalogue item and a file that is present in the folder. A missing or unreadable manifest is
/// an empty list, never an error: the Wardrobe then uses its own garments.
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
    let assets: Vec<Value> = listed
        .into_iter()
        .take(MAX_ASSETS)
        .filter(|a| {
            let item = a.get("item").and_then(Value::as_str).unwrap_or_default();
            let file = a.get("file").and_then(Value::as_str).unwrap_or_default();
            !item.is_empty() && safe_file(file) && folder.join(file).is_file()
        })
        .map(|mut a| {
            // Colour variants with a file of their own: only safely named files that are there.
            if let Some(variants) = a.get_mut("variants").and_then(Value::as_object_mut) {
                variants.retain(|_, f| f.as_str().is_some_and(|f| safe_file(f) && folder.join(f).is_file()));
            }
            a
        })
        .collect();
    json!({ "assets": assets })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lists_only_entries_whose_file_is_there_and_safely_named() {
        let dir = std::env::temp_dir().join(format!("gta6-hq-native-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        assert_eq!(manifest(&dir)["assets"].as_array().unwrap().len(), 0);
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("jacket.glb"), b"glTF").unwrap();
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
        std::fs::write(dir.join("tee.glb"), b"glTF").unwrap();
        std::fs::write(dir.join("tee-red.glb"), b"glTF").unwrap();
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
