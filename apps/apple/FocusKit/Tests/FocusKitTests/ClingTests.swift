import CoreGraphics
import Testing

@testable import FocusKit

/// A screen area in AppKit's coordinates: y grows upwards.
@Suite struct ClingTests {
    private let area = CGRect(x: 0, y: 40, width: 1800, height: 1000)

    private func body(x: CGFloat, y: CGFloat) -> CGRect { CGRect(x: x, y: y, width: 132, height: 132) }

    @Test func farFromEverythingItIsFree() {
        #expect(Cling.near(body(x: 800, y: 500), in: area, reach: 28) == nil)
        #expect(Cling.near(body(x: 29, y: 500), in: area, reach: 28) == nil)
    }

    @Test func aSideTakesItWithinReach() {
        #expect(Cling.near(body(x: 28, y: 500), in: area, reach: 28) == .left)
        #expect(Cling.near(body(x: -40, y: 500), in: area, reach: 28) == .left)
        #expect(Cling.near(body(x: 1800 - 132 - 10, y: 500), in: area, reach: 28) == .right)
    }

    @Test func aSideAndTheTopOrBottomMakeACorner() {
        #expect(Cling.near(body(x: 5, y: 1040 - 132 - 5), in: area, reach: 28) == .topLeft)
        #expect(Cling.near(body(x: 1660, y: 1040 - 132), in: area, reach: 28) == .topRight)
        #expect(Cling.near(body(x: 0, y: 45), in: area, reach: 28) == .bottomLeft)
        #expect(Cling.near(body(x: 1668, y: 40), in: area, reach: 28) == .bottomRight)
    }

    @Test func theTopAndTheBottomAloneDoNotHold() {
        #expect(Cling.near(body(x: 800, y: 1040 - 132), in: area, reach: 28) == nil)
        #expect(Cling.near(body(x: 800, y: 40), in: area, reach: 28) == nil)
    }

    @Test func aWindowIsPutFlushWhereItClings() {
        let window = CGRect(x: 300, y: 500, width: 312, height: 196)
        #expect(Cling.left.anchored(window, in: area) == CGRect(x: 0, y: 500, width: 312, height: 196))
        #expect(Cling.right.anchored(window, in: area) == CGRect(x: 1488, y: 500, width: 312, height: 196))
        #expect(Cling.topLeft.anchored(window, in: area) == CGRect(x: 0, y: 844, width: 312, height: 196))
        #expect(Cling.bottomRight.anchored(window, in: area) == CGRect(x: 1488, y: 40, width: 312, height: 196))
    }

    @Test func onASideItStaysOnTheScreen() {
        let high = CGRect(x: 300, y: 990, width: 312, height: 196)
        #expect(Cling.left.anchored(high, in: area).maxY == 1040)
        let low = CGRect(x: 300, y: -20, width: 312, height: 196)
        #expect(Cling.right.anchored(low, in: area).minY == 40)
    }
}
