/// A link's title as the note takes it: trimmed, and cut at 200 characters, well within the 512 the server allows
public enum LinkTitle {
    public static let limit = 200

    public static func cut(_ title: String?) -> String? {
        let trimmed = title?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        guard !trimmed.isEmpty else { return nil }
        return trimmed.count > limit ? String(trimmed.prefix(limit)) + "…" : trimmed
    }
}
