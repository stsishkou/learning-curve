/// What Later does next, for its button to say before the press
public enum PutOff: Equatable, Sendable {
    /// Later the same day, by about so many minutes
    case minutes(Int)
    /// To this start on another day, Minsk wall-clock
    case to(String)
}
