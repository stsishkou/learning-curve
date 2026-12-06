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

    @Test func aStretchShowsOnlyOnceTheCrackHasReachedIt() {
        // Every stretch but the first of a crack starts where an older one has already come to.
        for line in web.lines where line.birth > 0 {
            let reached = web.lines.contains { older in
                older != line && older.grown <= line.birth + 0.05
                    && (older.to == line.from || older.to == line.to)
            }
            #expect(reached)
        }
    }

    @Test func itBranchesAndItsCracksAreJoinedByRings() {
        #expect(web.lines.contains { $0.weight == 0.5 })
        #expect(web.lines.filter { $0.weight == 0.4 }.count >= 4)
        #expect(web.shards.count >= 4)
    }

    @Test func theSamePaneCracksTheSameWay() {
        #expect(CrackWeb(seed: 11) == web)
        #expect(CrackWeb(seed: 12) != web)
    }
}
