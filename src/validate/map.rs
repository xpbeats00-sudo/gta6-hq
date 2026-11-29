//! The map: its groups, markers, positions, links to entries and the extras drawn on it.

use super::*;

pub(super) fn check_map(
    wiki: &Value,
    root: &Path,
    known: &BTreeSet<String>,
    sources: &serde_json::Map<String, Value>,
    report: &mut Report,
) {
    let Some(map) = wiki.get("map") else { return };
    // A pin's `via` names one of the map's own sources, with or without its `-map` ending.
    let vias: BTreeSet<String> = strings(map.get("sources"))
        .flat_map(|id| [id.to_string(), id.strip_suffix("-map").unwrap_or(id).to_string()])
        .collect();
    let pages = manual_pages(root);
    check_map_extras(map, root, known, sources, report);
    if let Some(categories) = map.get("categories") {
        let mut seen = BTreeSet::new();
        for category in categories.as_array().map_or(&[][..], Vec::as_slice) {
            let key = category.get("key").and_then(Value::as_str).unwrap_or_default();
            let subject = format!("map/categories/{key}");
            if key.is_empty() || category.get("label").and_then(Value::as_str).is_none() {
                report.add(
                    Severity::Error,
                    "bad-pin-category",
                    &subject,
                    "A pin category needs a `key` and a `label`.",
                );
            } else if !seen.insert(key) {
                report.add(
                    Severity::Error,
                    "bad-pin-category",
                    &subject,
                    "This pin category is declared twice.",
                );
            }
            if let Some(color) = category.get("color") {
                let color = color.as_str().unwrap_or_default();
                let hex = color.strip_prefix('#').is_some_and(|digits| {
                    matches!(digits.len(), 3 | 6) && digits.chars().all(|c| c.is_ascii_hexdigit())
                });
                if !hex && !PIN_COLORS.contains(&color) {
                    report.add(
                        Severity::Error,
                        "bad-pin-category",
                        &subject,
                        format!("`color` must be a #hex colour or one of: {}.", PIN_COLORS.join(", ")),
                    );
                }
            }
        }
        if !categories.is_array() {
            report.add(
                Severity::Error,
                "bad-pin-category",
                "map/categories",
                "`categories` must be a list.",
            );
        }
    }
    if map
        .get("attribution")
        .and_then(Value::as_str)
        .unwrap_or_default()
        .trim()
        .is_empty()
    {
        report.add(
            Severity::Error,
            "missing-attribution",
            "map",
            "The map has no tile attribution text.",
        );
    }
    for marker in map
        .get("markers")
        .and_then(Value::as_array)
        .map_or(&[][..], Vec::as_slice)
    {
        let name = marker.get("name").and_then(Value::as_str).unwrap_or("(unnamed)");
        let subject = format!("map/{name}");
        check_position(marker, &subject, report);
        check_marker_links(marker, &subject, &vias, pages.as_ref(), report);
        if marker.get("spoiler").is_some_and(|s| !s.is_boolean()) {
            report.add(
                Severity::Error,
                "bad-spoiler",
                &subject,
                "`spoiler` must be true or false.",
            );
        }
        let location = marker
            .get("location")
            .and_then(Value::as_str)
            .map(|slug| format!("locations/{slug}"));
        let entry = marker.get("entry").and_then(Value::as_str).map(str::to_string);
        for link in location.into_iter().chain(entry) {
            if !known.contains(&link) {
                report.add(
                    Severity::Error,
                    "broken-link",
                    &subject,
                    format!("Pin points at `{link}`, which does not exist."),
                );
            }
        }
    }
}

/// `x` and `y` of a map item, each a number from 0 to 1.
pub(super) fn check_position(item: &Value, subject: &str, report: &mut Report) {
    for axis in ["x", "y"] {
        let in_range = item
            .get(axis)
            .and_then(Value::as_f64)
            .is_some_and(|v| (0.0..=1.0).contains(&v));
        if !in_range {
            report.add(
                Severity::Error,
                "bad-coordinate",
                subject,
                format!("`{axis}` must be a number from 0 to 1."),
            );
        }
    }
}

/// A pin's `guide` (`[manual chapter id, page title]`) and `via` (which source map it came from).
pub(super) fn check_marker_links(
    marker: &Value,
    subject: &str,
    vias: &BTreeSet<String>,
    pages: Option<&BTreeSet<(String, String)>>,
    report: &mut Report,
) {
    if let Some(guide) = marker.get("guide") {
        let pair = guide
            .as_array()
            .filter(|parts| parts.len() == 2)
            .and_then(|parts| Some((parts[0].as_str()?, parts[1].as_str()?)))
            .filter(|(id, title)| !id.is_empty() && !title.is_empty());
        match (pair, pages) {
            (None, _) => report.add(
                Severity::Error,
                "bad-guide",
                subject,
                "`guide` must be [manual chapter id, page title].",
            ),
            (Some((id, title)), Some(pages)) if !pages.contains(&(id.to_string(), title.to_string())) => {
                report.add(
                    Severity::Error,
                    "broken-link",
                    subject,
                    format!("`guide` names the manual page `{id}` / \"{title}\", which does not exist."),
                );
            }
            _ => {}
        }
    }
    if let Some(via) = marker.get("via") {
        let via = via.as_str().unwrap_or_default();
        if !vias.contains(via) {
            let known: Vec<&str> = vias.iter().map(String::as_str).collect();
            report.add(
                Severity::Error,
                "unknown-via",
                subject,
                format!(
                    "`via` must name one of the map's sources (`map.sources`, with or without `-map`): {}.",
                    if known.is_empty() {
                        "none listed".to_string()
                    } else {
                        known.join(", ")
                    }
                ),
            );
        }
    }
}

/// `map.sources` (ids in the wiki's sources), `map.places` and `map.photos`.
pub(super) fn check_map_extras(
    map: &Value,
    root: &Path,
    known: &BTreeSet<String>,
    sources: &serde_json::Map<String, Value>,
    report: &mut Report,
) {
    for id in strings(map.get("sources")) {
        if !sources.contains_key(id) {
            report.add(
                Severity::Error,
                "unknown-source",
                "map/sources",
                format!("`{id}` is not one of the wiki's sources."),
            );
        }
    }
    for (i, place) in map
        .get("places")
        .and_then(Value::as_array)
        .map_or(&[][..], Vec::as_slice)
        .iter()
        .enumerate()
    {
        let name = place.get("name").and_then(Value::as_str).unwrap_or_default();
        let subject = format!(
            "map/places/{}",
            if name.is_empty() {
                i.to_string()
            } else {
                name.to_string()
            }
        );
        if name.trim().is_empty() {
            report.add(Severity::Error, "bad-place", &subject, "A named place needs a `name`.");
        }
        check_position(place, &subject, report);
        let kind = place.get("kind").and_then(Value::as_str).unwrap_or_default();
        if !PLACE_KINDS.contains(&kind) {
            report.add(
                Severity::Warning,
                "bad-place",
                &subject,
                format!("`kind` should be one of: {}.", PLACE_KINDS.join(", ")),
            );
        }
    }
    for (i, photo) in map
        .get("photos")
        .and_then(Value::as_array)
        .map_or(&[][..], Vec::as_slice)
        .iter()
        .enumerate()
    {
        let src = photo.get("src").and_then(Value::as_str).unwrap_or_default();
        let subject = format!("map/photos/{i}");
        check_position(photo, &subject, report);
        if !served_file_exists(root, src) {
            report.add(
                Severity::Error,
                "missing-image",
                &subject,
                format!("Street picture `{src}` is not a file in images/ or wallpapers/."),
            );
        }
        match photo.get("ref").and_then(Value::as_str) {
            Some(link) if known.contains(link) => {}
            Some(link) => report.add(
                Severity::Error,
                "broken-link",
                &subject,
                format!("Street picture points at `{link}`, which does not exist."),
            ),
            None => report.add(
                Severity::Error,
                "bad-photo",
                &subject,
                "A street picture needs a `ref` (the entry it shows).",
            ),
        }
        let precision = photo.get("precision").and_then(Value::as_str).unwrap_or_default();
        if !PHOTO_PRECISIONS.contains(&precision) {
            report.add(
                Severity::Error,
                "bad-photo",
                &subject,
                format!("`precision` must be one of: {}.", PHOTO_PRECISIONS.join(", ")),
            );
        }
        for key in ["title", "credit"] {
            if photo
                .get(key)
                .and_then(Value::as_str)
                .is_none_or(|v| v.trim().is_empty())
            {
                report.add(
                    Severity::Warning,
                    "bad-photo",
                    &subject,
                    format!("A street picture should have a `{key}`."),
                );
            }
        }
        if precision != "pin"
            && photo
                .get("at")
                .and_then(Value::as_str)
                .is_none_or(|v| v.trim().is_empty())
        {
            report.add(
                Severity::Warning,
                "bad-photo",
                &subject,
                "A picture placed by area should say where (`at`).",
            );
        }
    }
}
