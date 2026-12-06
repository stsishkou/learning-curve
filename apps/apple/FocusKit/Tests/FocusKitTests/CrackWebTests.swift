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
        #expect(web.shards.allSatisfy { shard in shard.corners.allSatisfy { hypot($0.x, $0.y) <= 1.000_001 } })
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
        #expect(count(.crush) >= 10)
        #expect(count(.branch) >= 3)
        #expect(count(.ring) >= 12)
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

    @Test func theSamePaneCracksTheSameWay() {
        #expect(CrackWeb(seed: 11) == web)
        #expect(CrackWeb(seed: 12) != web)
    }
}
