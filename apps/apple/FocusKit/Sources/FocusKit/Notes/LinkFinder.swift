/// Looks up what the note panel's link line offers, from the front browser's tab and the clipboard. Opening the
/// panel never lets macOS ask about the browser; only Take the link does.
public struct LinkFinder {
    /// Reads the front browser's tab, letting macOS ask the person when told; nil when no browser was in front
    private let tab: ((_ ask: Bool) async -> TabReading)?
    private let clipboardHasLink: () async -> Bool

    public init(tab: ((_ ask: Bool) async -> TabReading)?, clipboardHasLink: @escaping () async -> Bool) {
        self.tab = tab
        self.clipboardHasLink = clipboardHasLink
    }

    /// What the line shows before the tab is read
    public var first: LinkOffer { tab == nil ? .none : .looking }

    /// As the panel opens
    nonisolated(nonsending) public func opening() async -> LinkOffer {
        await offer(asking: false)
    }

    /// On Take the link
    nonisolated(nonsending) public func taking() async -> LinkOffer {
        await offer(asking: true)
    }

    nonisolated(nonsending) private func offer(asking: Bool) async -> LinkOffer {
        let reading = await tab?(asking)
        return LinkOffer.pick(reading, clipboardHasLink: await clipboardHasLink())
    }
}
