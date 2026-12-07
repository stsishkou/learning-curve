import SwiftUI

/// A calendar's label, as small as a tag on a folder
struct LabelChip: View {
    var text: String

    var body: some View {
        Text(verbatim: text)
            .font(.caption2.weight(.medium))
            .lineLimit(1)
            .padding(.horizontal, 6)
            .padding(.vertical, 1)
            .background(.quaternary, in: .capsule)
    }
}
