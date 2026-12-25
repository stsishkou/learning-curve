import AppKit
import Carbon.HIToolbox

/// ⌃⌥P, heard whatever app is in front, makes the timer's main press; ⌃⌥N opens a line for the session's note. Not
/// ⌃⌥Space, which the system gives to the next input source. Carbon's hot keys are the ones that ask no permission:
/// a monitor of every key pressed would need the person to let the app watch the keyboard.
@MainActor
final class GlobalHotKey {
    enum Chord: UInt32 {
        case timer = 1
        case note = 2

        var code: Int { self == .timer ? kVK_ANSI_P : kVK_ANSI_N }
    }

    private let chord: Chord
    private var key: EventHotKeyRef?
    private static var handler: EventHandlerRef?
    private static var presses: [UInt32: @MainActor () -> Void] = [:]

    init(_ chord: Chord) {
        self.chord = chord
    }

    func register(_ press: @escaping @MainActor () -> Void) {
        guard key == nil else { return }
        Self.presses[chord.rawValue] = press
        if Self.handler == nil {
            var kind = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
            InstallEventHandler(
                GetApplicationEventTarget(),
                { _, event, _ in
                    var pressed = EventHotKeyID()
                    GetEventParameter(
                        event, EventParamName(kEventParamDirectObject), EventParamType(typeEventHotKeyID), nil,
                        MemoryLayout<EventHotKeyID>.size, nil, &pressed
                    )
                    let chord = pressed.id
                    // Carbon hands its events to the main thread.
                    MainActor.assumeIsolated { GlobalHotKey.presses[chord]?() }
                    return noErr
                },
                1, &kind, nil, &Self.handler
            )
        }
        // "LCur"
        let id = EventHotKeyID(signature: 0x4C43_7572, id: chord.rawValue)
        RegisterEventHotKey(UInt32(chord.code), UInt32(controlKey | optionKey), id, GetApplicationEventTarget(), 0, &key)
    }

    func unregister() {
        if let key { UnregisterEventHotKey(key) }
        key = nil
        Self.presses[chord.rawValue] = nil
    }
}
