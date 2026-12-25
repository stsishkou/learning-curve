import SwiftUI

/// The picture of a reading. The digits face has none: whoever shows the time shows it larger instead.
/// It is decoration to assistive technology; the time beside it carries the meaning.
public struct FaceView: View {
    private let kind: FaceKind
    private let reading: Reading
    private let still: Bool
    private let compact: Bool
    private let tint: Color

    public init(kind: FaceKind, reading: Reading, still: Bool, compact: Bool = false, tint: Color = .accentColor) {
        self.kind = kind
        self.reading = reading
        self.still = still
        self.compact = compact
        self.tint = tint
    }

    public var body: some View {
        Group {
            switch kind {
            case .ring: RingFace(reading: reading, still: still, compact: compact, tint: tint)
            case .grid: GridFace(reading: reading, still: still, compact: compact, tint: tint)
            case .hourglass: HourglassFace(reading: reading, still: still, compact: compact, tint: tint)
            case .tide: TideFace(reading: reading, still: still, compact: compact, tint: tint)
            case .candle: CandleFace(reading: reading, still: still, compact: compact, tint: tint)
            case .sundown: SundownFace(reading: reading, still: still, compact: compact, tint: tint)
            case .fuse: FuseFace(reading: reading, still: still, compact: compact, tint: tint)
            case .digits: EmptyView()
            }
        }
        .accessibilityHidden(true)
    }
}
