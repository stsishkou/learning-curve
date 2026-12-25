import FocusKit
import Foundation
import IOKit.ps
import IOKit.pwr_mgt
import notify

/// Keeps the Mac from idle sleep while Stay awake on power is on and the Mac runs on mains power, so the phone still
/// reaches the planner over Tailscale. The display may sleep; the assertion goes with the app.
@MainActor
final class AwakeOnPower {
    private let settings: AppSettings
    private var hold = AwakeHold()
    private var assertion = IOPMAssertionID(0)
    private var token = NOTIFY_TOKEN_INVALID

    init(settings: AppSettings) {
        self.settings = settings
    }

    func follow() {
        if token == NOTIFY_TOKEN_INVALID {
            // IOKit posts this when the Mac goes from mains to battery and back.
            notify_register_dispatch(kIOPSNotifyPowerSource, &token, .main) { [weak self] _ in
                MainActor.assumeIsolated { self?.update() }
            }
        }
        followSwitch()
    }

    private func followSwitch() {
        _ = withObservationTracking {
            settings.awake
        } onChange: { [weak self] in
            Task { @MainActor in self?.followSwitch() }
        }
        update()
    }

    private func update() {
        switch hold.update(on: settings.awake, power: PowerSource(providing: Self.providing())) {
        case .take?:
            let made = IOPMAssertionCreateWithName(
                kIOPMAssertPreventUserIdleSystemSleep as CFString, IOPMAssertionLevel(kIOPMAssertionLevelOn),
                "Learning Curve keeps the planner reachable" as CFString, &assertion
            )
            if made != kIOReturnSuccess { hold.failed() }
        case .release?:
            IOPMAssertionRelease(assertion)
            assertion = IOPMAssertionID(0)
        case nil:
            break
        }
    }

    /// `AC Power`, `Battery Power` or `UPS Power`, as IOKit names the source the Mac runs on
    private static func providing() -> String? {
        guard let info = IOPSCopyPowerSourcesInfo()?.takeRetainedValue() else { return nil }
        return IOPSGetProvidingPowerSourceType(info)?.takeUnretainedValue() as String?
    }
}
