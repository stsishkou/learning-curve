import AppKit
import FocusKit
import SwiftUI

/// What a right click on a row of the list offers: the row's own buttons in words, and its way to the planner.
struct SessionMenu: View {
    let session: FocusSession
    let model: AppModel

    var body: some View {
        let watch = model.focus.snapshot?.state.watch
        let timed = watch?.uid == session.uid
        let running = timed && watch?.startedAt != nil
        let locked = model.focus.waiting || !model.focus.canCommand
        if session.state == .open {
            Button(running ? "Pause" : timed ? "Resume" : "Start", systemImage: running ? "pause.fill" : "play.fill") {
                model.press(running ? .pause : .start(uid: session.uid))
            }
            .disabled(locked || (!timed && watch?.startedAt != nil))
            if timed {
                Button("Finish", systemImage: "checkmark") { model.press(.finish(nil)) }
                    .disabled(locked || !model.canFinish)
            }
            Divider()
        }
        if session.state == .done {
            Button("Continue", systemImage: "arrow.uturn.backward") { model.press(.reopen(uid: session.uid)) }
                .disabled(locked || watch != nil)
            Divider()
        }
        Button("Add to the note…", systemImage: "square.and.pencil") { model.addNote(for: session) }
        Button("Open in the planner", systemImage: "arrow.up.forward") {
            PlannerOpener.open(event: session.uid, settings: model.settings)
        }
        Button("Copy the title", systemImage: "doc.on.doc", action: copy)
    }

    private func copy() {
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(session.title, forType: .string)
    }
}
