/// A session's own reminder: minutes before its start, or none at all. In the protocol a number, or `"off"`.
public enum SessionReminder: Codable, Equatable, Sendable {
    case off
    case minutes(Double)

    public init(from decoder: any Decoder) throws {
        let value = try decoder.singleValueContainer()
        if let minutes = try? value.decode(Double.self) {
            self = .minutes(minutes)
        } else if try value.decode(String.self) == "off" {
            self = .off
        } else {
            throw DecodingError.dataCorruptedError(in: value, debugDescription: "a reminder is minutes or \"off\"")
        }
    }

    public func encode(to encoder: any Encoder) throws {
        var value = encoder.singleValueContainer()
        switch self {
        case .off: try value.encode("off")
        case .minutes(let minutes): try value.encode(minutes)
        }
    }
}
