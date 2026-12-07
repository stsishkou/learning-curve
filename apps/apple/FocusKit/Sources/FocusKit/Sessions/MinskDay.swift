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

    /// Days since 1970 of the day written `YYYY-MM-DD`, to count the days between two of them; nil for anything else
    public static func number(_ day: String) -> Int? {
        let parts = day.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3, (1...12).contains(parts[1]), (1...31).contains(parts[2]) else { return nil }
        let year = parts[1] <= 2 ? parts[0] - 1 : parts[0]
        let era = (year >= 0 ? year : year - 399) / 400
        let yearOfEra = year - era * 400
        let dayOfYear = (153 * (parts[1] > 2 ? parts[1] - 3 : parts[1] + 9) + 2) / 5 + parts[2] - 1
        let dayOfEra = yearOfEra * 365 + yearOfEra / 4 - yearOfEra / 100 + dayOfYear
        return era * 146_097 + dayOfEra - 719_468
    }

    /// Epoch ms of the moment written `YYYY-MM-DDTHH:mm`, as the plan writes its hours; nil for anything else
    public static func moment(_ local: String) -> Double? {
        let parts = local.split(separator: "T", omittingEmptySubsequences: false)
        guard parts.count == 2, let day = number(String(parts[0])) else { return nil }
        let clock = parts[1].split(separator: ":", omittingEmptySubsequences: false).map { Int($0) }
        guard clock.count == 2, let hour = clock[0], let minute = clock[1], (0..<24).contains(hour),
            (0..<60).contains(minute)
        else { return nil }
        return Double(day) * whole + Double(hour * 60 + minute) * 60_000 - offset
    }

    public static func after(_ now: Double) -> String { of(now, ahead: 1) }

    /// `YYYY-MM-DDTHH:mm` of `now`, as the plan writes its hours
    public static func local(_ now: Double) -> String {
        let shifted = now + offset
        let minutes = Int(((shifted - (shifted / whole).rounded(.down) * whole) / 60_000).rounded(.down))
        return of(now) + String(format: "T%02d:%02d", minutes / 60, minutes % 60)
    }
}
