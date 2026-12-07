import Foundation
import Testing

@testable import FocusKit

@MainActor @Suite struct FocusModelTests {
    let uid = "certs-015@learning-curve"
    let idle: FocusSnapshot
    let running: FocusSnapshot
    let resting: FocusSnapshot
    let reader: FocusSnapshot
    let fake = FakeTransport()
    let clock: TestClock

    init() throws {
        idle = try Fixtures.decode("snapshot-idle")
        running = try Fixtures.decode("snapshot-running")
        resting = try Fixtures.decode("snapshot-resting")
        reader = try Fixtures.decode("snapshot-reader")
        clock = TestClock(idle.now)
    }

    private func model(showing snapshot: FocusSnapshot, retry: Duration = .milliseconds(5)) async -> FocusModel {
        let clock = clock
        let model = FocusModel(transport: fake, retry: retry, clock: { clock.now })
        fake.serve(snapshot)
        await model.refresh()
        return model
    }

    @Test func startShowsAtOnceAndTheAnswerReplacesTheGuess() async throws {
        let model = await model(showing: idle)
        fake.hold()
        fake.answer(.reply(FocusReply(snapshot: running)))
        let press = Task { await model.press(.start(uid: uid)) }
        try await until("sent") { fake.sent.count == 1 }
        #expect(model.waiting)
        #expect(model.snapshot?.state.watch == FocusWatch(uid: uid, startedAt: idle.now, banked: 0, began: idle.now))
        #expect(fake.sent.first == FocusCommand(revision: 0, at: idle.now, press: .start(uid: uid)))
        fake.release()
        await press.value
        #expect(!model.waiting)
        #expect(model.snapshot == running)
    }

    @Test func theHealthLogsEveryExchangeTheNewestFirst() async throws {
        let model = await model(showing: idle)
        #expect(model.health.events.map(\.request) == ["GET /api/focus"])
        #expect(model.health.events.first?.result == "200")
        #expect(model.health.clockOffset == 0)

        fake.answer(.reply(FocusReply(snapshot: running)))
        await model.press(.start(uid: uid))
        fake.answer(.refused(status: 403, message: "Read-only"))
        fake.failSnapshot(with: FocusClientError.status(503))
        await model.press(.pause)

        let health = model.health
        #expect(health.events.map(\.request) == ["GET /api/focus", "POST pause", "POST start", "GET /api/focus"])
        #expect(health.events.map(\.result) == ["503", "403", "200", "200"])
        #expect(health.events.map(\.failed) == [true, true, false, false])
        #expect(health.requests == 4)
        #expect(health.failures == 2)
        #expect(health.updates == 1)
        #expect(health.lastFailure?.result == "503")
    }

    @Test func theHealthFollowsTheStreamAsItOpensAndDrops() async throws {
        let clock = clock
        let model = FocusModel(transport: fake, retry: .milliseconds(5), clock: { clock.now })
        let following = Task { await model.run() }
        try await until("opened") { fake.opened == 1 }
        #expect(!model.health.live)
        fake.push(idle)
        try await until("heard") { model.health.live }
        #expect(model.health.events.first?.result == "open")
        #expect(model.health.heardAt == idle.now)
        fake.drop()
        try await until("dropped") { !model.health.live }
        #expect(model.health.drops == 1)
        #expect(model.health.lastFailure?.request == "SSE /api/focus/events")
        following.cancel()
    }

    @Test func theHealthKeepsOnlyTheLatestExchanges() async throws {
        let model = await model(showing: idle)
        for _ in 0..<20 {
            fake.serve(idle)
            await model.refresh()
        }
        #expect(model.health.events.count == 12)
        #expect(model.health.events.first?.id == 21)
    }

    @Test func conflictShowsWhatWon() async throws {
        let model = await model(showing: idle)
        fake.answer(.conflict(resting))
        await model.press(.start(uid: uid))
        #expect(model.snapshot == resting)
        #expect(model.notice == .changedElsewhere)
        #expect(!model.waiting)
        try await Task.sleep(for: .milliseconds(30))
        #expect(fake.sent.count == 1)
    }

    @Test func refusalDropsThePress() async throws {
        let model = await model(showing: idle)
        fake.answer(.refused(status: 403, message: "Read-only"))
        fake.serve(idle)
        await model.press(.start(uid: uid))
        #expect(model.notice == .refused("Read-only"))
        #expect(model.snapshot?.state.watch == nil)
        #expect(!model.waiting)
        try await Task.sleep(for: .milliseconds(30))
        #expect(fake.sent.count == 1)
    }

    @Test func secondPressWhileWaitingIsIgnored() async throws {
        let model = await model(showing: idle)
        fake.hold()
        fake.answer(.reply(FocusReply(snapshot: running)))
        let press = Task { await model.press(.start(uid: uid)) }
        try await until("sent") { fake.sent.count == 1 }
        await model.press(.pause)
        #expect(fake.sent.count == 1)
        fake.release()
        await press.value
    }

    @Test func unreachableKeepsOnePressAndSendsItAgain() async throws {
        let model = await model(showing: idle, retry: .milliseconds(40))
        fake.failSend()
        await model.press(.start(uid: uid))
        #expect(model.offline)
        #expect(model.waiting)
        #expect(model.snapshot?.state.watch?.uid == uid)
        await model.press(.pause)
        #expect(fake.sent.count == 1)

        fake.answer(.reply(FocusReply(snapshot: running)))
        try await until("sent again") { fake.sent.count >= 2 && !model.waiting }
        #expect(fake.sent[0] == fake.sent[1])
        #expect(!model.offline)
        #expect(model.snapshot == running)
    }

    @Test func aKeptPressGoesOutWhenTheStreamSpeaks() async throws {
        let model = await model(showing: idle, retry: .seconds(30))
        let stream = Task { await model.run() }
        defer { stream.cancel() }
        try await until("stream") { fake.opened == 1 }
        fake.failSend()
        await model.press(.start(uid: uid))
        #expect(model.waiting)
        fake.answer(.reply(FocusReply(snapshot: running)))
        fake.push(idle)
        try await until("sent again") { fake.sent.count == 2 && !model.waiting }
        #expect(model.snapshot == running)
    }

    @Test func finishIsNotKept() async throws {
        let model = await model(showing: running)
        fake.failSend()
        await model.press(.finish(nil))
        // One request failing says nothing of the stream; what matters is that the finish must be pressed again.
        #expect(!model.offline)
        #expect(model.notice == .unsent)
        #expect(!model.waiting)
        try await Task.sleep(for: .milliseconds(40))
        #expect(fake.sent.count == 1)
    }

    @Test func readerCannotPress() async throws {
        let model = await model(showing: reader)
        await model.press(.start(uid: uid))
        #expect(fake.sent.isEmpty)
        #expect(!model.waiting)
    }

    @Test func nothingIsPressedBeforeTheFirstSnapshot() async throws {
        let clock = clock
        let model = FocusModel(transport: fake, clock: { clock.now })
        await model.press(.start(uid: uid))
        #expect(fake.sent.isEmpty)
        #expect(model.reading() == nil)
    }

    @Test func offsetFollowsTheServerClock() async throws {
        // This Mac's clock runs five minutes ahead of the server's.
        clock.advance(300_000)
        let model = await model(showing: running)
        #expect(model.reading()?.elapsed == 720_000)
        clock.advance(60_000)
        #expect(model.reading()?.elapsed == 780_000)
        #expect(model.serverNow == running.now + 60_000)
    }

    @Test func aPressIsStampedInWholeMilliseconds() async throws {
        clock.advance(0.532)
        let model = await model(showing: idle)
        clock.advance(10.25)
        fake.answer(.reply(FocusReply(snapshot: running)))
        await model.press(.start(uid: uid))
        #expect(fake.sent.first?.at == idle.now + 10)
    }

    @Test func streamDropMarksOfflineAndReconnects() async throws {
        let clock = clock
        let model = FocusModel(transport: fake, retry: .milliseconds(5), clock: { clock.now })
        let stream = Task { await model.run() }
        defer { stream.cancel() }
        try await until("first stream") { fake.opened == 1 }
        fake.push(idle)
        try await until("heard") { model.snapshot == idle }
        #expect(!model.offline)
        fake.drop()
        try await until("offline") { model.offline }
        #expect(model.snapshot == idle)
        try await until("second stream") { fake.opened == 2 }
        fake.push(running, stream: 1)
        try await until("heard again") { model.snapshot == running }
        #expect(!model.offline)
    }

    @Test func aStaleSnapshotDoesNotUndoAPressThatWaits() async throws {
        let model = await model(showing: idle, retry: .seconds(30))
        let stream = Task { await model.run() }
        defer { stream.cancel() }
        try await until("stream") { fake.opened == 1 }
        fake.hold()
        fake.answer(.reply(FocusReply(snapshot: running)))
        let press = Task { await model.press(.start(uid: uid)) }
        try await until("sent") { fake.sent.count == 1 }
        fake.push(idle)
        try await Task.sleep(for: .milliseconds(20))
        #expect(model.snapshot?.state.watch?.uid == uid)
        fake.release()
        await press.value
        #expect(model.snapshot == running)
    }

    @Test func longRunAsks() async throws {
        let model = await model(showing: running)
        var paused = running
        paused.state.revision = 4
        fake.answer(.reply(FocusReply(snapshot: paused, confirm: FocusConfirm(minutes: 180, overnight: false))))
        await model.press(.finish(nil))
        #expect(model.confirm == FocusConfirm(minutes: 180, overnight: false))
        #expect(model.finished == nil)

        var done = idle
        done.state.revision = 5
        let cleared = FocusWatch(uid: uid, startedAt: nil, banked: 10_800_000, began: 0)
        let finished = FocusFinished(uid: uid, minutes: 180, paused: 0, cleared: cleared)
        fake.answer(.reply(FocusReply(snapshot: done, finished: finished)))
        await model.press(.finish(.measured))
        #expect(model.confirm == nil)
        #expect(model.finished == finished)
        #expect(fake.sent.last == FocusCommand(revision: 4, at: idle.now, press: .finish(.measured)))
    }

    @Test func aNewPressClearsTheLastNotice() async throws {
        let model = await model(showing: idle)
        fake.answer(.conflict(resting))
        await model.press(.start(uid: uid))
        #expect(model.notice == .changedElsewhere)
        fake.answer(.reply(FocusReply(snapshot: running)))
        await model.press(.start(uid: uid))
        #expect(model.notice == nil)
    }

    @Test func aLinkThatComesBeforeTheFirstSnapshotIsKeptForIt() async throws {
        let clock = clock
        let model = FocusModel(transport: fake, clock: { clock.now })
        fake.answer(.reply(FocusReply(snapshot: running)))
        await model.open(session: uid)
        #expect(fake.sent.isEmpty)
        fake.serve(idle)
        await model.refresh()
        try await until("started") { fake.sent.count == 1 }
        #expect(fake.sent.first?.press == .start(uid: uid))
        fake.serve(idle)
        await model.refresh()
        try await Task.sleep(for: .milliseconds(20))
        #expect(fake.sent.count == 1)
    }

    @Test func aLinkToNothingKnownStartsNothing() async throws {
        let model = await model(showing: idle)
        await model.open(session: "gone")
        await model.open(session: nil)
        #expect(fake.sent.isEmpty)
    }

    @Test func aServerThatStartedOverIsBelieved() async throws {
        let clock = clock
        let model = FocusModel(transport: fake, retry: .milliseconds(5), clock: { clock.now })
        let stream = Task { await model.run() }
        defer { stream.cancel() }
        try await until("first stream") { fake.opened == 1 }
        fake.push(running)
        try await until("heard") { model.snapshot == running }
        fake.drop()
        try await until("second stream") { fake.opened == 2 }
        // Another planner on the same address, or its stopwatch file restored: the revision is lower.
        fake.push(idle, stream: 1)
        try await until("believed") { model.snapshot == idle }
    }

    @Test func anOlderSnapshotOnTheSameStreamIsStillIgnored() async throws {
        let model = await model(showing: running)
        let stream = Task { await model.run() }
        defer { stream.cancel() }
        try await until("stream") { fake.opened == 1 }
        fake.push(running)
        fake.push(idle)
        fake.push(running)
        try await Task.sleep(for: .milliseconds(30))
        #expect(model.snapshot == running)
    }

    @Test func whatWasSaidIsTakenBackAfterAWhile() async throws {
        let model = await model(showing: running)
        var done = idle
        done.state.revision = 4
        let cleared = FocusWatch(uid: uid, startedAt: nil, banked: 600_000, began: 0)
        fake.answer(.reply(FocusReply(snapshot: done, finished: FocusFinished(uid: uid, minutes: 10, paused: 0, cleared: cleared))))
        await model.press(.finish(nil))
        #expect(model.finished != nil)
        clock.advance(5_000)
        model.tidy()
        #expect(model.finished != nil)
        clock.advance(6_000)
        model.tidy()
        #expect(model.finished == nil)
    }

    @Test func aNewPressTakesBackWhatWasLogged() async throws {
        let model = await model(showing: running)
        var done = idle
        done.state.revision = 4
        let cleared = FocusWatch(uid: uid, startedAt: nil, banked: 600_000, began: 0)
        fake.answer(.reply(FocusReply(snapshot: done, finished: FocusFinished(uid: uid, minutes: 10, paused: 0, cleared: cleared))))
        await model.press(.finish(nil))
        fake.answer(.reply(FocusReply(snapshot: running)))
        await model.press(.start(uid: uid))
        #expect(model.finished == nil)
    }

    @Test func anAnswerThatCannotBeReadIsNotTakenForNoConnection() async throws {
        let model = await model(showing: idle, retry: .milliseconds(5))
        fake.failSend(with: FocusClientError.unreadable)
        fake.serve(idle)
        await model.press(.start(uid: uid))
        #expect(!model.offline)
        #expect(!model.waiting)
        #expect(model.notice == .unreadable)
        #expect(model.snapshot?.state.watch == nil)
        try await Task.sleep(for: .milliseconds(30))
        #expect(fake.sent.count == 1)

        fake.failSnapshot(with: FocusClientError.unreadable)
        await model.refresh()
        #expect(!model.offline)
        #expect(model.unreadable)
        fake.serve(idle)
        await model.refresh()
        #expect(!model.unreadable)
    }

    @Test func aKeptPressTheServerThenRefusesIsDropped() async throws {
        let model = await model(showing: idle, retry: .milliseconds(10))
        fake.failSend()
        await model.press(.start(uid: uid))
        #expect(model.waiting)
        fake.answer(.refused(status: 422, message: "That session is no longer open"))
        fake.serve(idle)
        try await until("refused") { !model.waiting }
        #expect(model.notice == .refused("That session is no longer open"))
        #expect(model.snapshot?.state.watch == nil)
        try await Task.sleep(for: .milliseconds(40))
        #expect(fake.sent.count == 2)
    }
}
