pub mod address;
pub mod link;
pub mod outside;

use link::Link;
use outside::Route;
use tauri::menu::{Menu, MenuItemBuilder, MenuItemKind, SubmenuBuilder};
use tauri::webview::NewWindowResponse;
use tauri::{AppHandle, Manager, RunEvent, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent};
use tauri_plugin_deep_link::DeepLinkExt;
use tauri_plugin_opener::OpenerExt;

const WINDOW: &str = "main";
const RELOAD: &str = "reload";

/// The planner's address, fixed by `build.rs` when the app was built.
pub fn built_in() -> &'static str {
    env!("LC_DESKTOP_ADDRESS")
}

/// A page of the app's own, as an address `navigate` can take.
fn own_page(page: &str) -> Option<Url> {
    Url::parse(outside::OWN_BASE).ok()?.join(page).ok()
}

/// Every way to the planner goes through the app's own page, which waits for the server to answer.
fn open(window: &WebviewWindow, target: &str) {
    if let Some(page) = own_page(&link::page_url(target)) {
        let _ = window.navigate(page);
    }
}

/// Brings the window forward, and onto `link` when there is one.
fn show(app: &AppHandle, link: Option<&Link>) {
    let Some(window) = app.get_webview_window(WINDOW) else {
        return;
    };
    let _ = window.show();
    let _ = window.unminimize();
    let _ = window.set_focus();
    if let Some(link) = link {
        open(&window, &link::planner_url(built_in(), link));
    }
}

fn reload(app: &AppHandle) {
    let Some(window) = app.get_webview_window(WINDOW) else {
        return;
    };
    let Ok(current) = window.url() else {
        return;
    };
    if outside::is_planner(current.as_str(), built_in()) {
        open(&window, current.as_str());
    } else if current.as_str().starts_with(outside::OWN_BASE) {
        let _ = window.navigate(current);
    } else {
        open(&window, &link::planner_url(built_in(), &Link::Planner));
    }
}

fn send_out(app: &AppHandle, url: &Url) {
    let _ = app.opener().open_url(url.as_str(), None::<&str>);
}

fn menu(app: &AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let menu = Menu::default(app)?;
    let reload = MenuItemBuilder::with_id(RELOAD, "Reload")
        .accelerator("CmdOrCtrl+R")
        .build(app)?;
    let view = menu.items()?.into_iter().find_map(|item| match item {
        MenuItemKind::Submenu(submenu) if submenu.text().is_ok_and(|text| text == "View") => Some(submenu),
        _ => None,
    });
    match view {
        Some(view) => view.prepend(&reload)?,
        None => menu.append(&SubmenuBuilder::new(app, "View").item(&reload).build()?)?,
    }
    Ok(menu)
}

fn window(app: &AppHandle, first: &Link) -> tauri::Result<()> {
    let start = link::page_url(&link::planner_url(built_in(), first));
    let on_navigation = app.clone();
    let on_new_window = app.clone();
    let window = WebviewWindowBuilder::new(app, WINDOW, WebviewUrl::App(start.into()))
        .title("Learning Curve")
        .inner_size(1280.0, 860.0)
        // Shown once the kept size and place are back, so it does not jump.
        .visible(false)
        .on_navigation(move |url| match outside::route(url.as_str(), built_in()) {
            Route::Stay => true,
            Route::Browser => {
                send_out(&on_navigation, url);
                false
            }
            Route::Drop => false,
        })
        // Without a handler the webview drops every download; with one it saves to Downloads under a free name.
        .on_download(|_, _| true)
        .on_new_window(move |url, _| {
            if outside::is_planner(url.as_str(), built_in()) {
                if let Some(window) = on_new_window.get_webview_window(WINDOW) {
                    let _ = window.navigate(url);
                }
            } else if outside::route(url.as_str(), built_in()) == Route::Browser {
                send_out(&on_new_window, &url);
            }
            NewWindowResponse::Deny
        })
        .build()?;

    let hidden = window.clone();
    window.on_window_event(move |event| {
        if let WindowEvent::CloseRequested { api, .. } = event {
            api.prevent_close();
            let _ = hidden.hide();
        }
    });
    window.show()
}

pub fn run() {
    let app = tauri::Builder::default()
        // First, as the plugin asks: a second start hands over to the running app before anything else loads.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show(app, None)))
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .menu(menu)
        .on_menu_event(|app, event| {
            if event.id() == RELOAD {
                reload(app);
            }
        })
        .setup(|app| {
            let handle = app.handle().clone();
            app.deep_link().on_open_url(move |event| {
                for url in event.urls() {
                    show(&handle, link::parse(url.as_str()).as_ref());
                }
            });
            let started_with = app.deep_link().get_current().ok().flatten().unwrap_or_default();
            let first = started_with
                .iter()
                .find_map(|url| link::parse(url.as_str()))
                .unwrap_or(Link::Planner);
            window(app.handle(), &first)?;
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("the desktop window could not start");

    app.run(|app, event| {
        #[cfg(target_os = "macos")]
        if let RunEvent::Reopen { .. } = event {
            show(app, None);
        }
        #[cfg(not(target_os = "macos"))]
        let _ = (app, event);
    });
}

#[cfg(test)]
mod tests {
    #[test]
    fn the_planners_page_is_granted_nothing() {
        let config: serde_json::Value = serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        assert_eq!(config["app"]["security"]["capabilities"], serde_json::json!([]));
        assert!(!include_str!("lib.rs").contains(concat!(".invoke_", "handler(")));
        // An empty list in the config means "every file in capabilities/", so the folder must not exist either.
        assert!(!std::path::Path::new(concat!(env!("CARGO_MANIFEST_DIR"), "/capabilities")).exists());
    }
}
