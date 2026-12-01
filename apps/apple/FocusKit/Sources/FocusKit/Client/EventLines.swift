/// Reads a server-sent event stream a byte at a time, so an event cut anywhere by the network comes out whole.
/// `URLSession`'s own line sequence drops the blank lines that end an event.
public struct EventLines: Sendable {
    private var line: [UInt8] = []
    private var name = ""
    private var data: [String] = []

    public init() {}

    public mutating func feed(_ byte: UInt8) -> ServerEvent? {
        guard byte == UInt8(ascii: "\n") else {
            line.append(byte)
            return nil
        }
        if line.last == UInt8(ascii: "\r") { line.removeLast() }
        let text = String(decoding: line, as: UTF8.self)
        line.removeAll(keepingCapacity: true)
        return take(text)
    }

    public mutating func feed(_ text: String) -> [ServerEvent] {
        text.utf8.compactMap { feed($0) }
    }

    private mutating func take(_ text: String) -> ServerEvent? {
        if text.isEmpty {
            defer {
                name = ""
                data = []
            }
            return data.isEmpty ? nil : ServerEvent(name: name.isEmpty ? "message" : name, data: data.joined(separator: "\n"))
        }
        if text.hasPrefix(":") { return nil }
        let parts = text.split(separator: ":", maxSplits: 1, omittingEmptySubsequences: false)
        let field = parts.first.map(String.init) ?? ""
        var value = parts.count > 1 ? parts[1] : ""
        if value.hasPrefix(" ") { value = value.dropFirst() }
        switch field {
        case "event": name = String(value)
        case "data": data.append(String(value))
        default: break
        }
        return nil
    }
}
