import Testing

@testable import FocusKit

@Suite struct AwakeHoldTests {
    @Test func theProvidingSourceIsMainsOrABattery() {
        #expect(PowerSource(providing: "AC Power") == .mains)
        #expect(PowerSource(providing: "Battery Power") == .battery)
        // A UPS that provides is running on its own battery.
        #expect(PowerSource(providing: "UPS Power") == .battery)
        // A Mac with no battery may report none.
        #expect(PowerSource(providing: nil) == .mains)
    }

    @Test func onMainsWithTheSwitchOnTheMacIsKeptAwake() {
        var hold = AwakeHold()
        #expect(hold.update(on: true, power: .mains) == .take)
        #expect(hold.held)
    }

    @Test func onBatteryOrSwitchedOffItIsReleased() {
        var hold = AwakeHold()
        _ = hold.update(on: true, power: .mains)
        #expect(hold.update(on: true, power: .battery) == .release)
        #expect(!hold.held)
        _ = hold.update(on: true, power: .mains)
        #expect(hold.update(on: false, power: .mains) == .release)
        #expect(!hold.held)
    }

    @Test func itIsTakenOnceAndReleasedOnce() {
        var hold = AwakeHold()
        #expect(hold.update(on: false, power: .mains) == nil)
        #expect(hold.update(on: true, power: .battery) == nil)
        #expect(hold.update(on: true, power: .mains) == .take)
        #expect(hold.update(on: true, power: .mains) == nil)
        #expect(hold.update(on: true, power: .battery) == .release)
        #expect(hold.update(on: false, power: .battery) == nil)
    }

    @Test func anAssertionMacOSDidNotGiveIsAskedForAgain() {
        var hold = AwakeHold()
        #expect(hold.update(on: true, power: .mains) == .take)
        hold.failed()
        #expect(!hold.held)
        #expect(hold.update(on: true, power: .mains) == .take)
    }
}
