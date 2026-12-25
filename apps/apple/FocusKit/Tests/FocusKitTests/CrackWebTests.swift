import CoreGraphics
import Testing

@testable import FocusKit

@Suite struct CrackWebTests {
    private let web = CrackWeb.glass

    @Test func theCrackStaysInsideItsReach() {
        for line in web.lines {
            #expect(hypot(line.from.x, line.from.y) <= 1.000_001)
            #expect(hypot(line.to.x, line.to.y) <= 1.000_001)
        }
        #expect((web.shards + web.flakes).allSatisfy { shard in shard.corners.allSatisfy { hypot($0.x, $0.y) <= 1.000_001 } })
    }

    @Test func theCrackOnlyEverGetsLonger() {
        var before = 0.0
        for step in 0...50 {
            let growth = Double(step) / 50
            let length = web.lines.reduce(0.0) { sum, line in
                guard let end = line.end(at: growth) else { return sum }
                return sum + hypot(end.x - line.from.x, end.y - line.from.y)
            }
            #expect(length >= before)
            before = length
        }
        #expect(web.lines.allSatisfy { $0.end(at: 0) == nil })
        #expect(web.lines.allSatisfy { $0.end(at: 1.2) == $0.to })
    }

    @Test func noStretchShowsFartherOutThanTheCrackHasRun() {
        for line in web.lines {
            #expect(hypot(line.from.x, line.from.y) <= line.birth + 0.06)
            #expect(line.grown > line.birth)
        }
    }

    @Test func itIsCrushedAtTheHitForksAndIsCrackedAcross() {
        func count(_ kind: CrackLine.Kind) -> Int { web.lines.filter { $0.kind == kind }.count }
        #expect(count(.crush) >= 5)
        #expect(count(.branch) >= 3)
        #expect(count(.ring) >= 3)
        #expect(web.shards.count == count(.ring))
        #expect(web.lines.filter { $0.kind == .crush }.allSatisfy { hypot($0.to.x, $0.to.y) < 0.12 })
    }

    @Test func aCrackClosesTowardItsTipAndTheCracksAcrossCrowdTheHit() {
        let rays = web.lines.filter { $0.kind == .ray }
        #expect(rays.allSatisfy { $0.weight > 0 && $0.weight <= 1 })
        // Along one crack every stretch is narrower than the one before it.
        for (line, next) in zip(rays, rays.dropFirst()) where next.from == line.to {
            #expect(next.weight < line.weight)
        }
        let rings = web.lines.filter { $0.kind == .ring }
        let near = rings.filter { hypot($0.from.x, $0.from.y) < 0.3 }.count
        #expect(near * 2 > rings.count)
    }

    @Test func slivesFlakeOffTheEdgesAndHairsRunBesideTheCracks() {
        #expect(web.flakes.count >= 4)
        // A sliver is small, and lies with two corners on the crack it came off.
        for flake in web.flakes {
            #expect(flake.corners.count == 3)
            let width = hypot(flake.corners[2].x - flake.corners[0].x, flake.corners[2].y - flake.corners[0].y)
            #expect(width <= 0.043)
        }
        let hairs = web.lines.filter { $0.kind == .hair }
        #expect(hairs.count >= 4)
        #expect(hairs.allSatisfy { hypot($0.to.x - $0.from.x, $0.to.y - $0.from.y) <= 0.051 })
    }

    @Test func itIsAFewLongCracksAndNotAWeb() {
        let rays = web.lines.filter { $0.kind == .ray && $0.birth == 0 }
        #expect(rays.count == 7)
        // Fewer stretches across than cracks from the hit, and at least one crack runs most of the reach.
        #expect(web.lines.filter { $0.kind == .ring }.count <= 9)
        #expect(web.lines.contains { $0.kind == .ray && hypot($0.to.x, $0.to.y) > 0.8 })
        #expect(web.lines.count < 150)
    }

    @Test func theSamePaneCracksTheSameWay() {
        #expect(CrackWeb(seed: 11) == web)
        #expect(CrackWeb(seed: 12) != web)
    }
}
