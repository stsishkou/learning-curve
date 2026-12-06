import CoreGraphics
import Testing

@testable import FocusKit

@Suite struct MarkWanderTests {
    @Test func aMarkBeforeItsZeroStaysWhereItIs() {
        for seconds in stride(from: 0.0, through: 60, by: 1.5) {
            #expect(MarkWander.offset(after: seconds, overdue: 0) == .zero)
        }
    }

    @Test func anOverdueMarkWandersFromItsPlaceAndNeverPastItsReach() {
        #expect(MarkWander.offset(after: 0, overdue: 1) == .zero)
        var farthest = CGSize.zero
        for seconds in stride(from: 0.0, through: 120, by: 0.25) {
            let offset = MarkWander.offset(after: seconds, overdue: 1)
            #expect(abs(offset.width) <= 110)
            #expect(abs(offset.height) <= 64)
            farthest = CGSize(width: max(farthest.width, abs(offset.width)), height: max(farthest.height, abs(offset.height)))
        }
        #expect(farthest.width > 100)
        #expect(farthest.height > 60)
    }

    @Test func theLongerOverdueTheWiderItWanders() {
        let early = MarkWander.offset(after: 3, overdue: 0.25)
        let late = MarkWander.offset(after: 3, overdue: 1)
        #expect(abs(early.width) * 4 == abs(late.width))
        #expect(MarkWander.offset(after: 3, overdue: 7) == late)
    }

    @Test func itMovesSlowly() {
        // Never more than about a point between two frames drawn sixty times a second.
        for seconds in stride(from: 0.0, through: 60, by: 0.5) {
            let a = MarkWander.offset(after: seconds, overdue: 1)
            let b = MarkWander.offset(after: seconds + 1.0 / 60, overdue: 1)
            #expect(hypot(b.width - a.width, b.height - a.height) < 1.2)
        }
    }
}
