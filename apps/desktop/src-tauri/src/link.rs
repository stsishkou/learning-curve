use percent_encoding::{utf8_percent_encode, AsciiSet, NON_ALPHANUMERIC};
use url::Url;

pub const SCHEME: &str = "learningcurve-planner";

const HOST: &str = "open";
const LONGEST_EVENT: usize = 200;

/// What `encodeURIComponent` leaves alone, so the planner reads the value back as it was written.
const COMPONENT: &AsciiSet = &NON_ALPHANUMERIC.remove(b'-').remove(b'_').remove(b'.').remove(b'~');

/// What a link into the app asks to see.
#[derive(Debug, PartialEq, Eq)]
pub enum Link {
    Planner,
    Event(String),
}

/// A link of ours, or `None`. Only the `event` of its query is read: a link cannot name an address or a path.
pub fn parse(url: &str) -> Option<Link> {
    let url = Url::parse(url).ok()?;
    if url.scheme() != SCHEME || !url.host_str()?.eq_ignore_ascii_case(HOST) {
        return None;
    }
    let event = url
        .query_pairs()
        .find(|(name, _)| name == "event")
        .map(|(_, uid)| uid.into_owned());
    Some(match event {
        Some(uid) if !uid.is_empty() && uid.chars().count() <= LONGEST_EVENT => Link::Event(uid),
        _ => Link::Planner,
    })
}

/// The planner's page for `link` at `address`, which carries no trailing slash.
pub fn planner_url(address: &str, link: &Link) -> String {
    match link {
        Link::Planner => format!("{address}/"),
        Link::Event(uid) => format!("{address}/?event={}", utf8_percent_encode(uid, COMPONENT)),
    }
}

/// The app's own page, told which page of the planner to open once the server answers.
pub fn page_url(target: &str) -> String {
    format!("index.html?to={}", utf8_percent_encode(target, COMPONENT))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn open_shows_the_planner() {
        assert_eq!(parse("learningcurve-planner://open"), Some(Link::Planner));
    }

    #[test]
    fn an_event_is_read() {
        assert_eq!(
            parse("learningcurve-planner://open?event=u1"),
            Some(Link::Event("u1".to_string()))
        );
    }

    #[test]
    fn the_scheme_and_host_ignore_case() {
        assert_eq!(parse("LearningCurve-Planner://OPEN"), Some(Link::Planner));
    }

    #[test]
    fn nothing_else_in_a_link_is_read() {
        let link = parse(
            "learningcurve-planner://open/x/y?event=a&to=https%3A%2F%2Fevil.example&address=https://evil.example#f",
        )
        .unwrap();
        assert_eq!(
            planner_url("https://plan.example.com", &link),
            "https://plan.example.com/?event=a"
        );
    }

    #[test]
    fn other_links_are_not_ours() {
        for bad in [
            "learningcurve-planner://evil.example/x",
            "learningcurve-planner:open",
            "learningcurve://focus?session=u1",
            "https://plan.example.com",
            "",
        ] {
            assert_eq!(parse(bad), None, "{bad}");
        }
    }

    #[test]
    fn an_empty_or_huge_event_opens_the_planner() {
        assert_eq!(parse("learningcurve-planner://open?event="), Some(Link::Planner));
        let huge = format!("learningcurve-planner://open?event={}", "a".repeat(201));
        assert_eq!(parse(&huge), Some(Link::Planner));
        let longest = format!("learningcurve-planner://open?event={}", "a".repeat(200));
        assert_eq!(parse(&longest), Some(Link::Event("a".repeat(200))));
    }

    #[test]
    fn an_event_is_escaped_once() {
        let link = parse("learningcurve-planner://open?event=a%20b%26c%3Dd%23e").unwrap();
        assert_eq!(link, Link::Event("a b&c=d#e".to_string()));
        assert_eq!(
            planner_url("http://localhost:3000", &link),
            "http://localhost:3000/?event=a%20b%26c%3Dd%23e"
        );
        let lesson = parse("learningcurve-planner://open?event=%D1%83%D1%80%D0%BE%D0%BA").unwrap();
        assert_eq!(
            planner_url("http://localhost:3000", &lesson),
            "http://localhost:3000/?event=%D1%83%D1%80%D0%BE%D0%BA"
        );
    }

    #[test]
    fn the_planner_itself_is_the_front_page() {
        assert_eq!(
            planner_url("http://localhost:3000", &Link::Planner),
            "http://localhost:3000/"
        );
    }

    #[test]
    fn the_page_carries_the_target() {
        assert_eq!(
            page_url("http://localhost:3000/?event=a%20b"),
            "index.html?to=http%3A%2F%2Flocalhost%3A3000%2F%3Fevent%3Da%2520b"
        );
    }
}
