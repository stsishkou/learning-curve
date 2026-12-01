@testable import FocusKit

/// One line of `transitions.json`: a state, a command, the state after
struct Transition: Decodable {
    var name: String
    var state: FocusState
    var command: FocusCommand
    var after: FocusState
}
