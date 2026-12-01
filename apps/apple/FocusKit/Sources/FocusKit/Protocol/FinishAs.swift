/// How a long run is logged: all of it as measured, or the minutes the person recalls
public enum FinishAs: Codable, Equatable, Sendable {
    case measured
    case recalled(Double)

    private enum CodingKeys: String, CodingKey { case recalled }

    public init(from decoder: any Decoder) throws {
        if let word = try? decoder.singleValueContainer().decode(String.self) {
            guard word == "measured" else {
                throw DecodingError.dataCorrupted(.init(codingPath: decoder.codingPath, debugDescription: word))
            }
            self = .measured
            return
        }
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self = .recalled(try container.decode(Double.self, forKey: .recalled))
    }

    public func encode(to encoder: any Encoder) throws {
        switch self {
        case .measured:
            var container = encoder.singleValueContainer()
            try container.encode("measured")
        case .recalled(let minutes):
            var container = encoder.container(keyedBy: CodingKeys.self)
            try container.encode(minutes, forKey: .recalled)
        }
    }
}
