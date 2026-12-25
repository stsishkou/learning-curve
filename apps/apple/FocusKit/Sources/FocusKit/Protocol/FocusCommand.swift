/// One press. `revision` is the state's revision the screen saw; `at` is the moment of the press on the server's
/// clock, as the screen reckons it.
public struct FocusCommand: Codable, Equatable, Sendable {
    public var revision: Int
    public var at: Double
    public var press: FocusPress

    public init(revision: Int, at: Double, press: FocusPress) {
        self.revision = revision
        self.at = at
        self.press = press
    }

    private enum CodingKeys: String, CodingKey {
        case type, revision, at, uid, watch, rhythm, pull, minutes, push, to
        case finishAs = "as"
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        revision = try container.decode(Int.self, forKey: .revision)
        at = try container.decode(Double.self, forKey: .at)
        let type = try container.decode(String.self, forKey: .type)
        switch type {
        case "start":
            let uid = try container.decode(String.self, forKey: .uid)
            press = try container.decodeIfPresent(Bool.self, forKey: .pull) == true ? .take(uid: uid) : .start(uid: uid)
        case "pause": press = .pause
        case "reset": press = .reset
        case "finish": press = .finish(try container.decodeIfPresent(FinishAs.self, forKey: .finishAs))
        case "restore": press = .restore(try container.decode(FocusWatch.self, forKey: .watch))
        case "reopen": press = .reopen(uid: try container.decode(String.self, forKey: .uid))
        case "rhythm": press = .rhythm(try container.decode(FocusRhythm.self, forKey: .rhythm))
        case "break": press = .takeBreak
        case "skip": press = .skip
        case "postpone":
            if let start = try container.decodeIfPresent(String.self, forKey: .to) {
                press = .postponeTo(uid: try container.decode(String.self, forKey: .uid), start: start)
                return
            }
            press = .postpone(
                uid: try container.decode(String.self, forKey: .uid),
                minutes: try container.decode(Int.self, forKey: .minutes),
                push: try container.decodeIfPresent(Bool.self, forKey: .push) == true
            )
        default:
            throw DecodingError.dataCorruptedError(forKey: .type, in: container, debugDescription: type)
        }
    }

    public func encode(to encoder: any Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(revision, forKey: .revision)
        try container.encode(at, forKey: .at)
        switch press {
        case .start(let uid):
            try container.encode("start", forKey: .type)
            try container.encode(uid, forKey: .uid)
        case .take(let uid):
            try container.encode("start", forKey: .type)
            try container.encode(uid, forKey: .uid)
            try container.encode(true, forKey: .pull)
        case .pause: try container.encode("pause", forKey: .type)
        case .reset: try container.encode("reset", forKey: .type)
        case .finish(let how):
            try container.encode("finish", forKey: .type)
            try container.encodeIfPresent(how, forKey: .finishAs)
        case .restore(let watch):
            try container.encode("restore", forKey: .type)
            try container.encode(watch, forKey: .watch)
        case .reopen(let uid):
            try container.encode("reopen", forKey: .type)
            try container.encode(uid, forKey: .uid)
        case .rhythm(let rhythm):
            try container.encode("rhythm", forKey: .type)
            try container.encode(rhythm, forKey: .rhythm)
        case .takeBreak: try container.encode("break", forKey: .type)
        case .skip: try container.encode("skip", forKey: .type)
        case .postpone(let uid, let minutes, let push):
            try container.encode("postpone", forKey: .type)
            try container.encode(uid, forKey: .uid)
            try container.encode(minutes, forKey: .minutes)
            if push { try container.encode(true, forKey: .push) }
        case .postponeTo(let uid, let start):
            try container.encode("postpone", forKey: .type)
            try container.encode(uid, forKey: .uid)
            try container.encode(start, forKey: .to)
        }
    }
}
