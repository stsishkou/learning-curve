import Foundation

/// The protocol's fixtures are the TypeScript side's own files: a drift fails here or there.
enum Fixtures {
    static let folder: URL = {
        var url = URL(filePath: #filePath)
        for _ in 0..<6 { url.deleteLastPathComponent() }
        return url.appending(path: "packages/plan-domain/src/focus/fixtures")
    }()

    static func data(_ name: String) throws -> Data {
        try Data(contentsOf: folder.appending(path: "\(name).json"))
    }

    static func decode<T: Decodable>(_ name: String, as type: T.Type = T.self) throws -> T {
        try JSONDecoder().decode(type, from: data(name))
    }

    /// The notes protocol's fixtures, beside the stopwatch's
    static let notes = folder.deletingLastPathComponent().deletingLastPathComponent()
        .appending(path: "notes/fixtures")

    static func noteData(_ name: String) throws -> Data {
        try Data(contentsOf: notes.appending(path: "\(name).json"))
    }

    static func decodeNote<T: Decodable>(_ name: String, as type: T.Type = T.self) throws -> T {
        try JSONDecoder().decode(type, from: noteData(name))
    }

    static func objects(_ name: String) throws -> [NSDictionary] {
        let parsed = try JSONSerialization.jsonObject(with: data(name))
        return parsed as? [NSDictionary] ?? []
    }
}
