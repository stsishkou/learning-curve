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

    @Test func stillShowsWholeMinutes() {
        // 12 min 40 s of a 25 min block
        #expect(FaceMath.shown(fraction: 760.0 / 1500, length: 1_500_000, still: true) == 720.0 / 1500)
        #expect(FaceMath.shown(fraction: 0.3, length: 1_500_000, still: false) == 0.3)
        #expect(FaceMath.shown(fraction: 1, length: 1_500_000, still: true) == 1)
        #expect(FaceMath.shown(fraction: 0.5, length: 0, still: true) == 0.5)
    }
}
