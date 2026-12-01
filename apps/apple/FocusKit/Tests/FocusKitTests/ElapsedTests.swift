import Testing

@testable import FocusKit

@Suite struct ElapsedTests {
    @Test func replaysStartAndPauseTransitions() throws {
        let transitions: [Transition] = try Fixtures.decode("transitions")
        var replayed = 0
        for step in transitions {
            switch step.command.press {
            case .start, .pause:
                #expect(reduce(step.state, step.command) == step.after, "\(step.name)")
                replayed += 1
            default:
                #expect(reduce(step.state, step.command) == nil, "\(step.name)")
            }
        }
        #expect(replayed >= 5)
    }

    @Test func elapsedNeverNegative() {
        let watch = FocusWatch(uid: "a", startedAt: 1_000, banked: 500, began: 0)
        #expect(elapsedAt(watch, at: 400) == 500)
        #expect(elapsedAt(watch, at: 1_250) == 750)
        #expect(elapsedAt(nil, at: 1_250) == 0)
    }

    @Test func pausedWatchStands() {
        let watch = FocusWatch(uid: "a", startedAt: nil, banked: 500, began: 0)
        #expect(elapsedAt(watch, at: 9_000) == 500)
    }
}
