// Draws the app's icon: `swift Config/AppIcon.swift Mac/Assets.xcassets/AppIcon.appiconset`, from `apps/apple`.
// The picture is the reminder mark at home: the learning curve, a smudge where the learner stands on it, and the
// tiny countdown under the smudge.
import AppKit
import SwiftUI

struct Icon: View {
    private let indigo = Color(red: 0.43, green: 0.48, blue: 1)

    /// The curve's point `part`, 0…1, of the way along: slow, then steep, then level
    private func point(_ part: Double) -> CGPoint {
        func rise(_ at: Double) -> Double { 1 / (1 + exp(-10 * (at - 0.5))) }
        let risen = (rise(part) - rise(0)) / (rise(1) - rise(0))
        return CGPoint(x: 215 + 594 * part, y: 730 - 400 * risen)
    }

    private func curve(from: Double, to: Double) -> Path {
        var path = Path()
        for step in 0...80 {
            let at = point(from + (to - from) * Double(step) / 80)
            if step == 0 { path.move(to: at) } else { path.addLine(to: at) }
        }
        return path
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 185, style: .continuous)
        let now = 0.62
        let mark = point(now)
        ZStack {
            shape
                .fill(
                    LinearGradient(
                        colors: [Color(red: 0.15, green: 0.15, blue: 0.23), Color(red: 0.04, green: 0.04, blue: 0.08)],
                        startPoint: .top, endPoint: .bottom
                    )
                )
                .shadow(color: .black.opacity(0.3), radius: 10, y: 10)
                .frame(width: 824, height: 824)
            Canvas { context, _ in
                context.stroke(
                    curve(from: now, to: 1), with: .color(indigo.opacity(0.35)),
                    style: StrokeStyle(lineWidth: 30, lineCap: .round, dash: [2, 58])
                )
                context.stroke(
                    curve(from: 0, to: now),
                    with: .linearGradient(
                        Gradient(colors: [indigo.opacity(0.45), indigo]), startPoint: point(0), endPoint: mark
                    ),
                    style: StrokeStyle(lineWidth: 34, lineCap: .round)
                )
                // The smudge has no edge: it fades on a bell curve, as the mark does.
                let stops = (0...12).map { step -> Gradient.Stop in
                    let part = Double(step) / 12
                    let left = part >= 1 ? 0 : exp(-pow(part / 0.42, 2))
                    return Gradient.Stop(color: Color(red: 0.86, green: 0.88, blue: 1).opacity(left), location: part)
                }
                let reach = 270.0
                context.fill(
                    Path(ellipseIn: CGRect(x: mark.x - reach, y: mark.y - reach, width: 2 * reach, height: 2 * reach)),
                    with: .radialGradient(Gradient(stops: stops), center: mark, startRadius: 0, endRadius: reach)
                )
            }
            .mask { shape.frame(width: 824, height: 824) }
            Text(verbatim: "4:12")
                .font(.system(size: 112, weight: .bold, design: .rounded))
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.92))
                .position(x: mark.x + 75, y: mark.y + 215)
        }
        .frame(width: 1024, height: 1024)
    }
}

MainActor.assumeIsolated {
    let folder = URL(filePath: CommandLine.arguments.dropFirst().first ?? ".")
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    var images: [[String: String]] = []
    for size in [16, 32, 128, 256, 512] {
        for scale in [1, 2] {
            let renderer = ImageRenderer(content: Icon())
            renderer.scale = Double(size * scale) / 1024
            let name = "icon-\(size)\(scale == 2 ? "@2x" : "").png"
            guard let image = renderer.cgImage else { fatalError("no picture for \(name)") }
            let data = NSBitmapImageRep(cgImage: image).representation(using: .png, properties: [:])
            try? data?.write(to: folder.appending(path: name))
            images.append(["idiom": "mac", "size": "\(size)x\(size)", "scale": "\(scale)x", "filename": name])
        }
    }
    let contents: [String: Any] = ["images": images, "info": ["author": "xcode", "version": 1]]
    let json = try? JSONSerialization.data(withJSONObject: contents, options: [.prettyPrinted, .sortedKeys])
    try? json?.write(to: folder.appending(path: "Contents.json"))
}
