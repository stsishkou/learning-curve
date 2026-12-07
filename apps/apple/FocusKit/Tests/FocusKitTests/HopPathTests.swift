import CoreGraphics
import Testing

@testable import FocusKit

@Suite struct HopPathTests {
    private let path = HopPath(from: CGPoint(x: 100, y: 100), to: CGPoint(x: 500, y: 400), bendsLeft: true)

    @Test func theArcBendsAwayFromTheStraightLineByThreeTenthsOfTheWay() {
        #expect(path.distance == 500)
        let middle = CGPoint(x: 300, y: 250)
        #expect(abs(hypot(path.control.x - middle.x, path.control.y - middle.y) - 150) < 0.0001)
        // Off the line at a right angle to it.
        #expect(abs((path.control.x - middle.x) * 400 + (path.control.y - middle.y) * 300) < 0.0001)
        let other = HopPath(from: path.from, to: path.to, bendsLeft: false)
        #expect(other.control == CGPoint(x: 2 * middle.x - path.control.x, y: 2 * middle.y - path.control.y))
    }

    @Test func aLongerWayTakesLongerWithinLimits() {
        let short = HopPath(from: .zero, to: CGPoint(x: 10, y: 0), bendsLeft: true)
        let long = HopPath(from: .zero, to: CGPoint(x: 5000, y: 0), bendsLeft: true)
        #expect(short.flight == 0.52)
        #expect(long.flight == 1.1)
        #expect(abs(path.flight - 0.795) < 0.0001)
        #expect(abs(path.duration - (0.14 + 0.795 + 0.26)) < 0.0001)
    }

    @Test func theMarkCrouchesFliesAndLands() throws {
        let start = try #require(path.pose(at: 0))
        #expect(start.point == path.from)
        #expect(start.squash == 1)
        #expect(!start.flying)
        let crouched = try #require(path.pose(at: 0.139))
        #expect(crouched.point == path.from)
        #expect(crouched.squash < 0.73)
        let flying = try #require(path.pose(at: 0.14 + path.flight / 2))
        #expect(flying.flying)
        #expect(abs(flying.head - 0.5) < 0.0001)
        #expect(flying.point == path.point(at: flying.head))
        #expect(flying.point != CGPoint(x: 300, y: 250))
        let landing = try #require(path.pose(at: path.duration - 0.13))
        #expect(landing.point == path.to)
        #expect(landing.squash > 1)
        #expect(!landing.flying)
        #expect(path.pose(at: path.duration) == nil)
    }

    @Test func theTailFollowsTheHeadAndNeverPassesIt() {
        var before = 0.0
        for step in 0...200 {
            guard let pose = path.pose(at: path.duration * Double(step) / 200) else { continue }
            #expect(pose.tail <= pose.head)
            #expect(pose.head >= before)
            #expect((0...1).contains(pose.head))
            before = pose.head
        }
        #expect(path.point(at: 0) == path.from)
        #expect(path.point(at: 1) == path.to)
    }

    @Test func aHopToTheSamePlaceIsStillAHop() throws {
        let still = HopPath(from: CGPoint(x: 5, y: 5), to: CGPoint(x: 5, y: 5), bendsLeft: false)
        #expect(still.control == CGPoint(x: 5, y: 5))
        #expect(try #require(still.pose(at: 0.3)).point == CGPoint(x: 5, y: 5))
    }
}
