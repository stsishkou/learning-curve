import Foundation

/// A button of a notification that a block ended
enum BlockAnswer: String {
    case takeBreak = "break"
    case later = "skip"
    case finish
    case work

    var title: String {
        switch self {
        case .takeBreak: String(localized: "Take a break")
        case .later: String(localized: "Later")
        case .finish: String(localized: "Finish")
        case .work: String(localized: "Back to work")
        }
    }
}
