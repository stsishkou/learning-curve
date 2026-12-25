import Foundation
import Testing

@testable import FocusKit

@Suite struct LinkOfferTests {
    private let tab = BrowserTab(url: "https://google.github.io/adk-docs/", title: "ADK")

    @Test func aReadableTabIsOfferedFirst() throws {
        let tab = try #require(tab)
        #expect(LinkOffer.pick(.tab(tab), clipboardHasLink: true) == .tab(tab))
        #expect(LinkOffer.pick(.tab(tab), clipboardHasLink: false) == .tab(tab))
    }

    @Test func aBrowserNotAskedYetIsOfferedAsAQuestion() {
        #expect(LinkOffer.pick(.notAsked, clipboardHasLink: true) == .ask)
        #expect(LinkOffer.pick(.notAsked, clipboardHasLink: false) == .ask)
    }

    @Test func aRefusedBrowserSaysHowToAllowItAndTheClipboardStands() {
        #expect(LinkOffer.pick(.refused, clipboardHasLink: true) == .clipboard(refused: true))
        #expect(LinkOffer.pick(.refused, clipboardHasLink: false) == .refused)
    }

    @Test func withNoTabTheClipboardsLinkIsOffered() {
        #expect(LinkOffer.pick(.nothing, clipboardHasLink: true) == .clipboard(refused: false))
        #expect(LinkOffer.pick(nil, clipboardHasLink: true) == .clipboard(refused: false))
        #expect(LinkOffer.pick(.nothing, clipboardHasLink: false) == .none)
        #expect(LinkOffer.pick(nil, clipboardHasLink: false) == .none)
    }
}

@Suite struct LinkFinderTests {
    private let tab = BrowserTab(url: "https://example.com/tab", title: "The tab")

    @Test func openingThePanelNeverAsksOnlyTakeTheLinkDoes() async {
        var asked: [Bool] = []
        let finder = LinkFinder(tab: { ask in asked.append(ask); return .notAsked }, clipboardHasLink: { false })
        #expect(await finder.opening() == .ask)
        #expect(asked == [false])
        _ = await finder.taking()
        #expect(asked == [false, true])
    }

    @Test func theLineLooksForTheTabOnlyWhenABrowserWasInFront() async throws {
        let tab = try #require(tab)
        let browser = LinkFinder(tab: { _ in .tab(tab) }, clipboardHasLink: { true })
        #expect(browser.first == .looking)
        #expect(await browser.opening() == .tab(tab))
        let none = LinkFinder(tab: nil, clipboardHasLink: { true })
        #expect(none.first == .none)
        #expect(await none.opening() == .clipboard(refused: false))
    }
}

@Suite struct IntentLinkTests {
    private let given = URL(string: "https://example.com/given")
    private let copied = URL(string: "https://example.com/copied")
    private let tab = BrowserTab(url: "https://example.com/tab", title: "The tab")

    @Test func theGivenLinkThenTheTabThenTheClipboard() async {
        let first = await IntentLink.pick(given: given, title: nil, tab: { tab }, clipboard: { copied })
        #expect(first == given.map { PickedLink(url: $0, title: nil) })
        let second = await IntentLink.pick(given: nil, title: nil, tab: { tab }, clipboard: { copied })
        #expect(second == tab.map { PickedLink(url: $0.url, title: "The tab") })
        let third = await IntentLink.pick(given: nil, title: nil, tab: { nil }, clipboard: { copied })
        #expect(third == copied.map { PickedLink(url: $0, title: nil) })
        #expect(await IntentLink.pick(given: nil, title: nil, tab: { nil }, clipboard: { nil }) == nil)
    }

    @Test func aGivenTitleWinsOverTheTabs() async {
        let picked = await IntentLink.pick(given: nil, title: "Mine", tab: { tab }, clipboard: { nil })
        #expect(picked?.title == "Mine")
    }

    @Test func aGivenTitleIsCutAsATabsIs() async {
        let long = String(repeating: "x", count: 600)
        let picked = await IntentLink.pick(given: given, title: long, tab: { nil }, clipboard: { nil })
        #expect(picked?.title?.count == 201)
    }

    @Test func theTabIsNotAskedWhenALinkIsGivenNorTheClipboardReadWhenTheTabGaveOne() async {
        var asked = false
        var read = false
        _ = await IntentLink.pick(given: given, title: nil, tab: { asked = true; return tab }, clipboard: { read = true; return copied })
        #expect(!asked && !read)
        _ = await IntentLink.pick(given: nil, title: nil, tab: { tab }, clipboard: { read = true; return copied })
        #expect(!read)
    }
}
