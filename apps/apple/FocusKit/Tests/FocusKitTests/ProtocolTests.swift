import Foundation
import Testing

@testable import FocusKit

@Suite struct ProtocolTests {
    @Test func decodesEverySnapshot() throws {
        let idle: FocusSnapshot = try Fixtures.decode("snapshot-idle")
        #expect(idle.state.watch == nil)
        #expect(idle.block == nil)
        #expect(idle.canCommand)
        #expect(idle.queue.first?.planned == 120)

        let running: FocusSnapshot = try Fixtures.decode("snapshot-running")
        #expect(running.state.watch?.startedAt == 1_796_203_800_000)
        #expect(running.block?.kind == .work)
        #expect(running.state.rhythm.mode == .short)

        let resting: FocusSnapshot = try Fixtures.decode("snapshot-resting")
        #expect(resting.block?.kind == .rest)
        #expect(resting.state.watch?.banked == 1_500_000)
        #expect(resting.block?.until == 1_796_204_580_000)

        let reader: FocusSnapshot = try Fixtures.decode("snapshot-reader")
        #expect(!reader.canCommand)
        #expect(reader.progress == nil)

        let counted: FocusSnapshot = try Fixtures.decode("snapshot-progress")
        #expect(counted.progress?.today == DayCount(planned: 180, done: 120, spent: 105, pulled: 0))
        #expect(counted.progress?.week.budget == 720)
        #expect(counted.progress?.dayLimit == nil)
        #expect(counted.progress?.pace == 0.85)
        #expect(counted.progress?.weeks == 2)
        #expect(counted.progress?.weekShare == 0.85)
        #expect(counted.progress?.days.count == 14)
        #expect(counted.progress?.days.last?.day == "2026-12-02")
        #expect(counted.away.isEmpty)

        let away: FocusSnapshot = try Fixtures.decode("snapshot-away")
        #expect(away.away == [
            AwayDay(day: "2026-12-02", kind: "vacation", name: "Горы", blocks: true),
            AwayDay(day: "2026-12-03", kind: "vacation", name: "Горы", blocks: true),
        ])
    }

    @Test func aSessionCarriesItsOwnReminder() throws {
        let idle: FocusSnapshot = try Fixtures.decode("snapshot-idle")
        let plain = try #require(idle.queue.first)
        #expect(plain.reminder == nil)
        let row = try JSONSerialization.jsonObject(with: JSONEncoder().encode(plain)) as? [String: Any] ?? [:]
        for (written, read) in [("\"off\"", SessionReminder.off), ("15", .minutes(15)), ("0", .minutes(0))] {
            var fields = row
            fields["reminder"] = try JSONSerialization.jsonObject(with: Data(written.utf8), options: .fragmentsAllowed)
            let session = try JSONDecoder().decode(FocusSession.self, from: JSONSerialization.data(withJSONObject: fields))
            #expect(session.reminder == read)
            let again = try JSONDecoder().decode(FocusSession.self, from: JSONEncoder().encode(session))
            #expect(again == session)
        }
        var odd = row
        odd["reminder"] = "soon"
        #expect(throws: DecodingError.self) {
            try JSONDecoder().decode(FocusSession.self, from: JSONSerialization.data(withJSONObject: odd))
        }
    }

    @Test func commandsRoundTrip() throws {
        let originals = try Fixtures.objects("commands")
        let commands: [FocusCommand] = try Fixtures.decode("commands")
        #expect(originals.count == 14)
        #expect(commands[1].press == .take(uid: "certs-015@learning-curve"))
        #expect(commands.contains { $0.press == .postpone(uid: "certs-015@learning-curve", minutes: 10, push: false) })
        #expect(commands.contains { $0.press == .postpone(uid: "certs-015@learning-curve", minutes: 10, push: true) })
        #expect(commands.count == originals.count)
        for (command, original) in zip(commands, originals) {
            let written = try JSONSerialization.jsonObject(with: JSONEncoder().encode(command))
            #expect(written as? NSDictionary == original)
        }
    }

    @Test func nullsAreWritten() throws {
        let idle: FocusSnapshot = try Fixtures.decode("snapshot-idle")
        let text = String(decoding: try JSONEncoder().encode(idle.state), as: UTF8.self)
        #expect(text.contains("\"watch\":null"))
        #expect(text.contains("\"sitting\":null"))
    }

    @Test func replyDecodes() throws {
        let snapshot = String(decoding: try Fixtures.data("snapshot-idle"), as: UTF8.self)
        let body = """
            {"ok":true,"snapshot":\(snapshot),"confirm":{"minutes":180,"overnight":false}}
            """
        let reply = try JSONDecoder().decode(FocusReply.self, from: Data(body.utf8))
        #expect(reply.confirm == FocusConfirm(minutes: 180, overnight: false))
        #expect(reply.finished == nil)
    }
}
