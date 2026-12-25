import Testing

@testable import FocusKit

@Suite struct DayHintTests {
    private func progress(
        today: Double = 120, limit: Double? = nil, weekDone: Double = 120, pace: Double? = nil,
        planned: String? = nil, finish: String? = nil, weekShare: Double? = nil, pulledDays: Int = 0
    ) -> StudyProgress {
        StudyProgress(
            today: DayCount(planned: today, done: today, spent: today, pulled: 0),
            week: WeekCount(planned: 600, done: weekDone, budget: 720),
            dayLimit: limit, pace: pace, streak: 2, planned: planned, finish: finish, weekShare: weekShare,
            days: (0..<14).map {
                ProgressDay(day: "2026-11-\(String(format: "%02d", 17 + $0))", planned: 60, done: 60, pulled: $0 < pulledDays ? 60 : 0)
            }
        )
    }

    @Test func aPlainDaySaysNothing() {
        #expect(DayHint.of(progress(pace: 1, planned: "2027-03-01", finish: "2027-03-01")).isEmpty)
    }

    @Test func theDaysBetweenTwoDatesAreCounted() {
        #expect(MinskDay.number("1970-01-01") == 0)
        #expect(MinskDay.number("2026-12-02") == MinskDay.number("2026-11-30").map { $0 + 2 })
        #expect(MinskDay.number("2028-03-01") == MinskDay.number("2028-02-28").map { $0 + 2 })
        #expect(MinskDay.number("soon") == nil)
    }

    @Test func eachNumberOutOfLineGivesItsHint() {
        #expect(DayHint.of(progress(today: 240, limit: 180)) == [.overDayLimit(minutes: 180)])
        #expect(DayHint.of(progress(weekDone: 720)) == [.weekDone(minutes: 720)])
        #expect(DayHint.of(progress(pulledDays: 2)).isEmpty)
        #expect(DayHint.of(progress(pulledDays: 4)) == [.roomInDay(days: 4, of: 14)])
        #expect(DayHint.of(progress(pace: 0.84)) == [.quicker(percent: 84)])
        #expect(DayHint.of(progress(pace: 1.2)) == [.slower(percent: 120)])
        #expect(DayHint.of(progress(pace: 1, planned: "2027-03-12", finish: "2027-02-26")) == [.early(days: 14)])
        #expect(DayHint.of(progress(pace: 1, planned: "2027-03-12", finish: "2027-03-15")) == [.late(days: 3)])
    }

    /// From four worked weeks the forecast takes the share of their work they did, and the line names it in percent
    /// (SC-forecast-week-reported)
    @Test func theWeekShareIsNamedOnceItIsTheWorkedWeeks() {
        #expect(
            DayHint.of(progress(pace: 1, planned: "2027-03-12", finish: "2027-03-15", weekShare: 0.81))
                == [.late(days: 3, share: 81)]
        )
        #expect(
            DayHint.of(progress(pace: 1, planned: "2027-03-12", finish: "2027-02-26", weekShare: 0.81))
                == [.early(days: 14, share: 81)]
        )
    }

    /// Without a pace the forecast is the plan at ×1: days over are the missed sessions carried on, not a pace
    @Test func daysOverWithoutAPaceAreTheMissedSessions() {
        #expect(DayHint.of(progress(planned: "2027-03-12", finish: "2027-03-15")) == [.lateAsPlanned(days: 3)])
    }

    @Test func noMoreThanThreeAreGivenTheMostPressingFirst() {
        let hints = DayHint.of(
            progress(today: 240, limit: 180, weekDone: 720, pace: 0.8, planned: "2027-03-12", finish: "2027-03-01", pulledDays: 5)
        )
        #expect(hints == [.overDayLimit(minutes: 180), .weekDone(minutes: 720), .roomInDay(days: 5, of: 14)])
    }
}
