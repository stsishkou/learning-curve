import FocusKit
import SwiftUI

/// The mark itself at one moment of its breath, in the look chosen.
struct MarkBody: View {
    var look: MarkLook
    var pulse: MarkPulse
    var tint: Color
    /// 0…1 of the breath's period
    var phase: Double
    /// 0…1 of the swell
    var breath: Double
    var squash: Double
    /// Seconds on a clock that never wraps, for what does not keep time with the breath
    var time = 0.0
    /// Where the pointer is from the mark, y down
    var gaze: CGSize?
    /// The way a hop carries the mark, in radians, 0 to the right and clockwise; nil while it stays
    var flight: Double?
    /// The walk the wander takes a fly on; nil while it stays
    var crawl: MarkCrawl?
    /// false for a picture of the mark inside a window, where there is nothing behind to blur
    var blurs = true

    var body: some View {
        let size = pulse.size * squash
        let swollen = size * (1 + pulse.swell * breath)
        ZStack {
            switch look {
            case .bead: bead(swollen)
            case .sonar: sonar(size)
            case .smudge: smudge(swollen)
            case .peeper:
                PeeperBody(
                    pulse: pulse, tint: tint,
                    pose: PeeperPose(time: time, urgency: pulse.urgency, overdue: pulse.overdue, pointer: gaze),
                    breath: breath, squash: squash, blurs: blurs
                )
            case .fly: fly(.house)
            case .fruitFly: fly(.fruit)
            case .crack: CrackBody(pulse: pulse, tint: tint, breath: breath, squash: squash, blurs: blurs)
            case .sparkler:
                SparklerBody(pulse: pulse, tint: tint, phase: phase, breath: breath, squash: squash, blurs: blurs)
            }
        }
        .allowsHitTesting(false)
    }

    /// A hop squeezes the other looks; a fly is not squeezed, it flies.
    private func fly(_ kind: FlyKind) -> some View {
        FlyBody(
            kind: kind, pulse: pulse, tint: tint,
            pose: FlyPose(time: time, urgency: pulse.urgency, overdue: pulse.overdue, kind: kind),
            time: time, flight: flight, crawl: crawl
        )
    }

    private func bead(_ size: Double) -> some View {
        let glow = size * (0.3 + 0.9 * breath)
        return ZStack {
            Circle()
                .fill(
                    RadialGradient(
                        colors: [tint.opacity(pulse.density * 0.7 * breath), tint.opacity(0)],
                        center: .center, startRadius: size * 0.4, endRadius: size / 2 + glow
                    )
                )
                .frame(width: size + 2 * glow, height: size + 2 * glow)
            if blurs {
                BackdropBlur(mask: .disc)
                    .frame(width: size, height: size)
            }
            Circle()
                .fill(tint.opacity(0.1 + 0.3 * pulse.urgency + 0.15 * pulse.overdue))
                .frame(width: size, height: size)
            Circle()
                .strokeBorder(
                    LinearGradient(
                        colors: [.white.opacity(0.35 + 0.25 * pulse.urgency), .white.opacity(0.12 + 0.2 * pulse.urgency)],
                        startPoint: .top, endPoint: .bottom
                    ),
                    lineWidth: 1
                )
                .frame(width: size, height: size)
        }
        .opacity(min(1, pulse.density + 0.3))
    }

    private func sonar(_ size: Double) -> some View {
        let core = (4 + 4 * pulse.urgency + 3 * pulse.overdue) * squash
        let reach = size * 2.3
        return ZStack {
            if blurs {
                BackdropBlur(mask: .bell)
                    .frame(width: core + reach * 0.7, height: core + reach * 0.7)
            }
            ForEach(0..<pulse.rings, id: \.self) { ring in
                let part = (phase + Double(ring) / Double(pulse.rings)).truncatingRemainder(dividingBy: 1)
                let across = core + reach * (1 - pow(1 - part, 3))
                Circle()
                    .fill(tint.opacity((1 - part) * 0.12 * (pulse.urgency + pulse.overdue + 0.3)))
                    .overlay { Circle().strokeBorder(tint.opacity((1 - part) * (pulse.density + 0.2)), lineWidth: 1) }
                    .frame(width: across, height: across)
            }
            Circle()
                .fill(tint)
                .frame(width: core * (1 + 0.25 * breath), height: core * (1 + 0.25 * breath))
                .shadow(color: tint.opacity(0.8), radius: 2 + 4 * pulse.urgency)
                .opacity(min(1, 0.45 + 0.55 * pulse.urgency + 0.2 * pulse.overdue))
        }
    }

    private func smudge(_ size: Double) -> some View {
        let stops = (0...10).map { step in
            Gradient.Stop(color: tint.opacity(BlurMask.bell(at: Double(step) / 10)), location: Double(step) / 10)
        }
        return ZStack {
            if blurs {
                BackdropBlur(mask: .bell)
                    .frame(width: size * 4.6, height: size * 4.6)
            }
            Circle()
                .fill(RadialGradient(stops: stops, center: .center, startRadius: 0, endRadius: size * 1.7))
                .frame(width: size * 3.4, height: size * 3.4)
                .opacity(min(1, pulse.density * (0.5 + 0.4 * breath) + 0.06))
        }
    }
}
