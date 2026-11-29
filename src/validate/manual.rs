//! The Field Manual: its chapters, pages, blocks, evidence labels and links.

use super::*;

/// `data/manual.json`: `Ok(None)` if there is no manual, `Err` if it cannot be read.
pub fn load_manual(root: &Path) -> Result<Option<Value>, String> {
    match std::fs::read_to_string(root.join("data").join("manual.json")) {
        Ok(text) => serde_json::from_str(text.trim_start_matches('\u{feff}'))
            .map(Some)
            .map_err(|e| format!("data/manual.json is not valid JSON: {e}")),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(format!("data/manual.json could not be read: {e}")),
    }
}

/// The Field Manual: every cited source must exist, every evidence label must
/// be a known one, pictures must be on disk, and a block that states how the
/// game works should say how well that is supported.
pub(super) fn check_manual(root: &Path, report: &mut Report) {
    let manual = match load_manual(root) {
        Ok(Some(manual)) => manual,
        Ok(None) => return,
        Err(error) => {
            report.add(Severity::Error, "manual-unreadable", "data/manual.json", error);
            return;
        }
    };
    let empty = serde_json::Map::new();
    let sources = manual.get("sources").and_then(Value::as_object).unwrap_or(&empty);
    for (id, source) in sources {
        let field = |key: &str| source.get(key).and_then(Value::as_str).unwrap_or_default();
        if !field("url").starts_with("https://") && !field("url").starts_with("http://") {
            report.add(
                Severity::Error,
                "bad-source",
                format!("manual/sources/{id}"),
                "Source has no http(s) `url`.",
            );
        }
        if field("lastCheckedAt").is_empty() {
            report.add(
                Severity::Warning,
                "incomplete-source",
                format!("manual/sources/{id}"),
                "Source has no `lastCheckedAt` date.",
            );
        }
    }

    let chapters = manual
        .get("chapters")
        .and_then(Value::as_array)
        .map_or(&[][..], Vec::as_slice);
    let missing_image = |image: &str| {
        !image
            .strip_prefix('/')
            .is_some_and(|rel| media::to_path(root, rel).is_file())
    };
    for chapter in chapters {
        let chapter_id = chapter.get("id").and_then(Value::as_str).unwrap_or("(no id)");
        // A chapter's title page shows its cover picture.
        if let Some(cover) = chapter.pointer("/cover/src").and_then(Value::as_str) {
            if missing_image(cover) {
                report.add(
                    Severity::Error,
                    "missing-image",
                    format!("manual/{chapter_id}/cover"),
                    format!("Image `{cover}` was not found."),
                );
            }
        }
        let pages = chapter
            .get("pages")
            .and_then(Value::as_array)
            .map_or(&[][..], Vec::as_slice);
        // A chapter that labels any claim is a factual chapter: all its claims need labels.
        let factual = pages
            .iter()
            .flat_map(|p| p.get("blocks").and_then(Value::as_array).into_iter().flatten())
            .any(|b| b.get("evidence").is_some());
        for (number, page) in pages.iter().enumerate() {
            let subject = format!("manual/{chapter_id}/{}", number + 1);
            for block in page.get("blocks").and_then(Value::as_array).into_iter().flatten() {
                let kind = block.get("type").and_then(Value::as_str).unwrap_or_default();
                let evidence = block.get("evidence").and_then(Value::as_str);
                match evidence {
                    Some(label) if !EVIDENCE_LABELS.contains(&label) => report.add(
                        Severity::Error,
                        "bad-evidence",
                        &subject,
                        format!("`{label}` is not one of: {}.", EVIDENCE_LABELS.join(", ")),
                    ),
                    None if factual && matches!(kind, "paragraph" | "numbered" | "table") => report.add(
                        Severity::Warning,
                        "manual-no-evidence",
                        &subject,
                        format!("A {kind} block in a factual chapter has no evidence label."),
                    ),
                    _ => {}
                }
                for id in strings(block.get("sources")) {
                    if !sources.contains_key(id) {
                        report.add(
                            Severity::Error,
                            "unknown-source",
                            &subject,
                            format!("Source `{id}` is not in the manual's sources."),
                        );
                    }
                }
                // Pictures can sit in `src`, in an entry's `image` or `frame`, or in a `frames` pair.
                let pictures = block
                    .get("src")
                    .into_iter()
                    .chain(block.get("image"))
                    .chain(block.get("frame"))
                    .chain(
                        block
                            .get("frames")
                            .and_then(Value::as_array)
                            .into_iter()
                            .flatten()
                            .filter_map(|f| f.get("src")),
                    )
                    .filter_map(Value::as_str);
                for image in pictures {
                    if missing_image(image) {
                        report.add(
                            Severity::Error,
                            "missing-image",
                            &subject,
                            format!("Image `{image}` was not found."),
                        );
                    }
                }
            }
        }
    }
}

/// The Field Manual's pages a pin's `guide` can name: `(chapter id, page title)`.
/// `None` when there is no manual to check against.
pub(super) fn manual_pages(root: &Path) -> Option<BTreeSet<(String, String)>> {
    let manual = load_manual(root).ok().flatten()?;
    let mut pages = BTreeSet::new();
    for chapter in manual
        .get("chapters")
        .and_then(Value::as_array)
        .map_or(&[][..], Vec::as_slice)
    {
        let Some(id) = chapter.get("id").and_then(Value::as_str) else {
            continue;
        };
        for page in chapter
            .get("pages")
            .and_then(Value::as_array)
            .map_or(&[][..], Vec::as_slice)
        {
            if let Some(title) = page.get("title").and_then(Value::as_str) {
                pages.insert((id.to_string(), title.to_string()));
            }
        }
        // A chapter still being written has one page, named after the chapter.
        if let Some(title) = chapter.get("title").and_then(Value::as_str) {
            if chapter.get("status").and_then(Value::as_str) == Some("in-development") {
                pages.insert((id.to_string(), title.to_string()));
            }
        }
    }
    Some(pages)
}
