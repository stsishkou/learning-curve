import Foundation
import Testing

@testable import FocusKit

@Suite struct FocusLinkTests {
    private func session(_ text: String) -> String? {
        URL(string: text).flatMap(FocusLink.session(from:))
    }

    @Test func linkParsing() {
        #expect(session("learningcurve://focus?session=a%40b") == "a@b")
        #expect(session("LearningCurve://focus?session=certs-015%40learning-curve") == "certs-015@learning-curve")
        #expect(session("learningcurve://focus") == nil)
        #expect(session("learningcurve://focus?session=") == nil)
        #expect(session("learningcurve://other?session=a") == nil)
        #expect(session("https://focus?session=a") == nil)
    }

    @Test func aLinkThatOnlyBringsTheAppForward() {
        #expect(URL(string: "learningcurve://focus").map(FocusLink.opens(_:)) == true)
        #expect(URL(string: "learningcurve://other").map(FocusLink.opens(_:)) == false)
    }

    @Test func linkWriting() {
        #expect(FocusLink.url(session: "a@b")?.absoluteString == "learningcurve://focus?session=a@b")
        #expect(FocusLink.url(session: "a@b").flatMap(FocusLink.session(from:)) == "a@b")
        #expect(FocusLink.url(session: "a&b=c d").flatMap(FocusLink.session(from:)) == "a&b=c d")
    }
}

@Suite struct LinkPressTests {
    let uid = "certs-015@learning-curve"

    @Test func aLinkStartsAnOpenSessionWhenNothingRuns() throws {
        let idle: FocusSnapshot = try Fixtures.decode("snapshot-idle")
        #expect(FocusLink.press(for: uid, in: idle) == .start(uid: uid))
        #expect(FocusLink.press(for: "no-such", in: idle) == nil)
        #expect(FocusLink.press(for: nil, in: idle) == nil)
        #expect(FocusLink.press(for: uid, in: nil) == nil)
    }

    @Test func aLinkDoesNotTakeTheStopwatchFromARunningSession() throws {
        let running: FocusSnapshot = try Fixtures.decode("snapshot-running")
        let other = try #require(running.queue.dropFirst().first?.uid)
        #expect(FocusLink.press(for: other, in: running) == nil)
        #expect(FocusLink.press(for: uid, in: running) == nil)
    }

    @Test func aLinkResumesItsPausedSession() throws {
        var paused: FocusSnapshot = try Fixtures.decode("snapshot-running")
        paused.state.watch?.startedAt = nil
        #expect(FocusLink.press(for: uid, in: paused) == .start(uid: uid))
    }

    @Test func aReaderStartsNothing() throws {
        let reader: FocusSnapshot = try Fixtures.decode("snapshot-reader")
        #expect(FocusLink.press(for: uid, in: reader) == nil)
    }
}
