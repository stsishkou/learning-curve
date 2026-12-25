import CoreGraphics
import Foundation

/// What the fly is doing at one moment. A fly sits; then it turns on the spot to where it will go, walks there at
/// one pace and sits again. Sitting, it now and then turns to look another way, rubs its front legs or its hind
/// ones. The less time is left the less it sits, and past its zero it buzzes its wings.
public struct FlyPose: Equatable, Sendable {
    /// Where it is from its place, as a share of its reach: within the unit disc, y down
    public let offset: CGSize
    /// Radians it faces, 0 to the right, clockwise on a screen
    public let heading: Double
    /// 0…1 of a walk from one spot to the next; 0 while it sits or turns
    public let run: Double
    /// How far it has come on this walk, as a share of its reach: what its legs keep step with
    public let walked: Double
    /// 0…1: how hard it rubs its front legs
    public let rub: Double
    /// 0…1: how hard it rubs its hind legs
    public let preen: Double
    /// 0…1: how far its wings are spread and beating
    public let buzz: Double

    /// Seconds a turn on the spot takes
    public static let turn = 0.14

    public init(time: Double, urgency: Double, overdue: Double, kind: FlyKind = .house) {
        let urgency = min(1, max(0, urgency))
        let overdue = min(1, max(0, overdue))
        let beat = kind.beat
        let index = Int((time / beat).rounded(.down))
        let since = time - Double(index) * beat
        let restless = kind.restless(urgency: urgency)
        let moves = Self.chance(index) < restless
        let to = Self.spot(index, restless: restless)
        let from = Self.spot(index - 1, restless: restless)
        let far = hypot(to.width - from.width, to.height - from.height)
        // A longer way takes longer: the pace is the fly's, not the distance's.
        let walk = 0.12 + 0.17 * far
        let part = moves ? min(1, max(0, (since - Self.turn) / walk)) : 1
        let along = Self.paced(part)
        offset = CGSize(
            width: from.width + (to.width - from.width) * along, height: from.height + (to.height - from.height) * along
        )
        run = moves && part > 0 && part < 1 ? part : 0
        walked = run > 0 ? far * along : 0

        let before = Self.facing(index - 1, restless: restless)
        let swing = Self.facing(index, restless: restless) - before
        let turned = min(1, since / Self.turn)
        heading = before + atan2(sin(swing), cos(swing)) * turned * turned * (3 - 2 * turned)

        let busy = moves ? Self.turn + walk : Self.turns(index) ? Self.turn : 0
        let rest = min(1, max(0, (since - busy - 0.15) * 4)) * min(1, max(0, (beat - since) * 6))
        let groom = Self.chance(index + 211)
        rub = groom < 0.35 ? rest : 0
        preen = groom >= 0.35 && groom < 0.55 ? rest : 0
        let angry = Self.chance(index + 503) < overdue * kind.temper
        let start = max(beat * 0.45, busy + 0.05)
        buzz = angry && since > start ? min(1, (since - start) * 12) * min(1, (beat - since) * 12) : 0
    }

    /// A walk at one pace, with a short start and a short stop
    private static func paced(_ part: Double) -> Double {
        let ramp = 0.25
        if part < ramp { return part * part / (2 * ramp * (1 - ramp)) }
        if part > 1 - ramp { return 1 - (1 - part) * (1 - part) / (2 * ramp * (1 - ramp)) }
        return (part - ramp / 2) / (1 - ramp)
    }

    /// The last beat up to `index` it walked on
    private static func anchor(_ index: Int, restless: Double) -> Int {
        var at = index
        var back = 0
        while back < 64, chance(at) >= restless {
            at -= 1
            back += 1
        }
        return at
    }

    private static func place(_ at: Int) -> CGSize {
        let angle = 2 * Double.pi * chance(at + 31)
        let far = chance(at + 67).squareRoot()
        return CGSize(width: cos(angle) * far, height: sin(angle) * far)
    }

    /// The spot it stands on after beat `index`: a beat it does not walk on keeps the spot before it.
    private static func spot(_ index: Int, restless: Double) -> CGSize {
        place(anchor(index, restless: restless))
    }

    /// On a beat it does not walk on it may turn to look another way.
    private static func turns(_ index: Int) -> Bool {
        chance(index + 97) < 0.3
    }

    /// The way it faces after beat `index`: the way of its last walk, and any turn it has made on the spot since.
    private static func facing(_ index: Int, restless: Double) -> Double {
        let last = anchor(index, restless: restless)
        let to = place(last)
        let from = spot(last - 1, restless: restless)
        let way = atan2(to.height - from.height, to.width - from.width)
        guard let turn = stride(from: index, to: last, by: -1).first(where: turns) else { return way }
        let side = chance(turn + 151) < 0.5 ? -1.0 : 1.0
        return way + side * (0.4 + 0.9 * chance(turn + 173))
    }

    /// A number in 0…1 that is always the same for the same `seed`
    private static func chance(_ seed: Int) -> Double {
        let wave = sin(Double(seed % 100_003) * 12.9898) * 43758.5453
        return wave - wave.rounded(.down)
    }
}
