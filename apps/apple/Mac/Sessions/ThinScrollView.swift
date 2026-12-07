import SwiftUI

/// A scroll view with a bar of its own. The system's bar is as wide as the pointing device asks: with a mouse it
/// stays in sight and takes 17 points of a narrow window from the rows.
struct ThinScrollView<Content: View>: View {
    @ViewBuilder var content: Content
    @State private var span = ScrollSpan()
    @State private var hovered = false
    @State private var scrolling = false

    var body: some View {
        ScrollView { content }
            .scrollIndicators(.never)
            .scrollBounceBehavior(.basedOnSize)
            .onScrollGeometryChange(for: ScrollSpan.self) { ScrollSpan($0) } action: { _, now in span = now }
            .onScrollPhaseChange { _, phase in scrolling = phase != .idle }
            .overlay(alignment: .topTrailing) { ScrollThumb(span: span, shown: hovered || scrolling) }
            .onHover { hovered = $0 }
    }
}
