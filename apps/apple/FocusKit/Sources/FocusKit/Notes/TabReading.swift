/// What reading the front browser's tab came to
public enum TabReading: Equatable, Sendable {
    case tab(BrowserTab)
    case notAsked
    case refused
    /// No window, no web page, no answer in time, or no browser
    case nothing

    /// Before the script runs, when macOS does not allow it
    public init(_ automation: Automation) {
        switch automation {
        case .notAsked: self = .notAsked
        case .refused: self = .refused
        case .allowed, .unavailable: self = .nothing
        }
    }

    /// From what the script answered, `{URL, title}`, or the number of the error it raised
    public init(answer: [String?]?, error: Int?) {
        switch error {
        case .some(-1743): self = .refused
        case .some(-1744): self = .notAsked
        case .some: self = .nothing
        case .none:
            let url = answer?.first ?? nil
            let title = answer.flatMap { $0.count > 1 ? $0[1] : nil }
            self = BrowserTab(url: url, title: title).map(TabReading.tab) ?? .nothing
        }
    }
}
