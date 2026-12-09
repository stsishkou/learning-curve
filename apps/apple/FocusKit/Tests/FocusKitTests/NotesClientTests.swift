import Foundation
import Testing

@testable import FocusKit

@Suite struct NotesClientTests {
    @Test func theSharedFixturesDecode() throws {
        let view = try Fixtures.decodeNote("session", as: SessionNoteView.self)
        #expect(view.key == "hf-tools-2@learning-curve")
        #expect(view.note?.revision == 3)
        #expect(view.note?.markdown.contains("## Next") == true)
        #expect(try Fixtures.decodeNote("session-empty", as: SessionNoteView.self).note == nil)
        let lines = try Fixtures.decodeNote("appends", as: [NoteAppend].self)
        #expect(lines.map(\.section) == [.done, .resources, .next])
        #expect(lines[1].title == "Trainer")
    }

    @Test func onlyAWebAddressIsALink() {
        #expect(ClipboardLink.parse(" https://huggingface.co/docs\n")?.absoluteString == "https://huggingface.co/docs")
        #expect(ClipboardLink.parse("http://localhost:3000/") != nil)
        #expect(ClipboardLink.parse("ftp://example.com") == nil)
        #expect(ClipboardLink.parse("see https://example.com") == nil)
        #expect(ClipboardLink.parse("example.com") == nil)
        #expect(ClipboardLink.parse("") == nil)
    }

    @Test func headingsAreWrittenInTheAppsLanguageWhenTheNoteHasOne() {
        #expect(NoteAppend.locale(of: "ru") == "ru")
        #expect(NoteAppend.locale(of: "en-GB") == "en")
        #expect(NoteAppend.locale(of: "de") == nil)
        #expect(NoteAppend.locale(of: nil) == nil)
    }
}

/// The notes client's requests, in the suite that owns the stubbed network: one test at a time.
extension FocusClientTests {
    @Test func aLineIsPostedFlatWithoutTheFieldsItLacks() async throws {
        // The server answers the note as stored: the fixture's own.
        let view = try JSONSerialization.jsonObject(with: try Fixtures.noteData("session")) as? NSDictionary
        let note = try JSONSerialization.data(withJSONObject: try #require(view?["note"]))
        let answer = Data("{\"ok\":true,\"note\":\(String(decoding: note, as: UTF8.self))}".utf8)
        let session = StubProtocol.answering { _ in .init(body: answer) }
        let line = NoteAppend(uid: "hf-tools-2@learning-curve", section: .done, text: "ran the notebook")
        let saved = try await NotesClient(base: base, session: session, token: { "t0k" }).append(line)
        #expect(saved.revision == 3)
        let request = try #require(StubProtocol.requests.first)
        #expect(request.httpMethod == "POST")
        #expect(request.url?.path() == "/api/notes/append")
        #expect(request.value(forHTTPHeaderField: "Authorization") == "Bearer t0k")
        let sent = try JSONSerialization.jsonObject(with: try #require(StubProtocol.sentBodies.first)) as? NSDictionary
        #expect(sent == ["uid": "hf-tools-2@learning-curve", "section": "done", "text": "ran the notebook"])
    }

    @Test func theNoteOfASessionIsAskedByItsUid() async throws {
        let body = try Fixtures.noteData("session-empty")
        let session = StubProtocol.answering { _ in .init(body: body) }
        _ = try await NotesClient(base: base, session: session).note(of: "hf-tools-2@learning-curve")
        let request = try #require(StubProtocol.requests.first)
        #expect(request.url?.path() == "/api/notes/session")
        #expect(request.url?.query() == "uid=hf-tools-2@learning-curve")
    }

    @Test func aRefusalThrowsItsStatus() async throws {
        let session = StubProtocol.answering { _ in .init(status: 403) }
        let line = NoteAppend(uid: "x", section: .next, text: "y")
        await #expect(throws: FocusClientError.status(403)) {
            try await NotesClient(base: base, session: session).append(line)
        }
    }
}
