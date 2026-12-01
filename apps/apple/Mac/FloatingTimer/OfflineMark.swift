import SwiftUI

struct OfflineMark: View {
    var body: some View {
        Image(systemName: "wifi.slash")
            .font(.system(size: 10, weight: .bold))
            .foregroundStyle(.white.opacity(0.8))
            .accessibilityLabel(Text("No connection. The timer keeps counting."))
    }
}
