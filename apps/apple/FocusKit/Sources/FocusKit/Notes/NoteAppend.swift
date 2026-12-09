/// One line for a session's note. The app never edits a note: the server puts the line under its section, adds the
/// time to a Done line and writes a link with its title as a Markdown link.
public struct NoteAppend: Codable, Sendable, Equatable {
    public var uid: String
    public var section: NoteSection
    public var text: String
    /// The title of a link, for a Resources line
    public var title: String?
    /// The language of a heading the note does not have yet: `ru`, `en` or `es`
    public var locale: String?

    public init(uid: String, section: NoteSection, text: String, title: String? = nil, locale: String? = nil) {
        self.uid = uid
        self.section = section
        self.text = text
        self.title = title
        self.locale = locale
    }

    /// The languages a note's headings are written in
    public static let locales: Set<String> = ["ru", "en", "es"]

    /// The language of the app's own text, when the server writes headings in it; nil leaves it to the server
    public static func locale(of language: String?) -> String? {
        guard let code = language?.split(separator: "-").first.map(String.init)?.lowercased() else { return nil }
        return locales.contains(code) ? code : nil
    }
}
