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
        #expect(poses.allSatisfy { $0.rub == 0 || $0.run == 0 })
    }

    @Test func itBuzzesOnlyPastItsZero() {
        #expect(moments().allSatisfy { FlyPose(time: $0, urgency: 1, overdue: 0).buzz == 0 })
        #expect(moments().contains { FlyPose(time: $0, urgency: 1, overdue: 1).buzz > 0.9 })
    }
}
