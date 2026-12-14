import Foundation
import Testing

@testable import FocusKit

@Suite struct FrontTabTests {
    @Test func safariAndTheChromiumBrowsersAreKnownAndFirefoxIsNot() {
        #expect(Browser(bundleID: "com.apple.Safari")?.dialect == .safari)
        #expect(Browser(bundleID: "com.apple.SafariTechnologyPreview")?.dialect == .safari)
        for chromium in [
            "com.google.Chrome", "com.google.Chrome.beta", "com.google.Chrome.dev", "com.google.Chrome.canary",
            "company.thebrowser.Browser", "com.microsoft.edgemac", "com.microsoft.edgemac.Beta",
            "com.microsoft.edgemac.Dev", "com.microsoft.edgemac.Canary", "com.brave.Browser", "com.brave.Browser.beta",
            "com.brave.Browser.nightly", "org.chromium.Chromium", "com.vivaldi.Vivaldi",
        ] {
            #expect(Browser(bundleID: chromium)?.dialect == .chromium, "\(chromium)")
        }
        #expect(Browser(bundleID: "org.mozilla.firefox") == nil)
        #expect(Browser(bundleID: "org.mozilla.nightly") == nil)
        #expect(Browser(bundleID: "com.apple.finder") == nil)
    }

    @Test func eachDialectAsksForItsOwnTermsAndGivesUpAfterThreeSeconds() {
        let safari = Browser(bundleID: "com.apple.Safari")?.script ?? ""
        #expect(safari.contains(#"tell application id "com.apple.Safari""#))
        #expect(safari.contains("current tab of front window"))
        #expect(safari.contains("name of"))
        #expect(safari.contains("with timeout of 3 seconds"))
        let edge = Browser(bundleID: "com.microsoft.edgemac")?.script ?? ""
        #expect(edge.contains(#"tell application id "com.microsoft.edgemac""#))
        #expect(edge.contains("active tab of front window"))
        #expect(edge.contains("title of"))
        #expect(edge.contains("with timeout of 3 seconds"))
    }

    @Test func aTabIsAWebPageWithAHost() {
        #expect(BrowserTab(url: "https://google.github.io/adk-docs/tools/", title: "Function tools") != nil)
        #expect(BrowserTab(url: "about:blank", title: "") == nil)
        #expect(BrowserTab(url: "chrome://newtab/", title: "New Tab") == nil)
        #expect(BrowserTab(url: "file:///Users/me/a.html", title: "a") == nil)
        #expect(BrowserTab(url: "favorites://", title: "Favorites") == nil)
        #expect(BrowserTab(url: nil, title: "No page") == nil)
        #expect(BrowserTab(url: "https://example.com", title: nil)?.title == nil)
        #expect(BrowserTab(url: "https://example.com", title: "  ")?.title == nil)
    }

    @Test func aTabReadsAsItsTitleAndHost() {
        let tab = BrowserTab(url: "https://www.youtube.com/watch?v=1", title: " Agents, explained ")
        #expect(tab?.title == "Agents, explained")
        #expect(tab?.host == "youtube.com")
        #expect(tab?.caption == "Agents, explained — youtube.com")
        #expect(BrowserTab(url: "https://example.com/a/b", title: nil)?.caption == "example.com")
    }

    @Test func whatMacOSSaysAboutABrowserIsReadWithoutAsking() {
        #expect(Automation(status: 0) == .allowed)
        #expect(Automation(status: -1744) == .notAsked)
        #expect(Automation(status: -1743) == .refused)
        #expect(Automation(status: -600) == .unavailable)
        #expect(Automation(status: -50) == .unavailable)
        #expect(TabReading(.notAsked) == .notAsked)
        #expect(TabReading(.refused) == .refused)
        #expect(TabReading(.unavailable) == .nothing)
    }

    @Test func theScriptsAnswerIsATabOrWhyNot() {
        let tab = BrowserTab(url: "https://example.com/x", title: "X")
        #expect(TabReading(answer: ["https://example.com/x", "X"], error: nil) == tab.map(TabReading.tab))
        #expect(TabReading(answer: ["about:blank", ""], error: nil) == .nothing)
        #expect(TabReading(answer: [], error: nil) == .nothing)
        #expect(TabReading(answer: nil, error: -1743) == .refused)
        #expect(TabReading(answer: nil, error: -1744) == .notAsked)
        // No window, no such tab, the browser quit, or it did not answer in time
        for error in [-1728, -1719, -600, -609, -1712] {
            #expect(TabReading(answer: nil, error: error) == .nothing)
        }
    }
}
