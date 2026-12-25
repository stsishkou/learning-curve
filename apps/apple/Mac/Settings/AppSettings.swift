import FocusKit
import Foundation
import Observation

/// What this Mac alone decides. The rhythm is not here: it is the server's, the same on every screen.
@Observable @MainActor
final class AppSettings {
    @ObservationIgnored private let store: UserDefaults

    var address: String { didSet { store.set(address, forKey: Key.address) } }
    var face: FaceKind { didSet { store.set(face.rawValue, forKey: Key.face) } }
    /// Which way the time beside the face runs
    var counting: TimeCounting { didSet { store.set(counting.rawValue, forKey: Key.counting) } }
    /// The colour the floating timer wears at work
    var tint: TimerTint { didSet { store.set(tint.rawValue, forKey: Key.tint) } }
    var still: Bool { didSet { store.set(still, forKey: Key.still) } }
    var aboveFullScreen: Bool { didSet { store.set(aboveFullScreen, forKey: Key.aboveFullScreen) } }
    var sound: Bool { didSet { store.set(sound, forKey: Key.sound) } }
    /// The floating timer is shown while something is timed
    var floating: Bool { didSet { store.set(floating, forKey: Key.floating) } }
    /// The floating timer clings to the sides and corners of the screen
    var magicClinger: Bool { didSet { store.set(magicClinger, forKey: Key.magicClinger) } }
    var mode: MenuMode { didSet { store.set(mode.rawValue, forKey: Key.mode) } }
    /// The day, `YYYY-MM-DD`, on which rest was chosen over more work: that day the offer of more stays folded
    var rested: String { didSet { store.set(rested, forKey: Key.rested) } }
    var grouping: SessionGrouping { didSet { store.set(grouping.rawValue, forKey: Key.grouping) } }
    /// How many days after today the menu lists
    var ahead: Int { didSet { store.set(ahead, forKey: Key.ahead) } }
    static let reaches = [0, 3, 7, 14]
    /// ⌃⌥P starts and pauses from any app
    var hotKey: Bool { didSet { store.set(hotKey, forKey: Key.hotKey) } }
    /// ⌃⌥N opens a line for the session's note from any app; off until the person turns it on
    var noteHotKey: Bool { didSet { store.set(noteHotKey, forKey: Key.noteHotKey) } }
    /// The Mac does not idle-sleep on mains power, so the phone reaches the planner; on until the person turns it off
    var awake: Bool { didSet { store.set(awake, forKey: Key.awake) } }
    /// The menu-bar item shows the time beside the face
    var showsTime: Bool { didSet { store.set(showsTime, forKey: Key.showsTime) } }
    /// With nothing timed, the menu-bar item says when the next session starts; off until the person turns it on
    var showsNext: Bool { didSet { store.set(showsNext, forKey: Key.showsNext) } }
    /// The reminder mark is shown on the desktop
    var mark: Bool { didSet { store.set(mark, forKey: Key.mark) } }
    var markSessions: Bool { didSet { store.set(markSessions, forKey: Key.markSessions) } }
    var markBlocks: Bool { didSet { store.set(markBlocks, forKey: Key.markBlocks) } }
    /// Minutes before a start, for a session with no reminder of its own
    var markLead: Int { didSet { store.set(markLead, forKey: Key.markLead) } }
    static let leads = [5, 10, 15, 30, 60]
    var markLook: MarkLook { didSet { store.set(markLook.rawValue, forKey: Key.markLook) } }
    /// The mark drifts around its place once its time is over
    var markWander: Bool { didSet { store.set(markWander, forKey: Key.markWander) } }
    var markDigits: MarkDigits { didSet { store.set(markDigits.rawValue, forKey: Key.markDigits) } }
    var markMovable: Bool { didSet { store.set(markMovable, forKey: Key.markMovable) } }
    /// The mark hops to another place now and then
    var markFidget: Bool { didSet { store.set(markFidget, forKey: Key.markFidget) } }
    /// Seconds between two hops; 0 for a wait picked at random each time
    var markFidgetEvery: Int { didSet { store.set(markFidgetEvery, forKey: Key.markFidgetEvery) } }
    static let fidgetPaces = [15, 30, 60, 120, 300]
    /// Minutes Later puts a session off by in the plan; 0 for no such button
    var markLater: Int { didSet { store.set(markLater, forKey: Key.markLater) } }
    /// The card also has Shift later, which moves what the event would then lie over
    var markShift: Bool { didSet { store.set(markShift, forKey: Key.markShift) } }
    static let laters = [5, 10, 15, 30]
    /// Minutes A bit later hides the mark for; 0 for no such button
    var markSnooze: Int { didSet { store.set(markSnooze, forKey: Key.markSnooze) } }
    static let snoozes = [5, 10, 15]
    /// The mark's card opens in full: the reminder's details, and each control with what it does. The card's own
    /// switch sets it, and it stays for the next card.
    var markCardFull: Bool { didSet { store.set(markCardFull, forKey: Key.markCardFull) } }

    private enum Key {
        static let address = "address"
        static let face = "face"
        static let still = "still"
        static let counting = "counting"
        static let tint = "tint"
        static let aboveFullScreen = "aboveFullScreen"
        static let sound = "sound"
        static let floating = "floating"
        static let grouping = "grouping"
        static let magicClinger = "magicClinger"
        static let ahead = "ahead"
        static let showsTime = "showsTime"
        static let showsNext = "showsNext"
        static let hotKey = "hotKey"
        static let noteHotKey = "noteHotKey"
        static let awake = "awakeOnPower"
        static let mode = "mode"
        static let rested = "rested"
        static let mark = "mark"
        static let markSessions = "markSessions"
        static let markBlocks = "markBlocks"
        static let markLead = "markLead"
        static let markLook = "markLook"
        static let markDigits = "markDigits"
        static let markMovable = "markMovable"
        static let markFidget = "markFidget"
        static let markSnooze = "markSnooze"
        static let markLater = "markLater"
        static let markShift = "markShift"
        static let markFidgetEvery = "markFidgetEvery"
        static let markWander = "markWander"
        static let markCardFull = "markCardFull"
    }

    init(store: UserDefaults = .standard) {
        self.store = store
        store.register(defaults: [
            Key.aboveFullScreen: true, Key.sound: true, Key.floating: true, Key.magicClinger: true, Key.ahead: 7,
            Key.showsTime: true, Key.hotKey: true, Key.mark: true, Key.markSessions: true, Key.markBlocks: true,
            Key.markLead: 10, Key.markMovable: true, Key.markFidget: true, Key.markWander: true, Key.markLater: 10,
            Key.markShift: true, Key.awake: true,
        ])
        address = store.string(forKey: Key.address) ?? ServerAddress.fallbackText
        face = store.string(forKey: Key.face).flatMap(FaceKind.init(rawValue:)) ?? .ring
        counting = store.string(forKey: Key.counting).flatMap(TimeCounting.init(rawValue:)) ?? .face
        tint = store.string(forKey: Key.tint).flatMap(TimerTint.init(rawValue:)) ?? .calendar
        still = store.bool(forKey: Key.still)
        aboveFullScreen = store.bool(forKey: Key.aboveFullScreen)
        sound = store.bool(forKey: Key.sound)
        floating = store.bool(forKey: Key.floating)
        magicClinger = store.bool(forKey: Key.magicClinger)
        ahead = Self.reaches.contains(store.integer(forKey: Key.ahead)) ? store.integer(forKey: Key.ahead) : 7
        showsTime = store.bool(forKey: Key.showsTime)
        showsNext = store.bool(forKey: Key.showsNext)
        hotKey = store.bool(forKey: Key.hotKey)
        noteHotKey = store.bool(forKey: Key.noteHotKey)
        awake = store.bool(forKey: Key.awake)
        mode = store.string(forKey: Key.mode).flatMap(MenuMode.init(rawValue:)) ?? .today
        rested = store.string(forKey: Key.rested) ?? ""
        grouping = store.string(forKey: Key.grouping).flatMap(SessionGrouping.init(rawValue:)) ?? .day
        mark = store.bool(forKey: Key.mark)
        markSessions = store.bool(forKey: Key.markSessions)
        markBlocks = store.bool(forKey: Key.markBlocks)
        markLead = Self.leads.contains(store.integer(forKey: Key.markLead)) ? store.integer(forKey: Key.markLead) : 10
        markLook = store.string(forKey: Key.markLook).flatMap(MarkLook.init(rawValue:)) ?? .bead
        markDigits = store.string(forKey: Key.markDigits).flatMap(MarkDigits.init(rawValue:)) ?? .late
        markMovable = store.bool(forKey: Key.markMovable)
        markWander = store.bool(forKey: Key.markWander)
        markFidget = store.bool(forKey: Key.markFidget)
        let every = store.integer(forKey: Key.markFidgetEvery)
        markFidgetEvery = Self.fidgetPaces.contains(every) ? every : 0
        let later = store.integer(forKey: Key.markLater)
        markLater = Self.laters.contains(later) ? later : 0
        markShift = store.bool(forKey: Key.markShift)
        markSnooze = Self.snoozes.contains(store.integer(forKey: Key.markSnooze)) ? store.integer(forKey: Key.markSnooze) : 0
        markCardFull = store.bool(forKey: Key.markCardFull)
    }

    /// The server to talk to: the address as typed when it is one, the local planner otherwise.
    var base: URL { ServerAddress.parse(address) ?? ServerAddress.fallback }

    /// What the mark reminds of; nil when it is switched off
    var reminderRules: ReminderRules? {
        mark ? ReminderRules(usualLead: markSessions ? Double(markLead) : nil, blocks: markBlocks) : nil
    }
}
