import Foundation

/// Why a line could not be added from Shortcuts
enum NoteIntentError: Error, CustomLocalizedStringResourceConvertible {
    case noSession
    case noLink

    var localizedStringResource: LocalizedStringResource {
        switch self {
        case .noSession: "No session is timed or due now."
        case .noLink: "Neither the front tab nor the clipboard holds a web address."
        }
    }
}
