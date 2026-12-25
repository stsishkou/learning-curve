/// A walk the wander takes a fly on: a fly does not slide.
struct MarkCrawl: Equatable {
    /// Radians it walks, 0 to the right, clockwise on a screen
    var heading: Double
    /// Points it has walked since it set off, for its legs to keep step with
    var walked: Double
}
