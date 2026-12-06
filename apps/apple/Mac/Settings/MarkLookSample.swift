import FocusKit
import SwiftUI

/// One look of the mark over a few lines of a page. The real mark blurs what lies behind its window; a picture
/// inside a window has nothing behind it, so the page is drawn twice, the second time blurred and cut to the mark.
struct MarkLookSample: View {
    var look: MarkLook
    var pulse: MarkPulse
    var tint: Color
    var still: Bool
    @State private var breath = MarkBreath()

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30, paused: still)) { moment in
            let step = still ? (phase: 0.6, breath: 0.6) : breath.step(to: moment.date, pulse: pulse, holding: false)
            // A look asks for the room it draws in, which is more than a picture has and changes as it breathes:
            // laid over the page it asks the window for nothing.
            page.overlay {
                page
                    .blur(radius: 3.5)
                    .mask { blurred(swell: 1 + pulse.swell * step.breath) }
            }
            .overlay {
                MarkBody(
                    look: look, pulse: pulse, tint: tint, phase: step.phase, breath: step.breath, squash: 1,
                    time: still ? 0 : moment.date.timeIntervalSinceReferenceDate, blurs: false
                )
            }
        }
        .accessibilityHidden(true)
    }

    private var page: some View {
        Canvas { context, size in
            context.fill(Path(CGRect(origin: .zero, size: size)), with: .color(Color(white: 0.1)))
            // Lines of words of uneven length, the same on every draw.
            var seed: UInt64 = 11
            var row = 9.0
            while row < size.height {
                var column = 8.0
                while column < size.width - 8 {
                    seed = seed &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
                    let word = 8 + Double(seed >> 59)
                    let bar = CGRect(x: column, y: row, width: min(word, size.width - 8 - column), height: 3)
                    context.fill(Path(roundedRect: bar, cornerRadius: 1.5), with: .color(.white.opacity(0.55)))
                    column += word + 4
                }
                row += 8
            }
        }
    }

    /// Where the look blurs, as the mask of the real mark's blur
    @ViewBuilder
    private func blurred(swell: Double) -> some View {
        let bell = Gradient(
            stops: (0...10).map { step in
                .init(color: .black.opacity(BlurMask.bell(at: Double(step) / 10)), location: Double(step) / 10)
            }
        )
        switch look {
        case .bead, .peeper:
            Circle().frame(width: pulse.size * swell, height: pulse.size * swell)
        case .fly, .fruitFly:
            EmptyView()
        case .crack:
            Circle().frame(width: CrackBody.reach(pulse) * 0.6, height: CrackBody.reach(pulse) * 0.6)
        case .sparkler:
            Circle().frame(width: pulse.size * swell * 0.55, height: pulse.size * swell * 0.55)
        case .sonar:
            let across = 4 + 4 * pulse.urgency + pulse.size * 2.3 * 0.7
            Circle()
                .fill(RadialGradient(gradient: bell, center: .center, startRadius: 0, endRadius: across / 2))
                .frame(width: across, height: across)
        case .smudge:
            let across = pulse.size * swell * 4.6
            Circle()
                .fill(RadialGradient(gradient: bell, center: .center, startRadius: 0, endRadius: across / 2))
                .frame(width: across, height: across)
        }
    }
}
