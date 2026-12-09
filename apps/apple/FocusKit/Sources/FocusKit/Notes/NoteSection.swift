/// The sections of a session's note, each a `##` heading the server writes in the note's own language
public enum NoteSection: String, Codable, Sendable, CaseIterable {
    case done, key, questions, next, resources
}
