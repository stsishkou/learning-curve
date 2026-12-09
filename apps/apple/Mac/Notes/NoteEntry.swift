import AppKit
import FocusKit
import Observation

/// One line on its way to a session's note: the section it goes under and its text. The server places it.
@Observable @MainActor
final class NoteEntry {
    let session: FocusSession
    var section: NoteSection = .done
    var text = ""
    private(set) var sending = false
    private(set) var problem: String?
    /// The note as the server holds it, shown as its Markdown text; empty before its first line
    private(set) var current = ""
    @ObservationIgnored private let read: () async throws -> SessionNoteView
    @ObservationIgnored private let send: (NoteAppend) async throws -> Void

    init(
        session: FocusSession,
        read: @escaping () async throws -> SessionNoteView,
        send: @escaping (NoteAppend) async throws -> Void
    ) {
        self.session = session
        self.read = read
        self.send = send
    }

    /// Reads the note to show above the line; one that cannot be read shows nothing, and a line can still be sent.
    func load() async {
        current = (try? await read())?.note?.markdown ?? ""
    }

    private var line: String { text.trimmingCharacters(in: .whitespacesAndNewlines) }

    var canAdd: Bool { !sending && !line.isEmpty }

    /// The web address on the clipboard, as a browser's address bar copies it, goes in as a Resources line.
    func pasteLink() {
        guard let url = ClipboardLink.parse(NSPasteboard.general.string(forType: .string) ?? "") else {
            NSSound.beep()
            return
        }
        text = url.absoluteString
        section = .resources
    }

    /// Sends the line; true once the server stored it.
    func add() async -> Bool {
        guard canAdd else { return false }
        sending = true
        problem = nil
        defer { sending = false }
        let locale = NoteAppend.locale(of: Bundle.main.preferredLocalizations.first)
        do {
            try await send(NoteAppend(uid: session.uid, section: section, text: line, locale: locale))
            text = ""
            return true
        } catch {
            problem = String(localized: "Not added: \(error.localizedDescription)")
            return false
        }
    }
}
