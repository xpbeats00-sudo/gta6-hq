//! The encyclopedia's entries: addresses, required fields, sources, categories, facts and pins.

use super::*;

/// Every check on the wiki itself. `wiki` is the merged data, drafts included.
pub fn check_wiki(wiki: &Value, root: &Path, report: &mut Report) {
    let sections = content::sections(wiki);
    let known: BTreeSet<String> = sections
        .iter()
        .flat_map(|section| {
            content::entries(wiki, section).iter().filter_map(move |e| {
                e.get("slug")
                    .and_then(Value::as_str)
                    .map(|slug| format!("{section}/{slug}"))
            })
        })
        .collect();
    let drafts: BTreeSet<String> = sections
        .iter()
        .flat_map(|section| {
            content::entries(wiki, section)
                .iter()
                .filter(|e| content::is_draft(e))
                .filter_map(move |e| {
                    e.get("slug")
                        .and_then(Value::as_str)
                        .map(|slug| format!("{section}/{slug}"))
                })
        })
        .collect();
    let empty = serde_json::Map::new();
    let sources = wiki.get("sources").and_then(Value::as_object).unwrap_or(&empty);

    check_categories(wiki, &sections, report);

    let mut category_keys = BTreeSet::new();
    for section in &sections {
        if !category_keys.insert(section) {
            report.add(
                Severity::Error,
                "duplicate-category",
                section.as_str(),
                "This category key is declared twice.",
            );
        }
        if wiki.get(section).is_some_and(|s| !s.is_array()) {
            report.add(
                Severity::Error,
                "bad-section",
                section.as_str(),
                "A section must be a list of entries.",
            );
        }
        let entries = content::entries(wiki, section);
        if entries.is_empty() {
            report.add(
                Severity::Info,
                "empty-category",
                section.as_str(),
                "Not yet documented.",
            );
        }

        let mut slugs = BTreeSet::new();
        for (index, entry) in entries.iter().enumerate() {
            report.entries += 1;
            let text = |key: &str| entry.get(key).and_then(Value::as_str).unwrap_or_default();
            let slug = text("slug");
            let subject = if slug.is_empty() {
                format!("{section}[{index}]")
            } else {
                format!("{section}/{slug}")
            };

            if slug.is_empty() {
                report.add(Severity::Error, "missing-field", &subject, "Entry has no `slug`.");
            } else {
                if !slug
                    .chars()
                    .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
                {
                    report.add(
                        Severity::Error,
                        "bad-slug",
                        &subject,
                        "Slugs may only use a-z, 0-9 and hyphens.",
                    );
                }
                if !slugs.insert(slug) {
                    report.add(
                        Severity::Error,
                        "duplicate-slug",
                        &subject,
                        "Another entry in this section has the same slug.",
                    );
                }
            }
            for field in ["name", "summary"] {
                if text(field).trim().is_empty() {
                    report.add(
                        Severity::Error,
                        "missing-field",
                        &subject,
                        format!("Entry has no `{field}`."),
                    );
                }
            }

            check_provenance(entry, &subject, sources, report);
            check_state(entry, &subject, report);
            check_facts(wiki, section, entry, &subject, &known, report);
            check_pin(entry, &subject, report);
            if let Some(fields) = entry.as_object() {
                for key in fields.keys().filter(|key| !ENTRY_KEYS.contains(&key.as_str())) {
                    report.add(
                        Severity::Warning,
                        "unknown-field",
                        &subject,
                        format!("`{key}` is not a field the app uses. Category-specific values belong in `facts`."),
                    );
                }
            }
            // An old address must not also be a live entry's address, or the redirect would never run.
            for old in strings(entry.get("former_slugs")) {
                if known.contains(format!("{section}/{old}").as_str()) {
                    report.add(
                        Severity::Error,
                        "former-slug-taken",
                        &subject,
                        format!("Former slug `{old}` is also the slug of a live entry in this section."),
                    );
                }
            }

            for link in strings(entry.get("related")) {
                if !known.contains(link) {
                    report.add(
                        Severity::Error,
                        "broken-link",
                        &subject,
                        format!("Related entry `{link}` does not exist."),
                    );
                } else if drafts.contains(link) && !content::is_draft(entry) {
                    report.add(
                        Severity::Warning,
                        "link-to-draft",
                        &subject,
                        format!("Related entry `{link}` is a draft, so the link is not shown yet."),
                    );
                }
            }
            if let Some(image) = entry.get("image").and_then(Value::as_str) {
                let on_disk = image
                    .strip_prefix('/')
                    .is_some_and(|rel| media::to_path(root, rel).is_file());
                if !on_disk {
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

    for (id, source) in sources {
        let field = |key: &str| source.get(key).and_then(Value::as_str).unwrap_or_default();
        if !field("url").starts_with("https://") && !field("url").starts_with("http://") {
            report.add(
                Severity::Error,
                "bad-source",
                format!("sources/{id}"),
                "Source has no http(s) `url`.",
            );
        }
        for key in ["title", "publisher", "type", "accessed"] {
            if field(key).is_empty() {
                report.add(
                    Severity::Warning,
                    "incomplete-source",
                    format!("sources/{id}"),
                    format!("Source has no `{key}`."),
                );
            }
        }
    }

    check_map(wiki, root, &known, sources, report);
    check_type_spellings(wiki, report);
}

/// Confidence label, sources and last-verified date of one entry.
pub(super) fn check_provenance(
    entry: &Value,
    subject: &str,
    sources: &serde_json::Map<String, Value>,
    report: &mut Report,
) {
    let confidence = entry.get("confidence").and_then(Value::as_str);
    let cited: Vec<&str> = strings(entry.get("sources")).collect();

    match confidence {
        None => report.add(
            Severity::Warning,
            "no-confidence",
            subject,
            "No confidence label; shown as unverified.",
        ),
        Some(level) if !CONFIDENCE_LEVELS.contains(&level) => report.add(
            Severity::Error,
            "bad-confidence",
            subject,
            format!("`{level}` is not one of: {}.", CONFIDENCE_LEVELS.join(", ")),
        ),
        Some("official" | "corroborated") if cited.is_empty() => report.add(
            Severity::Error,
            "unsourced-claim",
            subject,
            "Marked as confirmed but cites no source.",
        ),
        Some(_) => {}
    }
    if cited.is_empty() && !matches!(confidence, Some("official" | "corroborated")) {
        report.add(Severity::Warning, "no-sources", subject, "No sources recorded.");
    }
    for id in &cited {
        if !sources.contains_key(*id) {
            report.add(
                Severity::Error,
                "unknown-source",
                subject,
                format!("Source `{id}` is not in the sources list."),
            );
        }
    }
    let verified = entry
        .get("verified")
        .and_then(Value::as_str)
        .filter(|date| !date.is_empty());
    if entry.get("verified").is_some_and(|v| !v.is_string() && !v.is_null()) || verified.is_some_and(|d| !is_date(d)) {
        report.add(
            Severity::Error,
            "bad-date",
            subject,
            "`verified` must be a date written as YYYY-MM-DD.",
        );
    }
    if !cited.is_empty() && verified.is_none() {
        report.add(
            Severity::Warning,
            "no-verified-date",
            subject,
            "Sources are cited but there is no `verified` date.",
        );
    }
}

/// Category declarations: fact fields, and lists that no category shows.
pub(super) fn check_categories(wiki: &Value, sections: &[String], report: &mut Report) {
    for category in wiki
        .get("categories")
        .and_then(Value::as_array)
        .map_or(&[][..], Vec::as_slice)
    {
        let key = category.get("key").and_then(Value::as_str).unwrap_or_default();
        let subject = format!("categories/{key}");
        if key.is_empty() || category.get("label").and_then(Value::as_str).is_none() {
            report.add(
                Severity::Error,
                "bad-category",
                &subject,
                "A category needs a `key` and a `label`.",
            );
        }
        let Some(fields) = category.get("fields") else { continue };
        let Some(fields) = fields.as_array() else {
            report.add(Severity::Error, "bad-field", &subject, "`fields` must be a list.");
            continue;
        };
        let mut seen = BTreeSet::new();
        for field in fields {
            let name = field.get("key").and_then(Value::as_str).unwrap_or_default();
            let valid_name = !name.is_empty()
                && name
                    .chars()
                    .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_');
            if !valid_name {
                report.add(
                    Severity::Error,
                    "bad-field",
                    &subject,
                    format!("Field key `{name}` must use a-z, 0-9 and underscores."),
                );
            } else if !seen.insert(name) {
                report.add(
                    Severity::Error,
                    "bad-field",
                    &subject,
                    format!("Field `{name}` is declared twice."),
                );
            }
            if field.get("label").and_then(Value::as_str).is_none() {
                report.add(
                    Severity::Error,
                    "bad-field",
                    &subject,
                    format!("Field `{name}` has no `label`."),
                );
            }
            let kind = field.get("type").and_then(Value::as_str).unwrap_or("text");
            if !FIELD_TYPES.contains(&kind) {
                report.add(
                    Severity::Error,
                    "bad-field",
                    &subject,
                    format!(
                        "Field `{name}` has type `{kind}`; use one of: {}.",
                        FIELD_TYPES.join(", ")
                    ),
                );
            }
        }
    }

    // A list of entries that no category declares is loaded but never shown.
    if let Some(top) = wiki.as_object() {
        for (key, value) in top {
            let holds_entries = value
                .as_array()
                .is_some_and(|items| items.iter().any(|item| item.get("slug").is_some()));
            if holds_entries && key != "categories" && !sections.contains(key) {
                report.add(
                    Severity::Warning,
                    "unlisted-section",
                    key.as_str(),
                    "No category declares this key, so its entries are not shown. Add it to `categories`.",
                );
            }
        }
    }
}

/// `status` (draft or published) and the `spoiler` flag.
pub(super) fn check_state(entry: &Value, subject: &str, report: &mut Report) {
    match entry.get("status") {
        None => {}
        Some(Value::String(status)) if STATUSES.contains(&status.as_str()) => {
            if status == "draft" {
                report.add(
                    Severity::Info,
                    "draft",
                    subject,
                    "Draft: checked, but hidden from the app and search.",
                );
            }
        }
        Some(other) => report.add(
            Severity::Error,
            "bad-status",
            subject,
            format!("`status` is {other}; use one of: {}.", STATUSES.join(", ")),
        ),
    }
    if entry.get("spoiler").is_some_and(|s| !s.is_boolean()) {
        report.add(
            Severity::Error,
            "bad-spoiler",
            subject,
            "`spoiler` must be true or false.",
        );
    }
}

/// An entry's `facts` against the fields its category declares.
/// `null` and empty text mean "not known yet" and are always allowed.
pub(super) fn check_facts(
    wiki: &Value,
    section: &str,
    entry: &Value,
    subject: &str,
    known: &BTreeSet<String>,
    report: &mut Report,
) {
    let Some(facts) = entry.get("facts") else { return };
    let Some(facts) = facts.as_object() else {
        report.add(
            Severity::Error,
            "bad-fact",
            subject,
            "`facts` must be an object of field: value.",
        );
        return;
    };
    let fields = content::fields(wiki, section);
    for (key, value) in facts {
        let Some((_, kind)) = fields.iter().find(|(name, _)| name == key) else {
            let allowed: Vec<&str> = fields.iter().map(|(name, _)| *name).collect();
            report.add(
                Severity::Error,
                "unknown-fact",
                subject,
                if allowed.is_empty() {
                    format!("`{key}`: this category declares no fact fields.")
                } else {
                    format!(
                        "`{key}` is not a field of this category. Fields: {}.",
                        allowed.join(", ")
                    )
                },
            );
            continue;
        };
        let fits = match (*kind, value) {
            (_, Value::Null)
            | ("text", Value::String(_))
            | ("number", Value::Number(_))
            | ("boolean", Value::Bool(_)) => true,
            ("list", Value::Array(items)) => items.iter().all(Value::is_string),
            ("entry", Value::String(link)) => {
                if !link.is_empty() && !known.contains(link) {
                    report.add(
                        Severity::Error,
                        "broken-link",
                        subject,
                        format!("Fact `{key}` points at `{link}`, which does not exist."),
                    );
                }
                true
            }
            _ => false,
        };
        if !fits {
            let expected = match *kind {
                "number" => "a number",
                "boolean" => "true or false",
                "list" => "a list of text values",
                "entry" => "an entry reference such as \"locations/vice-city\"",
                _ => "text",
            };
            report.add(
                Severity::Error,
                "bad-fact",
                subject,
                format!("Fact `{key}` must be {expected}, but is {value}."),
            );
        }
    }
}

/// Optional map position of an entry: `x` and `y` from 0 to 1, and `pin`,
/// the pin category it is drawn in.
pub(super) fn check_pin(entry: &Value, subject: &str, report: &mut Report) {
    // `null` means "no position", the same as leaving the key out.
    let coordinate = |axis: &str| entry.get(axis).filter(|value| !value.is_null());
    let (x, y) = (coordinate("x"), coordinate("y"));
    if x.is_some() != y.is_some() {
        report.add(
            Severity::Error,
            "bad-coordinate",
            subject,
            "A map position needs both `x` and `y`.",
        );
    }
    for (axis, value) in [("x", x), ("y", y)] {
        let Some(value) = value else { continue };
        if !value.as_f64().is_some_and(|v| (0.0..=1.0).contains(&v)) {
            report.add(
                Severity::Error,
                "bad-coordinate",
                subject,
                format!("`{axis}` must be a number from 0 to 1."),
            );
        }
    }
    if entry
        .get("pin")
        .is_some_and(|pin| pin.as_str().is_none_or(str::is_empty))
    {
        report.add(
            Severity::Error,
            "bad-pin",
            subject,
            "`pin` must be the key of a map pin category.",
        );
    }
}

/// Collectible types (`facts.type`) that differ only in capitals. The tracker groups by the exact
/// spelling, so a split type shows twice and hides the guides' total for that type.
pub(super) fn check_type_spellings(wiki: &Value, report: &mut Report) {
    let mut spellings: std::collections::BTreeMap<String, BTreeSet<&str>> = std::collections::BTreeMap::new();
    for entry in content::entries(wiki, "collectibles") {
        if let Some(kind) = entry.pointer("/facts/type").and_then(Value::as_str) {
            spellings.entry(kind.to_lowercase()).or_default().insert(kind);
        }
    }
    for forms in spellings.values().filter(|forms| forms.len() > 1) {
        let forms: Vec<&str> = forms.iter().copied().collect();
        report.add(
            Severity::Warning,
            "type-spelling",
            format!("collectibles/type/{}", forms[0]),
            format!(
                "One collectible type is spelt {}; use one spelling.",
                forms
                    .iter()
                    .map(|f| format!("\"{f}\""))
                    .collect::<Vec<_>>()
                    .join(" and ")
            ),
        );
    }
}
