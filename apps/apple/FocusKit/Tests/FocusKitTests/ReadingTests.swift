import Testing

@testable import FocusKit

@Suite struct ReadingTests {
    @Test func readingOfIdle() throws {
        let idle: FocusSnapshot = try Fixtures.decode("snapshot-idle")
        let now = reading(idle, serverNow: idle.now)
        #expect(now.kind == nil)
        #expect(now.elapsed == 0)
        #expect(!now.running)
        #expect(!now.over)
    }

    @Test func readingOfRunningSnapshot() throws {
        let running: FocusSnapshot = try Fixtures.decode("snapshot-running")
        let now = reading(running, serverNow: running.now)
        // 2 min banked and 10 min since the start; the block began at 4 min and lasts 25
        #expect(now.elapsed == 720_000)
        #expect(now.running)
        #expect(now.kind == .work)
        #expect(now.remaining == 1_500_000 - 480_000)
        #expect(abs(now.fraction - 0.32) < 1e-9)
        #expect(!now.over)

        let later = reading(running, serverNow: running.now + 60_000)
        #expect(later.elapsed == 780_000)
    }

    @Test func workBlockOfARhythmRunsOut() throws {
        let running: FocusSnapshot = try Fixtures.decode("snapshot-running")
        let late = reading(running, serverNow: running.now + 30 * 60_000)
        #expect(late.over)
        #expect(late.remaining == 0)
        #expect(late.fraction == 1)
    }

    @Test func wholeSessionNeverRunsOut() throws {
        var running: FocusSnapshot = try Fixtures.decode("snapshot-running")
        running.state.rhythm.mode = .session
        let late = reading(running, serverNow: running.now + 30 * 60_000)
        #expect(!late.over)
        #expect(late.fraction == 1)
    }

    @Test func readingOfRest() throws {
        let resting: FocusSnapshot = try Fixtures.decode("snapshot-resting")
        let now = reading(resting, serverNow: resting.now)
        #expect(now.kind == .rest)
        #expect(!now.running)
        #expect(now.remaining == 180_000)
        #expect(abs(now.fraction - 0.4) < 1e-9)
        #expect(!now.over)

        let after = reading(resting, serverNow: resting.now + 200_000)
        #expect(after.remaining == 0)
        #expect(after.over)
    }

    @Test func blockOfNoLength() throws {
        var running: FocusSnapshot = try Fixtures.decode("snapshot-running")
        running.block?.length = 0
        #expect(reading(running, serverNow: running.now).fraction == 0)
    }
}
