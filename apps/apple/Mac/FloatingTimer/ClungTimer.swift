import FocusKit
import SwiftUI

/// The floating timer while it clings to the screen and nobody looks at it: a slim tab on a side, a wedge in a
/// corner. The block fills it with the session's colour like a level rising, so it reads from the edge of the eye;
/// it keeps the face's picture and the time, and nothing else. The pointer opens the whole timer.
struct ClungTimer: View {
    var scene: TimerScene
    var place: Cling
    var face: FaceKind

    private static let tab = CGSize(width: 46, height: 124)
    private static let wedge: CGFloat = 104
    private var ground: Color { Color(white: 0.05).opacity(0.78) }
    private var parts: [Substring] { scene.time.split(separator: ":") }
    private var run: Double { scene.timed ? min(1, max(0, scene.reading.fraction)) : 0 }
    private var level: Color { scene.tint.opacity(scene.paused ? 0.3 : 0.55) }

    var body: some View {
        Group {
            if place.inCorner { wedge } else { tab }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(scene.timed ? Text("Timer, \(scene.time)") : Text("Nothing is being timed."))
    }

    private var tab: some View {
        let outer: CGFloat = 22
        let shape = UnevenRoundedRectangle(
            topLeadingRadius: place.onLeft ? 0 : outer,
            bottomLeadingRadius: place.onLeft ? 0 : outer,
            bottomTrailingRadius: place.onLeft ? outer : 0,
            topTrailingRadius: place.onLeft ? outer : 0,
            style: .continuous
        )
        return VStack(spacing: 8) {
            glyph(26)
            if scene.timed {
                VStack(spacing: -1) {
                    ForEach(Array(parts.enumerated()), id: \.offset) { index, part in
                        Text(verbatim: String(part))
                            .opacity(index == parts.count - 1 && parts.count > 1 ? 0.62 : 1)
                    }
                }
                .font(.system(size: 15, weight: .semibold, design: .rounded))
                .monospacedDigit()
                .foregroundStyle(.white.opacity(scene.paused ? 0.6 : 1))
            }
        }
        .frame(width: Self.tab.width, height: Self.tab.height)
        .background(alignment: .bottom) {
            level.frame(height: Self.tab.height * run)
        }
        .background(ground)
        .clipShape(shape)
        .overlay { shape.stroke(scene.tint.opacity(0.75), lineWidth: 1.5) }
        .contentShape(shape)
    }

    private var wedge: some View {
        let shape = CornerWedge(place: place)
        return ZStack(alignment: place.alignment) {
            shape.fill(ground)
            // A triangle's area grows with the square of its side: the level keeps the share true.
            shape.fill(level)
                .scaleEffect(run.squareRoot(), anchor: place.anchor)
            shape.stroke(scene.tint.opacity(0.4), lineWidth: 1.5)
            WedgeEdge(place: place)
                .trim(from: 0, to: scene.timed ? scene.reading.fraction : 0)
                .stroke(
                    scene.tint.opacity(scene.paused ? 0.5 : 1), style: StrokeStyle(lineWidth: 4, lineCap: .round)
                )
            VStack(alignment: place.onLeft ? .leading : .trailing, spacing: 4) {
                if place.atBottom { glyph(18) }
                if scene.timed {
                    Text(verbatim: scene.time)
                        .font(.system(size: 15, weight: .semibold, design: .rounded))
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(scene.paused ? 0.6 : 1))
                }
                if place.atTop { glyph(18) }
            }
            .padding(.horizontal, 9)
            .padding(.vertical, 10)
        }
        .frame(width: Self.wedge, height: Self.wedge)
        .contentShape(shape)
    }

    /// The face's own picture, small. The digits face has none, so a bar stands in for it.
    @ViewBuilder
    private func glyph(_ size: CGFloat) -> some View {
        if !scene.timed {
            Image(systemName: scene.logged == nil ? "timer" : "checkmark.circle.fill")
                .font(.system(size: size * 0.8, weight: .semibold))
                .foregroundStyle(.white)
        } else if face == .digits {
            Capsule()
                .fill(.white.opacity(0.25))
                .overlay(alignment: .bottom) {
                    Capsule()
                        .fill(.white)
                        .frame(height: size * 1.2 * run)
                }
                .frame(width: 5, height: size * 1.2)
        } else if face == .ring {
            // The ring face's own line is too fine at this size.
            Circle()
                .stroke(.white.opacity(0.25), lineWidth: size * 0.16)
                .overlay {
                    Circle()
                        .trim(from: 0, to: 1 - run)
                        .stroke(.white, style: StrokeStyle(lineWidth: size * 0.16, lineCap: .round))
                        .rotationEffect(.degrees(-90))
                }
                .padding(size * 0.08)
                .frame(width: size, height: size)
        } else {
            FaceView(kind: face, reading: scene.reading, still: scene.still, tint: .white)
                .frame(width: size, height: face == .hourglass ? size * 1.3 : size)
        }
    }
}
