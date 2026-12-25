use url::Url;

/// Where the webview serves the app's own files.
#[cfg(any(windows, target_os = "android"))]
pub const OWN_BASE: &str = "http://tauri.localhost/";
#[cfg(not(any(windows, target_os = "android")))]
pub const OWN_BASE: &str = "tauri://localhost/";

/// What becomes of a page the window is asked to show.
#[derive(Debug, PartialEq, Eq)]
pub enum Route {
    /// The planner, or the app's own page: it loads in the window.
    Stay,
    /// Another site: the default browser opens it.
    Browser,
    /// Neither: nothing happens. The system would open a file, an app or a custom scheme without asking, which is
    /// more than the same page could do in a browser tab.
    Drop,
}

fn same_place(a: &Url, b: &Url) -> bool {
    a.scheme() == b.scheme() && a.host_str() == b.host_str() && a.port_or_known_default() == b.port_or_known_default()
}

/// Whether `url` is a page of the planner at `address`, and nothing else the window may hold.
pub fn is_planner(url: &str, address: &str) -> bool {
    let (Ok(url), Ok(address)) = (Url::parse(url), Url::parse(address)) else {
        return false;
    };
    matches!(url.scheme(), "http" | "https") && url.origin() == address.origin()
}

pub fn route(url: &str, address: &str) -> Route {
    let (Ok(url), Ok(address), Ok(own)) = (Url::parse(url), Url::parse(address), Url::parse(OWN_BASE)) else {
        return Route::Drop;
    };
    // A blob the planner made has the planner's origin; `about:` is a frame the planner filled itself.
    if same_place(&url, &own) || url.origin() == address.origin() || url.scheme() == "about" {
        return Route::Stay;
    }
    match url.scheme() {
        "http" | "https" | "mailto" => Route::Browser,
        _ => Route::Drop,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const LOCAL: &str = "http://localhost:3000";
    const OWN_PAGE: &str = OWN_BASE;

    #[test]
    fn the_planner_and_the_apps_own_page_stay() {
        for url in [
            "http://localhost:3000/focus?x=1",
            "http://LOCALHOST:3000/",
            "blob:http://localhost:3000/0b0c",
            "about:blank",
            "about:srcdoc",
        ] {
            assert_eq!(route(url, LOCAL), Route::Stay, "{url}");
        }
        assert_eq!(route(OWN_PAGE, LOCAL), Route::Stay);
        assert_eq!(
            route("https://plan.example.com/x", "https://plan.example.com"),
            Route::Stay
        );
        assert_eq!(
            route("https://plan.example.com:443/x", "https://plan.example.com"),
            Route::Stay
        );
    }

    #[test]
    fn another_port_scheme_or_host_goes_out() {
        for url in [
            "http://localhost:6006/",
            "https://localhost:3000/",
            "http://localhost.evil.example:3000/",
            "http://evil.example/?http://localhost:3000/",
            "http://localhost:3000@evil.example/",
            "https://www.skills.google/x",
            "mailto:a@b.c",
        ] {
            assert_eq!(route(url, LOCAL), Route::Browser, "{url}");
        }
    }

    #[test]
    fn only_web_and_mail_links_reach_the_browser() {
        for url in [
            "file:///Applications/Calculator.app",
            "data:text/html,<script>alert(1)</script>",
            "javascript:alert(1)",
            "ssh://host",
            "learningcurve://focus?session=u1",
            "learningcurve-planner://open",
            "blob:https://evil.example/0b0c",
            "tauri://evil.example/index.html",
            "not a url",
        ] {
            assert_eq!(route(url, LOCAL), Route::Drop, "{url}");
        }
    }

    #[test]
    fn a_name_that_looks_like_the_apps_own_page_is_another_site() {
        for url in ["http://tauri.localhost:6006/x", "https://tauri.localhost.evil.example/"] {
            assert_eq!(route(url, LOCAL), Route::Browser, "{url}");
        }
    }

    #[test]
    fn a_new_window_stays_only_for_the_planner() {
        assert!(is_planner("http://localhost:3000/focus", LOCAL));
        for url in [
            "about:blank",
            OWN_PAGE,
            "blob:http://localhost:3000/0b0c",
            "http://localhost:6006/",
        ] {
            assert!(!is_planner(url, LOCAL), "{url}");
        }
    }
}
