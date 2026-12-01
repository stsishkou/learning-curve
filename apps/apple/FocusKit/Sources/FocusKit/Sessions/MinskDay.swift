import Foundation

/// The plan's days are Minsk's, whatever zone the Mac is in.
public enum MinskDay {
    private static let offset = 3 * 3_600_000.0
    private static let whole = 86_400_000.0

    /// `YYYY-MM-DD` of `now`, epoch ms on the server's clock, or of the day `ahead` days after it
    public static func of(_ now: Double, ahead: Int = 0) -> String {
        let days = Int(((now + offset) / whole).rounded(.down)) + ahead
        // Days since 1970 to a civil date, by Howard Hinnant's algorithm: no calendar or zone of this Mac is asked.
        let shifted = days + 719_468
        let era = (shifted >= 0 ? shifted : shifted - 146_096) / 146_097
        let dayOfEra = shifted - era * 146_097
        let yearOfEra = (dayOfEra - dayOfEra / 1460 + dayOfEra / 36_524 - dayOfEra / 146_096) / 365
        let dayOfYear = dayOfEra - (365 * yearOfEra + yearOfEra / 4 - yearOfEra / 100)
        let turned = (5 * dayOfYear + 2) / 153
        let day = dayOfYear - (153 * turned + 2) / 5 + 1
        let month = turned < 10 ? turned + 3 : turned - 9
        let year = yearOfEra + era * 400 + (month <= 2 ? 1 : 0)
        return String(format: "%04d-%02d-%02d", year, month, day)
    }

    public static func after(_ now: Double) -> String { of(now, ahead: 1) }

    /// `YYYY-MM-DDTHH:mm` of `now`, as the plan writes its hours
    public static func local(_ now: Double) -> String {
        let shifted = now + offset
        let minutes = Int(((shifted - (shifted / whole).rounded(.down) * whole) / 60_000).rounded(.down))
        return of(now) + String(format: "T%02d:%02d", minutes / 60, minutes % 60)
    }
}
