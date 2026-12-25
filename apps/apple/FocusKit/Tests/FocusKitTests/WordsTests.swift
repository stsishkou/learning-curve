import Foundation
import Testing

/// The Mac app says missed and skipped in the planner's words (LOOK-words, MAC-row-outcome): the planner's message
/// files and the app's string catalog are read as they are, so a drift on either side fails here.
@Suite struct WordsTests {
    private static let root: URL = {
        var url = URL(filePath: #filePath)
        for _ in 0..<6 { url.deleteLastPathComponent() }
        return url
    }()

    private static let languages = ["ru", "en", "es"]

    /// The catalog's text of `key` in `language`; the key itself where English keeps it
    private func mac(_ key: String, _ language: String) throws -> String? {
        let data = try Data(contentsOf: Self.root.appending(path: "apps/apple/Mac/Localizable.xcstrings"))
        let catalog = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        let strings = catalog?["strings"] as? [String: Any]
        guard let entry = strings?[key] as? [String: Any] else { return nil }
        let localizations = entry["localizations"] as? [String: Any]
        let unit = (localizations?[language] as? [String: Any])?["stringUnit"] as? [String: Any]
        return unit?["value"] as? String ?? (language == "en" ? key : nil)
    }

    /// Every text of the catalog in `language`
    private func macTexts(_ language: String) throws -> [String] {
        let data = try Data(contentsOf: Self.root.appending(path: "apps/apple/Mac/Localizable.xcstrings"))
        let catalog = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        let strings = catalog?["strings"] as? [String: Any] ?? [:]
        return try strings.keys.compactMap { try mac($0, language) }
    }

    /// The planner's message `key` in `language`, with a capital first letter as a label of the app has
    private func planner(_ key: String, _ language: String) throws -> String? {
        let data = try Data(contentsOf: Self.root.appending(path: "packages/i18n/messages/\(language).json"))
        let messages = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        guard let text = messages?[key] as? String else { return nil }
        return text.prefix(1).uppercased() + text.dropFirst()
    }

    @Test func missedAndSkippedReadAsThePlannerSaysThem() throws {
        for language in Self.languages {
            let missed = try planner("missed", language)
            let skipped = try planner("skipped_mark", language)
            #expect(missed != nil && skipped != nil)
            #expect(try mac("Missed", language) == missed, "\(language)")
            #expect(try mac("Skipped", language) == skipped, "\(language)")
        }
    }

    @Test func theWordsThePlannerDroppedForMissedAreGone() throws {
        let gone: [String: [String]] = [
            "ru": ["без отметки", #"пропущенн\S* (занят|сесси)"#],
            "en": [#"\bmissed\b"#],
            "es": ["perdid"],
        ]
        for (language, patterns) in gone {
            let found = try macTexts(language).filter { text in
                patterns.contains { text.range(of: $0, options: [.regularExpression, .caseInsensitive]) != nil }
            }
            #expect(found.isEmpty, "\(language): \(found)")
        }
    }
}
