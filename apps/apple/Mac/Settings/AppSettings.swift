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
    /// The menu-bar item shows the time beside the face
    var showsTime: Bool { didSet { store.set(showsTime, forKey: Key.showsTime) } }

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
        static let hotKey = "hotKey"
        static let mode = "mode"
        static let rested = "rested"
    }

    init(store: UserDefaults = .standard) {
        self.store = store
        store.register(defaults: [
            Key.aboveFullScreen: true, Key.sound: true, Key.floating: true, Key.magicClinger: true, Key.ahead: 7,
            Key.showsTime: true, Key.hotKey: true,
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
        hotKey = store.bool(forKey: Key.hotKey)
        mode = store.string(forKey: Key.mode).flatMap(MenuMode.init(rawValue:)) ?? .today
        rested = store.string(forKey: Key.rested) ?? ""
        grouping = store.string(forKey: Key.grouping).flatMap(SessionGrouping.init(rawValue:)) ?? .day
    }

    /// The server to talk to: the address as typed when it is one, the local planner otherwise.
    var base: URL { ServerAddress.parse(address) ?? ServerAddress.fallback }

    /// The planner with the dialog of the event `uid` open
    func planner(event uid: String) -> URL {
        base.appending(queryItems: [URLQueryItem(name: "event", value: uid)])
    }
}
