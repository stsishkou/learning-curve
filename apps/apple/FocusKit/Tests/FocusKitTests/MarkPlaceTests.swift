import CoreGraphics
import Testing

@testable import FocusKit

@Suite struct MarkPlaceTests {
    /// The same draws on every run
    private struct Seeded: RandomNumberGenerator {
        var state: UInt64
        mutating func next() -> UInt64 {
            state = state &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
            return state
        }
    }

    private let screen = CGRect(x: 0, y: 40, width: 1512, height: 900)

    private func far(_ a: CGPoint, _ b: CGPoint) -> CGFloat { hypot(a.x - b.x, a.y - b.y) }

    @Test func aSpotKeepsFromTheSidesThePointerAndWhereTheMarkWas() {
        var generator = Seeded(state: 7)
        let pointer = CGPoint(x: 700, y: 500)
        var from = CGPoint(x: 300, y: 300)
        for _ in 0..<200 {
            let spot = MarkPlace.spot(in: screen, pointer: pointer, from: from, using: &generator)
            #expect(screen.insetBy(dx: 60, dy: 60).contains(spot))
            #expect(far(spot, pointer) >= 200)
            #expect(far(spot, from) >= 220)
            from = spot
        }
    }

    @Test func aSpotNeedsNeitherAPointerNorAPlaceBefore() {
        var generator = Seeded(state: 1)
        let spot = MarkPlace.spot(in: screen, pointer: nil, from: nil, using: &generator)
        #expect(screen.insetBy(dx: 60, dy: 60).contains(spot))
    }

    @Test func anAreaTooSmallStillAnswersInsideIt() {
        var generator = Seeded(state: 3)
        let small = CGRect(x: 100, y: 100, width: 90, height: 50)
        let spot = MarkPlace.spot(in: small, pointer: CGPoint(x: 140, y: 120), from: CGPoint(x: 150, y: 130), using: &generator)
        #expect(small.contains(spot))
    }

    @Test func aHeldPointIsKeptInsideTheMargins() {
        #expect(MarkPlace.held(CGPoint(x: -500, y: 5000), in: screen) == CGPoint(x: 60, y: 880))
        #expect(MarkPlace.held(CGPoint(x: 400, y: 400), in: screen) == CGPoint(x: 400, y: 400))
    }
}
