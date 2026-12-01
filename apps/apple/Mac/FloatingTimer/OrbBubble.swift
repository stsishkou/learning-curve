import SwiftUI

/// What does not fit in the ring: a question about a long run, or a line the person has to read. It hangs under
/// the ring only while there is something in it.
struct OrbBubble<Content: View>: View {
    var tint: Color
    @ViewBuilder var content: Content

    private let shape = RoundedRectangle(cornerRadius: 16, style: .continuous)

    var body: some View {
        content
            .padding(10)
            .frame(width: 196)
            .background(Color(white: 0.09).opacity(0.94), in: shape)
            .overlay { shape.strokeBorder(tint.opacity(0.5), lineWidth: 1) }
            .environment(\.colorScheme, .dark)
    }
}
