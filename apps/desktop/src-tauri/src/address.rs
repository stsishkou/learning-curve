use url::Url;

pub const LOCAL: &str = "http://localhost:3000";

/// The address a build may carry, without a trailing slash, or the sentence the build fails with.
///
/// A local build defaults to the planner on this machine and may use plain http for it; any other
/// build must name an https address. An address is an origin: no path, query, fragment or user.
pub fn checked(given: Option<&str>, local: bool) -> Result<String, String> {
    let text = match given.map(str::trim) {
        Some(text) => text,
        None if local => LOCAL,
        None => return Err("LC_DESKTOP_URL is not set: name the deployed planner's https address".to_string()),
    };
    let refused = |why: &str| Err(format!("LC_DESKTOP_URL \"{text}\" {why}"));
    let Ok(url) = Url::parse(text) else {
        return refused("is not an address");
    };
    let Some(host) = url.host_str().filter(|host| !host.is_empty()) else {
        return refused("has no host");
    };
    if !url.username().is_empty() || url.password().is_some() {
        return refused("must not carry a user or a password");
    }
    if url.path() != "/" || url.query().is_some() || url.fragment().is_some() {
        return refused("must be an address alone, with no path, query or fragment");
    }
    let this_machine = host == "localhost" || host == "127.0.0.1";
    match url.scheme() {
        "https" => {}
        "http" if local && this_machine => {}
        "http" if local => return refused("may be http only for localhost"),
        _ => return refused("must be an https address"),
    }
    Ok(url.origin().ascii_serialization())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_local_build_defaults_to_the_local_planner() {
        assert_eq!(checked(None, true).unwrap(), "http://localhost:3000");
    }

    #[test]
    fn a_production_build_needs_an_address() {
        assert!(checked(None, false).is_err());
    }

    #[test]
    fn a_production_build_refuses_http() {
        assert!(checked(Some("http://plan.example.com"), false).is_err());
        assert!(checked(Some("http://localhost:3000"), false).is_err());
    }

    #[test]
    fn a_trailing_slash_is_trimmed() {
        assert_eq!(
            checked(Some("https://plan.example.com/"), false).unwrap(),
            "https://plan.example.com"
        );
    }

    #[test]
    fn a_port_is_kept() {
        assert_eq!(
            checked(Some("https://plan.example.com:8443"), false).unwrap(),
            "https://plan.example.com:8443"
        );
    }

    #[test]
    fn a_path_a_query_and_user_info_are_refused() {
        for bad in [
            "https://plan.example.com/app",
            "https://plan.example.com/?a=1",
            "https://plan.example.com/#f",
            "https://u:p@plan.example.com",
            "https://",
            "plan.example.com",
            "",
        ] {
            assert!(checked(Some(bad), false).is_err(), "{bad}");
        }
    }

    #[test]
    fn local_http_is_only_for_this_machine() {
        assert!(checked(Some("http://127.0.0.1:3000"), true).is_ok());
        assert!(checked(Some("https://plan.example.com"), true).is_ok());
        assert!(checked(Some("http://localhost.evil.example"), true).is_err());
        assert!(checked(Some("http://192.168.1.5:3000"), true).is_err());
    }
}
