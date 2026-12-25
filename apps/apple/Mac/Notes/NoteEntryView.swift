import FocusKit
import SwiftUI

/// The panel's face: the session, its note, the link line, the section and one line.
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
            LinkLine(entry: entry, added: linkAdded)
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
        .task { await entry.loadLink() }
    }

    /// A typed line stays: the panel closes only when nothing else waits in it.
    private func linkAdded() {
        if !entry.hasLine { close() }
    }

    private func add() {
        Task { if await entry.add() { close() } }
    }
}
