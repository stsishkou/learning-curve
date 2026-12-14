/// What the note panel's link line offers: the front tab, a question for macOS, or the clipboard's link.
public enum LinkOffer: Equatable, Sendable {
    case none
    /// The front browser's tab is being read; the panel does not wait for it.
    case looking
    /// The front tab, shown as its title and host before it is added
    case tab(BrowserTab)
    /// The browser was never asked: a press asks macOS, once per browser.
    case ask
    /// A web address is on the clipboard; `refused` when the browser said no, so the line says how to allow it.
    case clipboard(refused: Bool)
    /// The browser said no and the clipboard holds no link: the line says how to allow it.
    case refused

    /// The tab first; the clipboard when no tab gives a link. `reading` is nil when no browser was in front.
    public static func pick(_ reading: TabReading?, clipboardHasLink: Bool) -> LinkOffer {
        switch reading {
        case .tab(let tab)?: .tab(tab)
        case .notAsked?: .ask
        case .refused?: clipboardHasLink ? .clipboard(refused: true) : .refused
        case .nothing?, nil: clipboardHasLink ? .clipboard(refused: false) : .none
        }
    }
}
