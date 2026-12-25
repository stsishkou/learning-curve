/// The note of the session a uid belongs to, with the title the app shows it under; `note` is nil before the first line
public struct SessionNoteView: Decodable, Sendable, Equatable {
    public var key: String
    public var title: String
    public var note: SessionNote?
}
