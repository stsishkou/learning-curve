import Foundation
import Testing

@testable import FocusKit

@Suite struct PlannerURLTests {
    private let base = ServerAddress.fallback

    private func text(event uid: String?, in place: PlannerPlace) -> String {
        PlannerURL.url(base: base, event: uid, in: place).absoluteString
    }

    @Test func theDesktopIsUsedOnlyWhileItRuns() {
        #expect(PlannerURL.place(desktopRunning: true) == .desktop)
        #expect(PlannerURL.place(desktopRunning: false) == .browser)
    }

    @Test func theBrowserGetsTheServersAddress() {
        #expect(text(event: nil, in: .browser) == "http://localhost:3000")
        #expect(text(event: "u1", in: .browser) == "http://localhost:3000?event=u1")
    }

    @Test func theDesktopLinkCarriesNoAddress() {
        #expect(text(event: nil, in: .desktop) == "learningcurve-planner://open")
        #expect(text(event: "u1", in: .desktop) == "learningcurve-planner://open?event=u1")
        #expect(!text(event: "u1", in: .desktop).contains("localhost"))
    }

    @Test func anEventIsEscaped() {
        let uid = "a b&c=d#e урок"
        for place in [PlannerPlace.browser, .desktop] {
            let url = PlannerURL.url(base: base, event: uid, in: place)
            let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems
            #expect(items == [URLQueryItem(name: "event", value: uid)])
            #expect(!url.absoluteString.contains(" "))
            #expect(url.fragment() == nil)
        }
    }

    @Test func anEmptyEventOpensThePlanner() {
        #expect(text(event: "", in: .desktop) == "learningcurve-planner://open")
        #expect(text(event: "", in: .browser) == "http://localhost:3000")
    }
}
