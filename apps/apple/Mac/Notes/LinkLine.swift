import AppKit
import FocusKit
import SwiftUI

/// The panel's offer of one link for Resources: the front tab, shown before it is added; a press that lets macOS ask
/// for the browser; how to allow a browser that was refused; or the link on the clipboard.
struct LinkLine: View {
    let entry: NoteEntry
    /// The link is in the note: the panel closes unless a line is typed.
    let added: () -> Void

    var body: some View {
        if entry.offer != .none {
            VStack(alignment: .leading, spacing: 8) {
                switch entry.offer {
                case .none:
                    EmptyView()
                case .tab(let tab):
                    row(icon: browserIcon) {
                        Text(verbatim: tab.title ?? tab.host)
                            .fontWeight(.medium)
                            .lineLimit(2)
                        if tab.title != nil {
                            Text(verbatim: tab.host)
                                .font(.caption)
                                .foregroundStyle(.secondary)
                                .lineLimit(1)
                        }
                    } action: {
                        addButton
                    }
                    .help(Text("From the front tab of \(entry.browser?.name ?? "")"))
                case .ask:
                    row(icon: browserIcon) {
                        Text("The link of the open tab in \(entry.browser?.name ?? "")")
                            .fontWeight(.medium)
                        Text("macOS asks for permission once.")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    } action: {
                        Button("Take the link", action: takeLink)
                    }
                case .clipboard(let refused):
                    if refused { refusal }
                    row(icon: Image(systemName: "doc.on.clipboard")) {
                        Text("A link is on the clipboard")
                            .fontWeight(.medium)
                    } action: {
                        addButton
                    }
                case .refused:
                    refusal
                }
            }
            .padding(10)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(.quinary, in: .rect(cornerRadius: 8))
        }
    }

    private var browserIcon: Image {
        entry.browser?.icon.map(Image.init(nsImage:)) ?? Image(systemName: "safari")
    }

    private func row(
        icon: Image, @ViewBuilder words: () -> some View, @ViewBuilder action: () -> some View
    ) -> some View {
        HStack(spacing: 10) {
            icon
                .resizable()
                .scaledToFit()
                .frame(width: 22, height: 22)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2, content: words)
                .accessibilityElement(children: .combine)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, alignment: .leading)
            action()
        }
    }

    /// Once the link is in the note, the button says so and stays where it was.
    @ViewBuilder
    private var addButton: some View {
        if entry.linkAdded {
            Label("Added to Resources", systemImage: "checkmark")
                .foregroundStyle(.secondary)
        } else {
            Button("Add to Resources", systemImage: "plus", action: addLink)
                .keyboardShortcut("l", modifiers: .command)
                .disabled(!entry.canAddLink)
                .help(Text(verbatim: "⌘L"))
        }
    }

    private var refusal: some View {
        HStack(alignment: .top, spacing: 10) {
            browserIcon
                .resizable()
                .scaledToFit()
                .frame(width: 22, height: 22)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 6) {
                Text(
                    "No access to the tabs of \(entry.browser?.name ?? ""). To allow it: System Settings → Privacy & Security → Automation → Learning Curve."
                )
                .font(.callout)
                .fixedSize(horizontal: false, vertical: true)
                Button("Open settings", action: openAutomation)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private func takeLink() {
        Task { await entry.takeLink() }
    }

    private func addLink() {
        Task { if await entry.addLink() { added() } }
    }

    private func openAutomation() {
        guard let pane = URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_Automation") else {
            return
        }
        NSWorkspace.shared.open(pane)
    }
}
