import CoreGraphics
import Testing

@testable import FocusKit

@Suite struct FlyPoseTests {
    private func moments(_ seconds: Double = 120) -> StrideThrough<Double> {
        stride(from: 500.0, through: 500 + seconds, by: 1.0 / 30)
    }

    @Test func theFlyNeverLeavesItsPlace() {
        for urgency in [0.0, 0.5, 1] {
            for time in moments() {
                let offset = FlyPose(time: time, urgency: urgency, overdue: urgency).offset
                #expect(hypot(offset.width, offset.height) <= 1.000_001)
            }
        }
    }

    @Test func itSitsStillBetweenItsRuns() {
        var sitting = 0
        var frames = 0
        var before = FlyPose(time: 499.99, urgency: 0, overdue: 0)
        for time in moments() {
            let pose = FlyPose(time: time, urgency: 0, overdue: 0)
            frames += 1
            if pose.offset == before.offset {
                sitting += 1
                #expect(pose.run == 0)
            }
            before = pose
        }
        #expect(sitting > frames * 3 / 4)
        #expect(sitting < frames)
    }

    @Test func theLessTimeIsLeftTheMoreItRuns() {
        func running(_ urgency: Double) -> Int {
            moments().filter { FlyPose(time: $0, urgency: urgency, overdue: 0).run > 0 }.count
        }
        #expect(running(0) < running(0.5))
        #expect(running(0.5) < running(1))
    }

    @Test func itFacesTheWayItRuns() {
        for time in moments() {
            let pose = FlyPose(time: time, urgency: 1, overdue: 0)
            guard pose.run > 0.1, pose.run < 0.6 else { continue }
            let next = FlyPose(time: time + 0.01, urgency: 1, overdue: 0)
            let way = CGSize(width: next.offset.width - pose.offset.width, height: next.offset.height - pose.offset.height)
            guard hypot(way.width, way.height) > 1e-6 else { continue }
            #expect(cos(atan2(way.height, way.width) - pose.heading) > 0.999)
        }
    }

    @Test func itRubsItsLegsOnlyWhileItSits() {
        let poses = moments().map { FlyPose(time: $0, urgency: 0.3, overdue: 0) }
        #expect(poses.contains { $0.rub > 0.9 })
        #expect(poses.contains { $0.preen > 0.9 })
        #expect(poses.allSatisfy { ($0.rub == 0 && $0.preen == 0) || $0.run == 0 })
        #expect(poses.allSatisfy { $0.rub == 0 || $0.preen == 0 })
    }

    @Test func itNeitherJumpsNorSnapsRound() {
        // The clock is the one the app reads: seconds since 2001, where a pace that changed would show.
        for kind in FlyKind.allCases {
            for urgency in [0.0, 0.6, 1] {
                var before = FlyPose(time: 800_000_000, urgency: urgency, overdue: 0, kind: kind)
                for frame in 1...7200 {
                    let pose = FlyPose(time: 800_000_000 + Double(frame) / 120, urgency: urgency, overdue: 0, kind: kind)
                    #expect(hypot(pose.offset.width - before.offset.width, pose.offset.height - before.offset.height) < 0.12)
                    #expect(abs(sin((pose.heading - before.heading) / 2)) < 0.17)
                    before = pose
                }
            }
        }
    }

    @Test func itIsNotMovedByTheTimeRunningOut() {
        // Frame to frame the time left changes by a hair, and the fly may not be somewhere else for it.
        for frame in 0..<3600 {
            let time = 800_000_000 + Double(frame) / 30
            let pose = FlyPose(time: time, urgency: 0.4 + Double(frame) * 1e-5, overdue: 0)
            let same = FlyPose(time: time, urgency: 0.4 + Double(frame + 1) * 1e-5, overdue: 0)
            #expect(pose.offset == same.offset)
            #expect(pose.heading == same.heading)
        }
    }

    @Test func itTurnsToWhereItGoesBeforeItSetsOff() {
        var turned = 0
        for time in moments() {
            let pose = FlyPose(time: time, urgency: 1, overdue: 0)
            let next = FlyPose(time: time + 1.0 / 30, urgency: 1, overdue: 0)
            guard abs(sin((next.heading - pose.heading) / 2)) > 0.01 else { continue }
            turned += 1
            #expect(pose.run == 0)
            #expect(pose.offset == FlyPose(time: time - 1.0 / 60, urgency: 1, overdue: 0).offset || pose.run == 0)
        }
        #expect(turned > 20)
    }

    @Test func aFruitFlyIsLessThanHalfAHouseFlyAndWalksLessOften() {
        for size in [12.0, 32, 50] {
            #expect(FlyKind.fruit.length(size: size) < FlyKind.house.length(size: size) / 2)
        }
        func walks(_ kind: FlyKind) -> Int {
            moments(600).filter { FlyPose(time: $0, urgency: 0.5, overdue: 0, kind: kind).run > 0 }.count
        }
        #expect(walks(.fruit) * 3 < walks(.house))
        func buzzes(_ kind: FlyKind) -> Int {
            moments(600).filter { FlyPose(time: $0, urgency: 1, overdue: 1, kind: kind).buzz > 0 }.count
        }
        #expect(buzzes(.fruit) * 2 < buzzes(.house))
    }

    @Test func itBuzzesOnlyPastItsZero() {
        #expect(moments().allSatisfy { FlyPose(time: $0, urgency: 1, overdue: 0).buzz == 0 })
        #expect(moments().contains { FlyPose(time: $0, urgency: 1, overdue: 1).buzz > 0.9 })
    }
}
