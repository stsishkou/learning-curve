import Foundation
import Testing

@testable import FocusKit

@Suite struct FaceMathTests {
    @Test func sweepClamps() {
        #expect(FaceMath.sweep(-0.2) == 0)
        #expect(FaceMath.sweep(0.5) == .pi)
        #expect(FaceMath.sweep(3) == 2 * .pi)
    }

    @Test func cellsFor() {
        #expect(FaceMath.cells(minutes: 25) == FaceMath.Grid(columns: 5, rows: 5))
        #expect(FaceMath.cells(minutes: 30) == FaceMath.Grid(columns: 6, rows: 5))
        #expect(FaceMath.cells(minutes: 1) == FaceMath.Grid(columns: 1, rows: 1))
        #expect(FaceMath.cells(minutes: 0) == FaceMath.Grid(columns: 1, rows: 1))
        #expect(FaceMath.cells(minutes: 120) == FaceMath.Grid(columns: 11, rows: 11))
    }

    @Test func litClamps() {
        #expect(FaceMath.lit(fraction: 0.5, of: 30) == 15)
        #expect(FaceMath.lit(fraction: 1.4, of: 30) == 30)
        #expect(FaceMath.lit(fraction: -1, of: 30) == 0)
        #expect(FaceMath.lit(fraction: 0.999, of: 30) == 29)
    }

    @Test func sandKeepsItsVolume() {
        #expect(FaceMath.sand(fraction: 0) == FaceMath.Sand(top: 1, bottom: 0))
        #expect(FaceMath.sand(fraction: 1) == FaceMath.Sand(top: 0, bottom: 1))
        // A bulb narrows to the neck: three quarters of the sand stand half its height.
        #expect(FaceMath.sand(fraction: 0.75) == FaceMath.Sand(top: 0.5, bottom: 0.5))
        #expect(FaceMath.sand(fraction: 4) == FaceMath.Sand(top: 0, bottom: 1))
        #expect(FaceMath.sand(fraction: -1) == FaceMath.Sand(top: 1, bottom: 0))
    }

    @Test func theSunComesUpOnTheLeftStandsHighestAtTheHalfAndIsDownOnTheRight() {
        #expect(FaceMath.sun(fraction: 0) == FaceMath.Sun(across: 0, height: 0))
        #expect(abs(FaceMath.sun(fraction: 0.5).across - 0.5) < 1e-9)
        #expect(abs(FaceMath.sun(fraction: 0.5).height - 1) < 1e-9)
        #expect(abs(FaceMath.sun(fraction: 1).across - 1) < 1e-9)
        #expect(abs(FaceMath.sun(fraction: 1).height) < 1e-9)
        #expect(FaceMath.sun(fraction: 3) == FaceMath.sun(fraction: 1))
        var before = FaceMath.sun(fraction: 0)
        for step in 1...20 {
            let sun = FaceMath.sun(fraction: Double(step) / 20)
            #expect(sun.across > before.across)
            // Equal times are equal lengths of the arc.
            #expect(abs(hypot(2 * (sun.across - before.across), sun.height - before.height) - 2 * sin(.pi / 40)) < 1e-9)
            before = sun
        }
    }

    @Test func aFuseBurnsAtOnePaceHoweverItIsCoiled() {
        func length(_ line: [CGPoint]) -> Double {
            zip(line, line.dropFirst()).reduce(0.0) { $0 + hypot($1.1.x - $1.0.x, $1.1.y - $1.0.y) }
        }
        let whole = length(FaceMath.coil)
        for step in 0...20 {
            let share = Double(step) / 20
            #expect(abs(length(FaceMath.cut(FaceMath.coil, to: share)) - whole * share) < 1e-9)
        }
        // It burns from its free end: what is left always starts at the bomb.
        #expect(FaceMath.cut(FaceMath.coil, to: 0.3).first == FaceMath.coil.first)
        #expect(FaceMath.cut(FaceMath.coil, to: 1) == FaceMath.coil)
        #expect(FaceMath.cut(FaceMath.coil, to: 5) == FaceMath.coil)
        #expect(FaceMath.cut(FaceMath.coil, to: -1) == [FaceMath.coil[0]])
        #expect(FaceMath.coil.allSatisfy { hypot($0.x, $0.y) <= 1.000_001 })
    }

    @Test func theTideStandsAsHighAsWhatIsLeftFills() {
        #expect(abs(FaceMath.tide(left: 0)) < 1e-9)
        #expect(abs(FaceMath.tide(left: 1) - 1) < 1e-9)
        #expect(abs(FaceMath.tide(left: 0.5) - 0.5) < 1e-9)
        #expect(FaceMath.tide(left: 7) == FaceMath.tide(left: 1))
        var before = 0.0
        for step in 1...20 {
            let left = Double(step) / 20
            let level = FaceMath.tide(left: left)
            #expect(level > before)
            #expect(abs(level + FaceMath.tide(left: 1 - left) - 1) < 1e-9)
            before = level
        }
        // A tenth of the water stands higher than a tenth of the glass: the bottom of a disc is narrow.
        #expect(FaceMath.tide(left: 0.1) > 0.15)
    }

    @Test func stillShowsWholeMinutes() {
        // 12 min 40 s of a 25 min block
        #expect(FaceMath.shown(fraction: 760.0 / 1500, length: 1_500_000, still: true) == 720.0 / 1500)
        #expect(FaceMath.shown(fraction: 0.3, length: 1_500_000, still: false) == 0.3)
        #expect(FaceMath.shown(fraction: 1, length: 1_500_000, still: true) == 1)
        #expect(FaceMath.shown(fraction: 0.5, length: 0, still: true) == 0.5)
    }
}
