import Testing

@testable import FocusKit

@Suite struct TimeTextTests {
    @Test func clockText() {
        #expect(TimeText.clock(0) == "0:00")
        #expect(TimeText.clock(999) == "0:00")
        #expect(TimeText.clock(1_450_000) == "24:10")
        #expect(TimeText.clock(3_723_000) == "1:02:03")
        #expect(TimeText.clock(-5) == "0:00")
    }
}

@Suite struct ShownTimeTests {
    private func reading(_ kind: BlockKind?, elapsed: Double, remaining: Double) -> Reading {
        Reading(elapsed: elapsed, running: true, kind: kind, fraction: 0, remaining: remaining, over: false)
    }

    @Test func theFacesThatEmptyCountDownTheOthersUp() {
        let work = reading(.work, elapsed: 600_000, remaining: 900_000)
        #expect(work.shownTime(for: .ring) == 900_000)
        #expect(work.shownTime(for: .hourglass) == 900_000)
        #expect(work.shownTime(for: .tide) == 900_000)
        #expect(work.shownTime(for: .candle) == 900_000)
        #expect(work.shownTime(for: .sundown) == 900_000)
        #expect(work.shownTime(for: .fuse) == 900_000)
        #expect(work.shownTime(for: .grid) == 600_000)
        #expect(work.shownTime(for: .digits) == 600_000)
    }

    @Test func theWayCanBeSetForEveryFace() {
        let work = reading(.work, elapsed: 600_000, remaining: 900_000)
        #expect(work.shownTime(for: .digits, counting: .down) == 900_000)
        #expect(work.shownTime(for: .grid, counting: .down) == 900_000)
        #expect(work.shownTime(for: .ring, counting: .up) == 600_000)
        let late = reading(.work, elapsed: 4_000_000, remaining: 0)
        #expect(late.shownTime(for: .digits, counting: .down) == 4_000_000)
        let rest = reading(.rest, elapsed: 600_000, remaining: 120_000)
        #expect(rest.shownTime(for: .digits, counting: .up) == 120_000)
    }

    @Test func aBreakAlwaysCountsDown() {
        let rest = reading(.rest, elapsed: 600_000, remaining: 120_000)
        #expect(rest.shownTime(for: .grid) == 120_000)
        #expect(rest.shownTime(for: .ring) == 120_000)
    }

    @Test func pastTheBlockTheRingShowsTheStopwatch() {
        let late = reading(.work, elapsed: 4_000_000, remaining: 0)
        #expect(late.shownTime(for: .ring) == 4_000_000)
    }
}
