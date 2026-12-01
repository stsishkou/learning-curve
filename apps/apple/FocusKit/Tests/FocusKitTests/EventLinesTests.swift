import Testing

@testable import FocusKit

@Suite struct EventLinesTests {
    @Test func yieldsAnEventOnABlankLine() {
        var lines = EventLines()
        #expect(lines.feed("event: focus\ndata: {\"a\":1}\n") == [])
        #expect(lines.feed("\n") == [ServerEvent(name: "focus", data: "{\"a\":1}")])
    }

    @Test func ignoresHeartbeats() {
        var lines = EventLines()
        #expect(lines.feed(": ping\n\n: ping\n\n") == [])
    }

    @Test func joinsDataLines() {
        var lines = EventLines()
        #expect(lines.feed("data: a\ndata: b\n\n") == [ServerEvent(name: "message", data: "a\nb")])
    }

    @Test func twoEventsInOneChunk() {
        var lines = EventLines()
        let events = lines.feed("event: focus\ndata: 1\n\nevent: focus\ndata: 2\n\n")
        #expect(events.map(\.data) == ["1", "2"])
    }

    @Test func anEventSplitAnywhere() {
        let whole = "event: focus\r\ndata: {\"имя\":\"я\"}\r\n\r\n"
        let bytes = Array(whole.utf8)
        for cut in 1..<bytes.count {
            var lines = EventLines()
            var events: [ServerEvent] = []
            for byte in bytes[..<cut] { if let event = lines.feed(byte) { events.append(event) } }
            for byte in bytes[cut...] { if let event = lines.feed(byte) { events.append(event) } }
            #expect(events == [ServerEvent(name: "focus", data: "{\"имя\":\"я\"}")], "cut at \(cut)")
        }
    }

    @Test func theNameDoesNotLeakIntoTheNextEvent() {
        var lines = EventLines()
        let events = lines.feed("event: focus\ndata: 1\n\ndata: 2\n\n")
        #expect(events.map(\.name) == ["focus", "message"])
    }
}
