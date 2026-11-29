//! Pictures and clips: every file against its record in data/media.json.

use super::*;

/// Is `src` a file the app serves (`/images/...` or `/wallpapers/...`) that is on disk?
pub(super) fn served_file_exists(root: &Path, src: &str) -> bool {
    let Some(relative) = src.strip_prefix('/') else {
        return false;
    };
    (relative.starts_with("images/") || relative.starts_with("wallpapers/"))
        && !relative.split('/').any(|part| part == "..")
        && root.join(relative).is_file()
}

pub(super) fn check_media(wiki: &Value, root: &Path, report: &mut Report) {
    let manifest = match media::load_manifest(root) {
        Ok(manifest) => manifest,
        Err(error) => {
            report.add(Severity::Error, "manifest-unreadable", "data/media.json", error);
            return;
        }
    };
    let files = media::files_on_disk(root);
    report.media_files = files.len();
    let posters = media::posters_on_disk(root);
    let on_disk: BTreeSet<&str> = files.iter().chain(&posters).map(String::as_str).collect();
    let known: BTreeSet<String> = content::sections(wiki)
        .iter()
        .flat_map(|section| {
            content::entries(wiki, section).iter().filter_map(move |e| {
                e.get("slug")
                    .and_then(Value::as_str)
                    .map(|slug| format!("{section}/{slug}"))
            })
        })
        .collect();

    let mut listed = BTreeSet::new();
    for asset in &manifest.assets {
        let subject = asset.file.as_str();
        if !listed.insert(subject) {
            report.add(
                Severity::Error,
                "duplicate-asset",
                subject,
                "Listed twice in data/media.json.",
            );
        }
        if !on_disk.contains(subject) {
            report.add(
                Severity::Error,
                "missing-media",
                subject,
                "Listed in data/media.json but the file does not exist.",
            );
        }
        if !media::RIGHTS_STATES.contains(&asset.rights_status.as_str()) {
            report.add(
                Severity::Error,
                "bad-rights-status",
                subject,
                format!("`rights_status` must be one of: {}.", media::RIGHTS_STATES.join(", ")),
            );
        } else if asset.rights_status != "approved" && asset.approval_status == "approved" {
            report.add(
                Severity::Warning,
                "rights-unconfirmed",
                subject,
                format!("In use in the app with rights status `{}`.", asset.rights_status),
            );
        }
        if asset.alt.trim().is_empty() {
            report.add(Severity::Warning, "missing-alt", subject, "No alt text.");
        }
        if asset.source.trim().is_empty() || asset.creator.trim().is_empty() {
            report.add(
                Severity::Warning,
                "missing-credit",
                subject,
                "No creator or source recorded.",
            );
        }
        for link in &asset.related {
            if !known.contains(link) {
                report.add(
                    Severity::Error,
                    "broken-link",
                    subject,
                    format!("Related entry `{link}` does not exist."),
                );
            }
        }
    }
    for file in &files {
        if !listed.contains(file.as_str()) {
            report.add(
                Severity::Warning,
                "unlisted-media",
                file.as_str(),
                "Not in data/media.json; shown as unreviewed.",
            );
        }
    }
    // A poster is a frame of the video with the same name; its rights are not recorded on their own.
    let rights_of: std::collections::BTreeMap<&str, &str> = manifest
        .assets
        .iter()
        .map(|a| (a.file.as_str(), a.rights_status.as_str()))
        .collect();
    for poster in &posters {
        if listed.contains(poster.as_str()) {
            continue;
        }
        let stem = Path::new(poster)
            .file_stem()
            .map(|s| s.to_string_lossy().into_owned())
            .unwrap_or_default();
        let video = media::VIDEO_EXTENSIONS
            .iter()
            .map(|ext| format!("wallpapers/{stem}.{ext}"))
            .find(|video| on_disk.contains(video.as_str()));
        let message = match &video {
            Some(video) => format!(
                "Still frame of `{video}` (scripts/make_posters.py), shown before it plays. Not in data/media.json, \
                 so its rights are unrecorded; the video's rights status is `{}`.",
                rights_of.get(video.as_str()).copied().unwrap_or("unreviewed")
            ),
            None => "Poster with no video of the same name. Not in data/media.json, so its rights are unrecorded."
                .to_string(),
        };
        report.add(Severity::Warning, "unlisted-media", poster.as_str(), message);
    }
    for group in media::duplicates(root, &files) {
        report.add(
            Severity::Warning,
            "duplicate-media",
            group[0].as_str(),
            format!("Identical files: {}.", group.join(", ")),
        );
    }

    let mut staged = Vec::new();
    if let Ok(read) = std::fs::read_dir(root.join("staging")) {
        staged.extend(
            read.filter_map(Result::ok)
                .map(|e| e.file_name().to_string_lossy().into_owned())
                .filter(|name| !name.to_lowercase().starts_with("readme")),
        );
    }
    for name in staged {
        report.add(
            Severity::Info,
            "staged-media",
            format!("staging/{name}"),
            "Waiting for source and rights details; not shown.",
        );
    }
}
