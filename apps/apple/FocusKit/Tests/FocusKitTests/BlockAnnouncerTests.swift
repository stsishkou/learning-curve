import Testing

@testable import FocusKit

@Suite struct BlockAnnouncerTests {
    private func work(over: Bool) -> Reading {
        Reading(elapsed: 0, running: true, kind: .work, fraction: over ? 1 : 0.5, remaining: over ? 0 : 10, over: over)
    }

    private func rest(over: Bool) -> Reading {
        Reading(elapsed: 0, running: false, kind: .rest, fraction: over ? 1 : 0.5, remaining: over ? 0 : 10, over: over)
    }

    @Test func blockEndIsAnnouncedOncePerKey() {
        var announcer = BlockAnnouncer()
        #expect(announcer.due(work(over: false), key: "a:work:0") == nil)
        #expect(announcer.due(work(over: true), key: "a:work:0") == .workOver)
        #expect(announcer.due(work(over: true), key: "a:work:0") == nil)
    }

    @Test func anEndFoundAtLaunchIsNotAnnounced() {
        var announcer = BlockAnnouncer()
        #expect(announcer.due(work(over: true), key: "a:work:0") == nil)
    }

    @Test func aNewBlockThatIsAlreadyOverIsNotAnnounced() {
        var announcer = BlockAnnouncer()
        #expect(announcer.due(work(over: false), key: "a:work:0") == nil)
        #expect(announcer.due(work(over: true), key: "a:work:1500000") == nil)
    }

    @Test func aBreakThatRunsOutIsAnnounced() {
        var announcer = BlockAnnouncer()
        #expect(announcer.due(rest(over: false), key: "a:rest:9") == nil)
        #expect(announcer.due(rest(over: true), key: "a:rest:9") == .restOver)
    }

    @Test func nothingTimedForgetsTheBlock() {
        var announcer = BlockAnnouncer()
        #expect(announcer.due(work(over: false), key: "a:work:0") == nil)
        #expect(announcer.due(.idle, key: nil) == nil)
        #expect(announcer.due(work(over: true), key: "a:work:0") == nil)
    }
}
