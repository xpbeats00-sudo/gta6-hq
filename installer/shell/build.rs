//! Gathers what the setup window carries inside its exe: its pages, the pictures and live
//! wallpapers, the notice, and the Inno Setup installer that does the real work.
use std::{env, fmt::Write as _, fs, path::Path};

fn main() {
    let here = Path::new(env!("CARGO_MANIFEST_DIR"));
    let repo = here.join("../..");
    let out = Path::new(&env::var("OUT_DIR").unwrap()).to_path_buf();
    let mut table = String::from("pub static ASSETS: &[(&str, &[u8])] = &[\n");
    let mut add = |name: &str, file: &Path| {
        println!("cargo:rerun-if-changed={}", file.display());
        writeln!(
            table,
            "    ({name:?}, include_bytes!({:?})),",
            file.canonicalize().unwrap()
        )
        .unwrap();
    };
    for name in ["index.html", "setup.css", "setup.js"] {
        add(name, &here.join("ui").join(name));
    }
    add("logo.png", &repo.join("images/gta6.png"));
    add("notice.txt", &here.join("../notice.txt"));
    // The film's moving shots: live wallpapers (the official artwork, gently moving).
    for name in ["gta-vi-canal-police-raid.mp4", "gta-vi-pier-showdown-jason-lucia.mp4"] {
        add(&format!("walls/{name}"), &repo.join("wallpapers").join(name));
    }
    // The backgrounds and the film's stills: the 1080p loading-screen set
    // (images/loading/, made by scripts/make_loading_art.py).
    let mut art: Vec<_> = fs::read_dir(repo.join("images/loading"))
        .unwrap()
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.extension().is_some_and(|x| x == "jpg"))
        .collect();
    art.sort();
    for picture in &art {
        add(
            &format!("art/{}", picture.file_name().unwrap().to_string_lossy()),
            picture,
        );
    }
    table.push_str("];\n");
    fs::write(out.join("assets.rs"), table).unwrap();

    // The installer it carries. scripts/package_release.py puts it in payload/ before building;
    // without it the window still builds, for working on its look, but cannot install.
    let payload = here.join("payload/core.exe");
    println!("cargo:rerun-if-changed={}", payload.display());
    let carried = if payload.exists() {
        payload
    } else {
        fs::write(out.join("empty"), b"").unwrap();
        out.join("empty")
    };
    fs::write(
        out.join("payload.rs"),
        format!(
            "pub static PAYLOAD: &[u8] = include_bytes!({:?});\n",
            carried.canonicalize().unwrap()
        ),
    )
    .unwrap();
    let files = fs::read_to_string(here.join("payload/files.txt")).unwrap_or_default();
    println!("cargo:rerun-if-changed={}", here.join("payload/files.txt").display());
    println!(
        "cargo:rustc-env=SETUP_FILE_COUNT={}",
        files.trim().parse::<u32>().unwrap_or(0)
    );

    // The version comes from the app's own Cargo.toml.
    let manifest = fs::read_to_string(repo.join("Cargo.toml")).unwrap();
    println!("cargo:rerun-if-changed={}", repo.join("Cargo.toml").display());
    let version = manifest
        .lines()
        .find_map(|l| l.strip_prefix("version = "))
        .unwrap_or("\"\"")
        .trim_matches('"');
    println!("cargo:rustc-env=APP_VERSION={version}");

    // The setup's own file details and manifest. This is the file people download, so Windows shows
    // these on its prompts and under Properties > Details; without them it was an anonymous program
    // (an icon and nothing else), which SmartScreen and antivirus guesswork treat as suspicious.
    // The resource file is written here so the version is the app's, from Cargo.toml.
    println!("cargo:rerun-if-changed=setup.manifest");
    let numbers: Vec<u16> = version
        .split(|c: char| !c.is_ascii_digit())
        .filter_map(|n| n.parse().ok())
        .chain(std::iter::repeat(0))
        .take(4)
        .collect();
    let quad = numbers.iter().map(u16::to_string).collect::<Vec<_>>().join(",");
    let icon = here.join("../gta6-hq.ico").canonicalize().unwrap();
    let manifest_file = here.join("setup.manifest").canonicalize().unwrap();
    let rc_path = |p: &Path| {
        p.display()
            .to_string()
            .trim_start_matches(r"\\?\")
            .replace('\\', "\\\\")
    };
    let rc = format!(
        r#"#pragma code_page(65001)
1 ICON "{icon}"
1 24 "{manifest}"
1 VERSIONINFO
FILEVERSION {quad}
PRODUCTVERSION {quad}
FILEOS 0x40004
FILETYPE 0x1
BEGIN
  BLOCK "StringFileInfo"
  BEGIN
    BLOCK "040904B0"
    BEGIN
      VALUE "CompanyName", "GTA 6 HQ (fan project)"
      VALUE "FileDescription", "GTA 6 HQ Setup - installs GTA 6 HQ, an unofficial Grand Theft Auto VI fan encyclopedia"
      VALUE "FileVersion", "{version}"
      VALUE "InternalName", "gta6-hq-setup"
      VALUE "LegalCopyright", "Unofficial fan project. Not affiliated with Rockstar Games or Take-Two Interactive."
      VALUE "OriginalFilename", "GTA6HQ-{version}-Setup.exe"
      VALUE "ProductName", "GTA 6 HQ"
      VALUE "ProductVersion", "{version}"
    END
  END
  BLOCK "VarFileInfo"
  BEGIN
    VALUE "Translation", 0x409, 1200
  END
END
"#,
        icon = rc_path(&icon),
        manifest = rc_path(&manifest_file),
    );
    let generated = out.join("setup.rc");
    fs::write(&generated, rc).unwrap();
    embed_resource::compile(&generated, embed_resource::NONE)
        .manifest_optional()
        .unwrap();
}
