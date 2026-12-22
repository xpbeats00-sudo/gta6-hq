//! GTA 6 HQ — an unofficial Grand Theft Auto VI fan encyclopedia.
//!
//! One executable: an embedded axum server (content, search, media catalogue,
//! map tiles) plus a native window that shows it.
//!
//!   gta6-hq                 open the app window
//!   gta6-hq --serve         run only the server (open it in any browser)
//!   gta6-hq --port 4600     pick the port (default: any free port)
//!   gta6-hq --validate      print the data integrity report and exit
//!   gta6-hq --template KEY  print an empty entry for a category (add --csv for a CSV header)
//!   gta6-hq --import FILE   add a JSON or CSV batch of entries (--dry-run, --update)

#![cfg_attr(all(not(debug_assertions), windows), windows_subsystem = "windows")]

mod backup;
mod content;
mod discord;
mod import;
mod mapshots;
mod media;
mod search;
mod server;
mod settings;
mod tiles;
mod update;
mod userdata;
mod validate;
mod window;

use std::path::{Path, PathBuf};

/// The name on the window and in messages. The Microsoft Store edition is built under its own.
pub const APP_NAME: &str = env!("APP_NAME");

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let has = |flag: &str| args.iter().any(|a| a == flag);
    let serve_only = has("--serve");
    let port = args
        .iter()
        .position(|a| a == "--port")
        .and_then(|i| args.get(i + 1))
        .and_then(|p| p.parse::<u16>().ok())
        .unwrap_or(if serve_only { 4600 } else { 0 });

    let root = find_root().unwrap_or_else(|| {
        fail(&format!("{APP_NAME} could not find its files.\n\nKeep the program together with its ui, data, images and wallpapers folders, or set GTA6_HQ_ROOT to the folder that holds them."))
    });

    let value_of = |flag: &str| {
        args.iter()
            .position(|a| a == flag)
            .map(|i| args.get(i + 1).filter(|v| !v.starts_with("--")))
    };

    if has("--validate") {
        let report = validate::validate(&root);
        print!("{}", report.to_markdown());
        std::process::exit(i32::from(report.errors > 0));
    }
    if let Some(category) = value_of("--template") {
        let wiki = content::load_full(&root);
        let printed = match category {
            Some(category) if has("--csv") => import::template_csv(&wiki, category),
            Some(category) => import::template(&wiki, category).map(|entry| {
                format!(
                    "{entry:#}
"
                )
            }),
            None => Err(format!(
                "Usage: gta6-hq --template <category> [--csv]. Categories: {}.",
                content::sections(&wiki).join(", ")
            )),
        };
        match printed {
            Ok(text) => print!("{text}"),
            // On standard output, like every other answer from these commands: the
            // release build has no console, and a pipe only carries standard output.
            Err(error) => {
                println!("{error}");
                std::process::exit(1);
            }
        }
        return;
    }
    if let Some(file) = value_of("--import") {
        let Some(file) = file else {
            println!("Usage: gta6-hq --import <file.json|file.csv> [--dry-run] [--update]");
            std::process::exit(1);
        };
        let options = import::Options {
            dry_run: has("--dry-run"),
            update: has("--update"),
        };
        std::process::exit(import::run(&root, Path::new(file), options));
    }

    let runtime = tokio::runtime::Runtime::new().expect("start async runtime");
    // Loopback only: the app is never reachable from other machines.
    let listener = runtime
        .block_on(tokio::net::TcpListener::bind(("127.0.0.1", port)))
        .unwrap_or_else(|e| fail(&format!("{APP_NAME} could not start on 127.0.0.1:{port}.\n\n{e}")));
    let address = listener.local_addr().expect("local address");
    let url = format!("http://{address}/");
    // Discord Rich Presence belongs to the desktop app, not to server-only mode.
    let presence = if serve_only { None } else { discord::start(&root) };
    let app = server::router(server::AppState::new(root.clone(), address.port(), presence));

    if serve_only {
        println!("{APP_NAME} running at {url}");
        runtime
            .block_on(async { axum::serve(listener, app).await })
            .expect("server stopped");
        return;
    }

    runtime.spawn(async move {
        if let Err(e) = axum::serve(listener, app).await {
            eprintln!("server stopped: {e}");
        }
    });
    window::run(&url, &root);
}

/// Report a startup failure where the person will see it: the console, and
/// (release builds have no console) a message box.
fn fail(message: &str) -> ! {
    eprintln!("{message}");
    window::error_dialog(message);
    std::process::exit(1);
}

/// Where the app keeps what it downloads and what the web view stores (map tiles, the profile).
///
/// Normally `cache/` beside the app, as on Windows. On macOS the app is a bundle, which must
/// not be written into (and may be run from a read-only place), and on Linux the app may sit
/// somewhere read-only; then the user's own cache folder is used. `GTA6_HQ_CACHE` overrides both.
pub fn cache_dir(root: &Path) -> PathBuf {
    if let Some(explicit) = std::env::var_os("GTA6_HQ_CACHE").filter(|v| !v.is_empty()) {
        return PathBuf::from(explicit);
    }
    let beside = root.join("cache");
    if cfg!(windows) {
        // A copy installed from the Microsoft Store sits in a folder Windows keeps read-only;
        // then the cache goes to the user's own app data folder.
        if writable(&beside) {
            return beside;
        }
        return std::env::var_os("LOCALAPPDATA")
            .filter(|v| !v.is_empty())
            .map(|base| PathBuf::from(base).join(APP_NAME.replace(' ', "")).join("cache"))
            .unwrap_or(beside);
    }
    let in_bundle = root
        .components()
        .any(|part| part.as_os_str().to_string_lossy().ends_with(".app"));
    if !in_bundle && std::fs::create_dir_all(&beside).is_ok() {
        return beside;
    }
    let home = std::env::var_os("HOME").map(PathBuf::from);
    let user_cache = if cfg!(target_os = "macos") {
        home.map(|h| h.join("Library").join("Caches").join("GTA6HQ"))
    } else {
        std::env::var_os("XDG_CACHE_HOME")
            .filter(|v| !v.is_empty())
            .map(PathBuf::from)
            .or_else(|| home.map(|h| h.join(".cache")))
            .map(|c| c.join("gta6-hq"))
    };
    user_cache.unwrap_or(beside)
}

/// Whether files can be created in `folder` (creating it first if need be).
fn writable(folder: &Path) -> bool {
    if std::fs::create_dir_all(folder).is_err() {
        return false;
    }
    let probe = folder.join(".write-test");
    let ok = std::fs::write(&probe, b"").is_ok();
    let _ = std::fs::remove_file(&probe);
    ok
}

/// The app folder holds `ui/`, `data/`, `images/` and `wallpapers/`.
/// Look next to the executable and upwards (covers `target/release/`),
/// then the current directory. In a macOS bundle the folders are in
/// `Contents/Resources`, beside the `Contents/MacOS` the program is in.
fn find_root() -> Option<PathBuf> {
    let is_root = |p: &Path| p.join("ui").join("index.html").is_file();

    if let Ok(explicit) = std::env::var("GTA6_HQ_ROOT") {
        let p = PathBuf::from(explicit);
        if is_root(&p) {
            return Some(p);
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        for folder in exe.ancestors().skip(1) {
            if is_root(folder) {
                return Some(folder.to_path_buf());
            }
            let resources = folder.join("Resources");
            if is_root(&resources) {
                return Some(resources);
            }
        }
    }
    let cwd = std::env::current_dir().ok()?;
    cwd.ancestors().find(|p| is_root(p)).map(Path::to_path_buf)
}
