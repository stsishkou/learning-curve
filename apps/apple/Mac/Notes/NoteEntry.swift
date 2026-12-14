import AppKit
import FocusKit
import Observation

/// One line on its way to a session's note: the section it goes under and its text. The server places it. The link
/// line beside it offers the front tab's link, or the clipboard's.
@Observable @MainActor
final class NoteEntry {
    let session: FocusSession
    /// The browser that was in front as the panel opened
    let browser: FrontBrowser?
    var section: NoteSection = .done
    var text = ""
    private(set) var sending = false
    private(set) var problem: String?
    /// The note as the server holds it, shown as its Markdown text; empty before its first line
    private(set) var current = ""
    /// What the link line offers
    private(set) var offer: LinkOffer
    /// The link line's link is in the note
    private(set) var linkAdded = false
    @ObservationIgnored private let read: () async throws -> SessionNoteView
    @ObservationIgnored private let send: (NoteAppend) async throws -> Void
    @ObservationIgnored private let links: LinkSources
    @ObservationIgnored private let finder: LinkFinder

    init(
        session: FocusSession,
        browser: FrontBrowser?,
        links: LinkSources = .live,
        read: @escaping () async throws -> SessionNoteView,
        send: @escaping (NoteAppend) async throws -> Void
    ) {
        self.session = session
        self.browser = browser
        self.links = links
        self.read = read
        self.send = send
        finder = LinkFinder(
            tab: browser.map { front in { ask in await links.tab(front.browser, ask) } },
            clipboardHasLink: links.clipboardHasLink
        )
        offer = finder.first
    }

    /// Reads the note to show above the line; one that cannot be read shows nothing, and a line can still be sent.
    func load() async {
        current = (try? await read())?.note?.markdown ?? ""
    }

    /// What the link line offers as the panel opens. macOS is not asked here: only Take the link asks.
    func loadLink() async {
        offer = await finder.opening()
    }

    /// macOS asks the person, once per browser, whether this app may read the browser's tab.
    func takeLink() async {
        offer = .looking
        offer = await finder.taking()
    }

    private var line: String { text.trimmingCharacters(in: .whitespacesAndNewlines) }

    var canAdd: Bool { !sending && !line.isEmpty }

    /// A line is typed: adding the link keeps the panel open for it.
    var hasLine: Bool { !line.isEmpty }

    var canAddLink: Bool {
        switch offer {
        case .tab, .clipboard: !sending && !linkAdded
        case .none, .looking, .ask, .refused: false
        }
    }

    /// Sends the line; true once the server stored it.
    func add() async -> Bool {
        guard canAdd else { return false }
        let sent = await post(NoteAppend(uid: session.uid, section: section, text: line, locale: locale))
        if sent { text = "" }
        return sent
    }

    /// Sends the link line's link under Resources, with the tab's title; true once the server stored it. The
    /// clipboard is read only now, on the person's press.
    func addLink() async -> Bool {
        guard canAddLink else { return false }
        var link: (url: URL, title: String?)?
        switch offer {
        case .tab(let tab): link = (tab.url, tab.title)
        case .clipboard: link = links.clipboard().map { ($0, nil) }
        case .none, .looking, .ask, .refused: link = nil
        }
        guard let link else {
            problem = String(localized: "The clipboard holds no web address.")
            NSSound.beep()
            return false
        }
        let line = NoteAppend(
            uid: session.uid, section: .resources, text: link.url.absoluteString, title: link.title, locale: locale
        )
        linkAdded = await post(line)
        return linkAdded
    }

    private var locale: String? { NoteAppend.locale(of: Bundle.main.preferredLocalizations.first) }

    private func post(_ line: NoteAppend) async -> Bool {
        sending = true
        problem = nil
        defer { sending = false }
        do {
            try await send(line)
            return true
        } catch {
            problem = String(localized: "Not added: \(error.localizedDescription)")
            return false
        }
    }
}
