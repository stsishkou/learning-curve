// Draws the app's icon: `swift Config/AppIcon.swift Mac/Assets.xcassets/AppIcon.appiconset`, from `apps/apple`.
// The picture is the reminder mark at home: the learning curve, and at its head a mark in the colour of a time
// that ran out, sending rings as the sonar does.
import AppKit
import SwiftUI

struct Icon: View {
    private let indigo = Color(red: 0.43, green: 0.48, blue: 1)

    /// The curve's point `part`, 0…1, of the way along: slow, then steep, then level
    private func point(_ part: Double) -> CGPoint {
        func rise(_ at: Double) -> Double { 1 / (1 + exp(-10 * (at - 0.5))) }
        let risen = (rise(part) - rise(0)) / (rise(1) - rise(0))
        return CGPoint(x: 200 + 470 * part, y: 760 - 400 * risen)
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
        let mark = point(1)
        ZStack {
            shape
                .fill(
                    LinearGradient(
                        colors: [Color(red: 0.17, green: 0.17, blue: 0.3), Color(red: 0.04, green: 0.04, blue: 0.09)],
                        startPoint: .top, endPoint: .bottom
                    )
                )
                .shadow(color: .black.opacity(0.3), radius: 10, y: 10)
                .frame(width: 824, height: 824)
            Canvas { context, _ in
                // The glow has no edge: it fades on a bell curve, as the smudge does.
                let stops = (0...12).map { step -> Gradient.Stop in
                    let part = Double(step) / 12
                    let left = part >= 1 ? 0 : exp(-pow(part / 0.42, 2))
                    return Gradient.Stop(color: ember.opacity(0.8 * left), location: part)
                }
                let reach = 330.0
                context.fill(disc(mark, reach), with: .radialGradient(Gradient(stops: stops), center: mark, startRadius: 0, endRadius: reach))
                // Drawn thick, so the curve is still a curve at the size of a list row.
                context.stroke(
                    curve(from: 0, to: 1),
                    with: .linearGradient(
                        Gradient(colors: [indigo.opacity(0.55), Color(red: 0.62, green: 0.66, blue: 1)]),
                        startPoint: point(0), endPoint: mark
                    ),
                    style: StrokeStyle(lineWidth: 72, lineCap: .round)
                )
                context.stroke(disc(mark, 150), with: .color(ember.opacity(0.75)), lineWidth: 16)
                context.stroke(disc(mark, 222), with: .color(ember.opacity(0.35)), lineWidth: 12)
                context.fill(
                    disc(mark, 84),
                    with: .radialGradient(
                        Gradient(colors: [.white, Color(red: 1, green: 0.86, blue: 0.5), ember]),
                        center: CGPoint(x: mark.x - 14, y: mark.y - 18), startRadius: 6, endRadius: 96
                    )
                )
            }
            .mask { shape.frame(width: 824, height: 824) }
        }
        .frame(width: 1024, height: 1024)
    }

    private let ember = Color(red: 1, green: 0.58, blue: 0.16)

    private func disc(_ middle: CGPoint, _ radius: Double) -> Path {
        Path(ellipseIn: CGRect(x: middle.x - radius, y: middle.y - radius, width: 2 * radius, height: 2 * radius))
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
