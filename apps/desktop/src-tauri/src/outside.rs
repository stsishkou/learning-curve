use url::Url;

/// Whether `url` leaves both the planner at `address` and the app's own pages.
pub fn is_outside(url: &str, address: &str) -> bool {
    let (Ok(url), Ok(address)) = (Url::parse(url), Url::parse(address)) else {
        return true;
    };
    let own = matches!(url.scheme(), "tauri" | "about") || url.host_str() == Some("tauri.localhost");
    !own && url.origin() != address.origin()
}

#[cfg(test)]
mod tests {
    use super::*;

    const LOCAL: &str = "http://localhost:3000";

    #[test]
    fn the_planner_and_the_apps_own_page_stay() {
        assert!(!is_outside("http://localhost:3000/focus?x=1", LOCAL));
        assert!(!is_outside("http://LOCALHOST:3000/", LOCAL));
        assert!(!is_outside("tauri://localhost/index.html?to=x", LOCAL));
        assert!(!is_outside("http://tauri.localhost/index.html", LOCAL));
        assert!(!is_outside("about:blank", LOCAL));
        assert!(!is_outside("https://plan.example.com/x", "https://plan.example.com"));
        assert!(!is_outside(
            "https://plan.example.com:443/x",
            "https://plan.example.com"
        ));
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
            "not a url",
        ] {
            assert!(is_outside(url, LOCAL), "{url}");
        }
    }
}
