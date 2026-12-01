import AppKit
import Carbon.HIToolbox

/// ⌃⌥P, heard whatever app is in front; not ⌃⌥Space, which the system gives to the next input source. Carbon's
/// hot keys are the ones that ask no permission: a monitor of every key pressed would need the person to let the
/// app watch the keyboard.
@MainActor
final class GlobalHotKey {
    private var key: EventHotKeyRef?
    private var handler: EventHandlerRef?
    private static var press: (@MainActor () -> Void)?

    func register(_ press: @escaping @MainActor () -> Void) {
        guard key == nil else { return }
        Self.press = press
        if handler == nil {
            var kind = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
            InstallEventHandler(
                GetApplicationEventTarget(),
                { _, _, _ in
                    // Carbon hands its events to the main thread.
                    MainActor.assumeIsolated { GlobalHotKey.press?() }
                    return noErr
                },
                1, &kind, nil, &handler
            )
        }
        // "LCur"
        let id = EventHotKeyID(signature: 0x4C43_7572, id: 1)
        RegisterEventHotKey(UInt32(kVK_ANSI_P), UInt32(controlKey | optionKey), id, GetApplicationEventTarget(), 0, &key)
    }

    func unregister() {
        if let key { UnregisterEventHotKey(key) }
        key = nil
    }
}
