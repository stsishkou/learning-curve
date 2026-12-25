import FocusKit
import SwiftUI

/// What the mark's card says of a reminder
extension Reminder {
    var cardTitle: Text {
        switch reason {
        case .session(let session): Text(verbatim: session.topic)
        case .work: Text("Work block")
        case .rest: Text("Break")
        }
    }

    var cardLine: Text {
        let past = left < 0
        switch reason {
        case .session(let session):
            let hour = String(session.start.suffix(5))
            return past ? Text("Should have started at \(hour)") : Text("Starts at \(hour)")
        case .work: return past ? Text("Is over. Take a break.") : Text("Ends soon. A break is next.")
        case .rest: return past ? Text("Is over. Back to work.") : Text("Ends soon.")
        }
    }

    /// What a click does, where the card says it with a sign; nil when a click does nothing
    func act(startable: Bool) -> (name: LocalizedStringKey, symbol: String)? {
        if hidesOnPress { return ("Put it away", "checkmark") }
        guard startable else { return nil }
        return switch reason {
        case .session: ("Start", "play.fill")
        case .work: ("Take a break", "cup.and.saucer.fill")
        case .rest: ("Back to work", "play.fill")
        }
    }

    /// What a click does, said in full
    func clickHint(startable: Bool) -> Text {
        if hidesOnPress { return Text("Click to put the mark away until the event is over") }
        guard startable else { return Text("Read-only: a click starts nothing") }
        return switch reason {
        case .session: Text("Click to start it")
        case .work: Text("Click to take a break")
        case .rest: Text("Click to go back to work")
        }
    }

    /// `4:12` before the reminder's zero, `+0:31` past it
    var countdown: String {
        (left < 0 ? "+" : "") + TimeText.clock(abs(left))
    }
}
