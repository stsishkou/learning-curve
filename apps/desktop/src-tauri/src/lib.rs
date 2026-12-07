pub mod address;

use tauri::{WebviewUrl, WebviewWindowBuilder};

/// The planner's address, fixed by `build.rs` when the app was built.
pub fn built_in() -> &'static str {
    env!("LC_DESKTOP_ADDRESS")
}

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("Learning Curve")
                .inner_size(1280.0, 860.0)
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("the desktop window could not start");
}
