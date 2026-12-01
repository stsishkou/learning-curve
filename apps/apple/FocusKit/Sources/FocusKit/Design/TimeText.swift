public enum TimeText {
    /// `24:10`, and `1:02:03` from an hour on; seconds are floored so a face never runs ahead of the stopwatch.
    public static func clock(_ ms: Double) -> String {
        let total = Int(max(0, ms) / 1000)
        let (hours, minutes, seconds) = (total / 3600, total / 60 % 60, total % 60)
        let pad = { (value: Int) in value < 10 ? "0\(value)" : "\(value)" }
        return hours > 0 ? "\(hours):\(pad(minutes)):\(pad(seconds))" : "\(minutes):\(pad(seconds))"
    }
}
