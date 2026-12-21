import AppKit
import FocusKit
import Observation

/// What the whole app shares: the settings, the stopwatch of the server they name, and the beat that redraws time.
@Observable @MainActor
final class AppModel {
    static let shared = AppModel()

    let settings = AppSettings()
    let cling = ClingState()
    private(set) var focus: FocusModel
    /// Moves once a second: a view that reads it is drawn again with the time
    private(set) var tick = 0
    /// A link asked for the timer: it shows even with nothing timed, until it is hidden
    var summoned = false

    @ObservationIgnored private var connected: URL
    @ObservationIgnored private var following: Task<Void, Never>?
    @ObservationIgnored private var background: [Task<Void, Never>] = []
    @ObservationIgnored private var announcer = BlockAnnouncer()
    @ObservationIgnored private let alerts = BlockAlerts()
    @ObservationIgnored private lazy var panel = FloatingPanelController(model: self)
    @ObservationIgnored private lazy var status = StatusItemController(model: self)
    @ObservationIgnored private lazy var mark = MarkPanelController(model: self)
    @ObservationIgnored private let hotKey = GlobalHotKey(.timer)
    @ObservationIgnored private let noteKey = GlobalHotKey(.note)
    @ObservationIgnored private lazy var notePanel = NotePanelController(model: self)
    @ObservationIgnored private lazy var awake = AwakeOnPower(settings: settings)

    private init() {
        connected = settings.base
        focus = AppModel.stopwatch(at: settings.base)
    }

    private static func stopwatch(at base: URL) -> FocusModel {
        FocusModel(transport: FocusClient(base: base, token: { DeviceToken.read() }))
    }

    func start() {
        guard background.isEmpty else { return }
        follow()
        panel.follow()
        status.follow()
        mark.follow()
        followHotKey()
        followNoteKey()
        awake.follow()
        FrontApp.shared.follow()
        alerts.answer = { [weak self] in self?.answer($0) }
        alerts.listen()
        background = [
            Task { [weak self] in
                while !Task.isCancelled {
                    try? await Task.sleep(for: .seconds(1))
                    self?.beat()
                }
            },
            // The stream may have died quietly while the Mac slept or the app sat behind others.
            Task { [weak self] in
                let woke = NSWorkspace.shared.notificationCenter
                    .notifications(named: NSWorkspace.didWakeNotification).map { _ in () }
                for await _ in woke { await self?.focus.refresh() }
            },
            Task { [weak self] in
                let active = NotificationCenter.default
                    .notifications(named: NSApplication.didBecomeActiveNotification).map { _ in () }
                for await _ in active { await self?.focus.refresh() }
            },
        ]
        #if DEBUG
        if let pictures = Snapshots.followIfAsked(self) { background.append(pictures) }
        #endif
    }

    /// Follows the server the settings name now, when it is another than before.
    func connect() {
        let base = settings.base
        guard base != connected else { return }
        connected = base
        following?.cancel()
        focus = AppModel.stopwatch(at: base)
        announcer = BlockAnnouncer()
        follow()
    }

    func press(_ press: FocusPress) {
        // A session taken up again is meant to be worked on now: the timer comes back even if it was closed.
        if case .reopen = press {
            settings.floating = true
            summoned = true
        }
        let model = focus
        Task { await model.press(press) }
    }

    /// The session the stopwatch holds, or the one the page would time now
    var session: FocusSession? {
        guard let snapshot = focus.snapshot else { return nil }
        let uid = snapshot.state.watch?.uid ?? snapshot.current
        return snapshot.queue.first { $0.uid == uid }
    }

    /// What one press does now, as the floating timer's first button would: pause what runs, otherwise start the
    /// session of the moment, go on with it or end its break.
    var mainPress: FocusPress? {
        guard let session, let reading = focus.reading() else { return nil }
        let timed = focus.snapshot?.state.watch != nil
        return timed && reading.kind != .rest && reading.running ? .pause : .start(uid: session.uid)
    }

    /// A run of work is on the stopwatch, long enough to log
    var canFinish: Bool {
        guard focus.snapshot?.state.watch != nil, let reading = focus.reading() else { return false }
        return reading.kind != .rest && reading.elapsed >= 1000
    }

    func open(_ url: URL) {
        guard FocusLink.opens(url) else { return }
        settings.floating = true
        summoned = true
        let (model, uid) = (focus, FocusLink.session(from: url))
        Task { await model.open(session: uid) }
    }

    private func answer(_ answer: BlockAnswer) {
        switch answer {
        case .takeBreak: press(.takeBreak)
        case .later: press(.skip)
        case .finish: press(.finish(nil))
        case .work: if let session { press(.start(uid: session.uid)) }
        }
    }

    private func followHotKey() {
        let wanted = withObservationTracking {
            settings.hotKey
        } onChange: { [weak self] in
            Task { @MainActor in self?.followHotKey() }
        }
        if wanted {
            hotKey.register { [weak self] in
                guard let self, let press = mainPress else { return }
                self.press(press)
            }
        } else {
            hotKey.unregister()
        }
    }

    /// The server's notes, at the address the settings name now
    private var notes: NotesClient { NotesClient(base: settings.base, token: { DeviceToken.read() }) }

    /// Opens the panel for a line of `session`'s note, or of the session timed or due now.
    func addNote(for session: FocusSession? = nil) {
        guard let session = session ?? self.session else {
            NSSound.beep()
            return
        }
        notePanel.show(session)
    }

    /// The note of the session `uid` belongs to, as the server holds it
    func note(of uid: String) async throws -> SessionNoteView {
        try await notes.note(of: uid)
    }

    /// Adds one line as it is; the server puts it where it goes in the note.
    func append(_ line: NoteAppend) async throws {
        _ = try await notes.append(line)
    }

    /// Adds one line to the note of the session timed or due now and answers that session's title. Started by
    /// Shortcuts before the first snapshot came, it reads one first.
    func appendNow(_ section: NoteSection, _ text: String, title: String? = nil) async throws -> String {
        if focus.snapshot == nil { await focus.refresh() }
        guard let session else { throw NoteIntentError.noSession }
        let locale = NoteAppend.locale(of: Bundle.main.preferredLocalizations.first)
        try await append(NoteAppend(uid: session.uid, section: section, text: text, title: title, locale: locale))
        return session.title
    }

    private func followNoteKey() {
        let wanted = withObservationTracking {
            settings.noteHotKey
        } onChange: { [weak self] in
            Task { @MainActor in self?.followNoteKey() }
        }
        if wanted {
            noteKey.register { [weak self] in self?.addNote() }
        } else {
            noteKey.unregister()
        }
    }

    private func follow() {
        let model = focus
        following = Task { await model.run() }
    }

    private func beat() {
        tick &+= 1
        focus.tidy()
        mark.update()
        let reading = focus.reading() ?? .idle
        guard let announcement = announcer.due(reading, key: focus.snapshot?.block?.key) else { return }
        alerts.announce(announcement, sound: settings.sound)
    }
}
