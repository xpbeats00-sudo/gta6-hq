//! Media library: every image under `images/` and every video in
//! `wallpapers/`, joined with the rights manifest in `data/media.json`.
//!
//! Files in `staging/` are never served or listed: that folder is the holding
//! area for media whose source and rights have not been recorded yet.

use std::{
    collections::{BTreeMap, HashMap},
    fs,
    io::Read,
    path::{Path, PathBuf},
    sync::{Mutex, OnceLock},
    time::SystemTime,
};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::content::IMAGE_EXTENSIONS;

pub const VIDEO_EXTENSIONS: [&str; 3] = ["mp4", "webm", "mov"];
pub const RIGHTS_STATES: [&str; 4] = ["approved", "permission_required", "unknown", "rejected"];
/// App chrome, not gallery material.
const HIDDEN: [&str; 7] = [
    "images/gta6.png",
    // The GTA Online version of it, for the Library (scripts/make_online_logo.py).
    "images/gta6-online.png",
    // The link card shown when the repository is shared (scripts/make_social_preview.py).
    "images/social-preview.png",
    // The map's routing grids (road, track, land and sea cells): data for the route planner, not a picture.
    "images/map/leonida-routes.png",
    "images/map/leonida-roads.png",
    "wallpapers/gta6splashscreen.mp4",
    "wallpapers/gta6-intro-montage.mp4",
];

/// One record in `data/media.json`.
#[derive(Deserialize, Debug, Clone, Default)]
#[serde(default)]
pub struct Asset {
    /// Path relative to the app folder, e.g. `images/artwork/pier-showdown.jpg`.
    pub file: String,
    pub title: String,
    pub alt: String,
    pub creator: String,
    pub source: String,
    pub license: String,
    /// approved | permission_required | unknown | rejected
    pub rights_status: String,
    /// staged | approved | rejected
    pub approval_status: String,
    pub derived_from: String,
    pub related: Vec<String>,
}

#[derive(Deserialize, Default)]
#[serde(default)]
pub struct Manifest {
    pub assets: Vec<Asset>,
}

#[derive(Serialize)]
pub struct Item {
    pub src: String,
    pub title: String,
    pub alt: String,
    /// Sub-folder of `images/` ("characters", "vehicles", ...) or "" for the top level.
    pub group: String,
    /// The manifest's rights status, or "unreviewed" for files it does not list.
    pub rights: String,
    pub credit: String,
    /// Where the picture comes from: "official" (Rockstar's own site or accounts),
    /// "official-via" (Rockstar's material, as republished by another site), "community"
    /// (another site's own capture), "owner" (supplied by the app's owner) or "" (no record).
    pub origin: String,
    pub related: Vec<String>,
    /// A still picture to show before a video loads (`wallpapers/posters/<name>.jpg`), if one exists.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub poster: Option<String>,
}

#[derive(Serialize)]
pub struct Catalogue {
    pub images: Vec<Item>,
    pub videos: Vec<Item>,
}

pub fn load_manifest(root: &Path) -> Result<Manifest, String> {
    let path = root.join("data").join("media.json");
    match fs::read_to_string(&path) {
        Ok(text) => serde_json::from_str(text.trim_start_matches('\u{feff}'))
            .map_err(|e| format!("data/media.json is not valid: {e}")),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(Manifest::default()),
        Err(e) => Err(format!("data/media.json could not be read: {e}")),
    }
}

/// Media files on disk, as paths relative to the app folder with `/` separators.
pub fn files_on_disk(root: &Path) -> Vec<String> {
    let mut found = Vec::new();
    walk(&root.join("images"), "images", &IMAGE_EXTENSIONS, true, &mut found);
    walk(
        &root.join("wallpapers"),
        "wallpapers",
        &VIDEO_EXTENSIONS,
        false,
        &mut found,
    );
    found
}

/// The still posters shown before a live wallpaper plays (`wallpapers/posters/<video name>.jpg`,
/// made by `scripts/make_posters.py`). They are not gallery items, so `files_on_disk` leaves them
/// out, but they are shown in the app, so the integrity report checks them for a rights record.
pub fn posters_on_disk(root: &Path) -> Vec<String> {
    let mut found = Vec::new();
    walk(
        &root.join("wallpapers").join("posters"),
        "wallpapers/posters",
        &IMAGE_EXTENSIONS,
        false,
        &mut found,
    );
    found
}

/// The catalogue as JSON, rebuilt only when the manifest or the list of files changes. Home and the
/// Media page both ask for it on every visit; reading and joining the manifest each time is wasted work.
pub fn catalogue_json(root: &Path) -> String {
    static CACHE: OnceLock<Mutex<Option<(String, String)>>> = OnceLock::new();
    let manifest = fs::metadata(root.join("data").join("media.json")).ok();
    let key = format!(
        "{:?}|{:?}|{}",
        manifest.as_ref().map(fs::Metadata::len),
        manifest.as_ref().and_then(|m| m.modified().ok()),
        files_on_disk(root).join("\n")
    );
    let cache = CACHE.get_or_init(|| Mutex::new(None));
    if let Ok(guard) = cache.lock() {
        if let Some((cached_key, json)) = guard.as_ref() {
            if *cached_key == key {
                return json.clone();
            }
        }
    }
    let json = serde_json::to_string(&scan(root)).unwrap_or_else(|_| String::from("{\"images\":[],\"videos\":[]}"));
    if let Ok(mut guard) = cache.lock() {
        *guard = Some((key, json.clone()));
    }
    json
}

pub fn scan(root: &Path) -> Catalogue {
    let manifest = load_manifest(root).unwrap_or_default();
    let by_file: BTreeMap<&str, &Asset> = manifest.assets.iter().map(|a| (a.file.as_str(), a)).collect();

    let mut catalogue = Catalogue {
        images: Vec::new(),
        videos: Vec::new(),
    };
    for file in files_on_disk(root) {
        let lower = file.to_lowercase();
        // The intro's cut-up cover art is app chrome too.
        if HIDDEN.contains(&lower.as_str()) || lower.starts_with("images/splash/") {
            continue;
        }
        let asset = by_file.get(file.as_str()).copied();
        // Staged and rejected assets stay out of the gallery.
        if asset.is_some_and(|a| a.approval_status != "approved" || a.rights_status == "rejected") {
            continue;
        }

        let stem = Path::new(&file)
            .file_stem()
            .map(|s| s.to_string_lossy().into_owned())
            .unwrap_or_default();
        let fallback_title = title_from(&stem);
        let parts: Vec<&str> = file.split('/').collect();
        let poster = (parts[0] == "wallpapers")
            .then(|| format!("wallpapers/posters/{stem}.jpg"))
            .filter(|p| to_path(root, p).is_file())
            .map(|p| format!("/{p}"));
        let item = Item {
            poster,
            src: format!("/{file}"),
            title: asset
                .map(|a| a.title.clone())
                .filter(|t| !t.is_empty())
                .unwrap_or(fallback_title.clone()),
            alt: asset
                .map(|a| a.alt.clone())
                .filter(|t| !t.is_empty())
                .unwrap_or(fallback_title),
            group: if parts.len() > 2 {
                parts[1].to_string()
            } else {
                String::new()
            },
            rights: asset.map_or("unreviewed".to_string(), |a| a.rights_status.clone()),
            credit: asset.map(credit).unwrap_or_default(),
            origin: asset.map(|a| origin(a, &by_file, 0)).unwrap_or_default().to_string(),
            related: asset.map(|a| a.related.clone()).unwrap_or_default(),
        };
        if parts[0] == "wallpapers" {
            catalogue.videos.push(item);
        } else {
            catalogue.images.push(item);
        }
    }
    catalogue
}

/// Rockstar's own sites, and its own accounts on the video and social sites.
fn is_official_source(source: &str) -> bool {
    let lower = source.to_lowercase();
    let Some(at) = lower.find("://") else { return false };
    let rest = &lower[at + 3..];
    let host = rest
        .split(['/', ' ', ',', ')'])
        .next()
        .unwrap_or("")
        .trim_start_matches("www.");
    let on = |site: &str| host == site || host.ends_with(&format!(".{site}"));
    if on("rockstargames.com") {
        return true;
    }
    ["youtube.com", "youtu.be", "x.com", "twitter.com", "instagram.com"]
        .iter()
        .any(|s| on(s))
        && rest.contains("rockstargames")
}

/// Where a picture comes from (see `Item::origin`). A picture made from another takes its origin.
fn origin(asset: &Asset, by_file: &BTreeMap<&str, &Asset>, depth: u8) -> &'static str {
    if depth < 4 && !asset.derived_from.is_empty() {
        if let Some(parent) = by_file.get(asset.derived_from.as_str()) {
            return origin(parent, by_file, depth + 1);
        }
    }
    if is_official_source(&asset.source) {
        "official"
    } else if !asset.source.contains("://") {
        "owner"
    } else if asset.creator == "Rockstar Games" {
        "official-via"
    } else {
        "community"
    }
}

fn credit(asset: &Asset) -> String {
    [&asset.creator, &asset.source, &asset.license]
        .into_iter()
        .filter(|part| !part.is_empty())
        .cloned()
        .collect::<Vec<_>>()
        .join(" · ")
}

/// Each hashed file's size, modified time and hash.
type Hashes = HashMap<PathBuf, (u64, SystemTime, String)>;

/// SHA-256 of a file, as lowercase hex. A file whose size and modified time have not changed since
/// it was last hashed is not read again: the integrity report runs on every Encyclopedia visit, and
/// re-reading every picture and video each time cost hundreds of megabytes of disk reads.
pub fn sha256(path: &Path) -> Option<String> {
    static SEEN: OnceLock<Mutex<Hashes>> = OnceLock::new();
    let seen = SEEN.get_or_init(|| Mutex::new(HashMap::new()));
    let stamp = fs::metadata(path)
        .ok()
        .and_then(|m| Some((m.len(), m.modified().ok()?)));
    if let (Some((len, modified)), Ok(guard)) = (stamp, seen.lock()) {
        if let Some((seen_len, seen_modified, hash)) = guard.get(path) {
            if *seen_len == len && *seen_modified == modified {
                return Some(hash.clone());
            }
        }
    }
    let hash = sha256_uncached(path)?;
    if let (Some((len, modified)), Ok(mut guard)) = (stamp, seen.lock()) {
        guard.insert(path.to_path_buf(), (len, modified, hash.clone()));
    }
    Some(hash)
}

fn sha256_uncached(path: &Path) -> Option<String> {
    let mut file = fs::File::open(path).ok()?;
    let mut hasher = Sha256::new();
    let mut buffer = [0u8; 64 * 1024];
    loop {
        let read = file.read(&mut buffer).ok()?;
        if read == 0 {
            break;
        }
        hasher.update(&buffer[..read]);
    }
    Some(hasher.finalize().iter().map(|b| format!("{b:02x}")).collect())
}

/// Groups of byte-identical files (two or more paths per group).
pub fn duplicates(root: &Path, files: &[String]) -> Vec<Vec<String>> {
    let mut by_hash: BTreeMap<String, Vec<String>> = BTreeMap::new();
    for file in files {
        if let Some(hash) = sha256(&to_path(root, file)) {
            by_hash.entry(hash).or_default().push(file.clone());
        }
    }
    by_hash.into_values().filter(|group| group.len() > 1).collect()
}

pub fn to_path(root: &Path, relative: &str) -> PathBuf {
    relative
        .split('/')
        .fold(root.to_path_buf(), |path, part| path.join(part))
}

fn walk(dir: &Path, prefix: &str, extensions: &[&str], recurse: bool, out: &mut Vec<String>) {
    let Ok(read) = fs::read_dir(dir) else { return };
    let mut entries: Vec<_> = read.filter_map(Result::ok).collect();
    entries.sort_by_key(fs::DirEntry::file_name);

    for entry in entries {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().into_owned();
        if path.is_dir() {
            if recurse {
                walk(&path, &format!("{prefix}/{name}"), extensions, recurse, out);
            }
            continue;
        }
        let extension = path
            .extension()
            .map(|e| e.to_string_lossy().to_lowercase())
            .unwrap_or_default();
        if extensions.contains(&extension.as_str()) {
            out.push(format!("{prefix}/{name}"));
        }
    }
}

/// "gta-vi-pier-showdown" -> "GTA VI Pier Showdown"
fn title_from(stem: &str) -> String {
    stem.split(['-', '_', ' '])
        .filter(|w| !w.is_empty())
        .map(|w| match w.to_lowercase().as_str() {
            "gta" => "GTA".to_string(),
            "vi" => "VI".to_string(),
            "and" | "of" | "the" | "on" => w.to_lowercase(),
            _ => {
                let mut chars = w.chars();
                chars.next().map_or_else(String::new, |first| {
                    first.to_uppercase().collect::<String>() + chars.as_str()
                })
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn titles_are_readable() {
        assert_eq!(
            title_from("gta-vi-pier-showdown-jason-lucia"),
            "GTA VI Pier Showdown Jason Lucia"
        );
        assert_eq!(title_from("dawn-of-the-heist"), "Dawn of the Heist");
    }

    #[test]
    fn staged_and_rejected_assets_stay_out_of_the_gallery_and_duplicates_are_found() {
        let root = std::env::temp_dir().join(format!("gta6hq-media-{}", std::process::id()));
        fs::create_dir_all(root.join("images")).unwrap();
        fs::create_dir_all(root.join("data")).unwrap();
        for name in ["shown.jpg", "staged.jpg", "rejected.jpg", "copy.jpg", "unlisted.png"] {
            let bytes: &[u8] = if name == "unlisted.png" {
                b"different"
            } else {
                b"same bytes"
            };
            fs::write(root.join("images").join(name), bytes).unwrap();
        }
        fs::write(
            root.join("data").join("media.json"),
            r#"{"assets":[
              {"file":"images/shown.jpg","approval_status":"approved","rights_status":"unknown"},
              {"file":"images/copy.jpg","approval_status":"approved","rights_status":"approved"},
              {"file":"images/staged.jpg","approval_status":"staged","rights_status":"unknown"},
              {"file":"images/rejected.jpg","approval_status":"approved","rights_status":"rejected"}]}"#,
        )
        .unwrap();

        let shown: Vec<(String, String)> = scan(&root).images.into_iter().map(|i| (i.src, i.rights)).collect();
        let groups = duplicates(&root, &files_on_disk(&root));
        fs::remove_dir_all(&root).unwrap();

        assert_eq!(
            shown,
            [
                ("/images/copy.jpg".to_string(), "approved".to_string()),
                ("/images/shown.jpg".to_string(), "unknown".to_string()),
                ("/images/unlisted.png".to_string(), "unreviewed".to_string()),
            ]
        );
        assert_eq!(groups.len(), 1);
        assert_eq!(groups[0].len(), 4);
    }
}
