import FocusKit
import SwiftUI

/// The panel's face: the session, the section, one line, and a way to take the link from the clipboard.
struct NoteEntryView: View {
    @Bindable var entry: NoteEntry
    let close: () -> Void
    @SwiftUI.FocusState private var typing: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(verbatim: entry.session.title)
                .font(.headline)
                .lineLimit(2)
            if !entry.current.isEmpty {
                ScrollView {
                    Text(verbatim: entry.current)
                        .font(.callout.monospaced())
                        .textSelection(.enabled)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .frame(maxHeight: 160)
            }
            Picker("Section", selection: $entry.section) {
                ForEach(NoteSection.allCases, id: \.self) { Text($0.name) }
            }
            .pickerStyle(.segmented)
            .labelsHidden()
            TextField("A line for the note", text: $entry.text, axis: .vertical)
                .lineLimit(1...4)
                .focused($typing)
                .onSubmit(add)
            if let problem = entry.problem {
                Text(verbatim: problem)
                    .font(.caption)
                    .foregroundStyle(.red)
            }
            HStack {
                Button("Paste link", systemImage: "link", action: entry.pasteLink)
                Spacer()
                Button("Cancel", role: .cancel, action: close)
                    .keyboardShortcut(.cancelAction)
                Button("Add", action: add)
                    .disabled(!entry.canAdd)
            }
        }
        .padding(16)
        .frame(width: 440)
        .onAppear { typing = true }
        .task { await entry.load() }
    }

    private func add() {
        Task { if await entry.add() { close() } }
    }
}
