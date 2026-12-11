import SwiftUI

/// A line of the full card's details: its sign in a column of one width, so the words of every line start together
struct MarkDetailLabelStyle: LabelStyle {
    func makeBody(configuration: Configuration) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 7) {
            configuration.icon
                .frame(width: 14)
            configuration.title
        }
    }
}
