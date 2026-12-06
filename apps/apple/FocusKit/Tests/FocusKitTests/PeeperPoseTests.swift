import CoreGraphics
import Testing

@testable import FocusKit

@Suite struct PeeperPoseTests {
    private let pointer = CGSize(width: 300, height: -400)

    private func moments(_ seconds: Double = 60) -> StrideThrough<Double> {
        stride(from: 1000.0, through: 1000 + seconds, by: 1.0 / 30)
    }

    @Test func theIrisNeverLeavesTheEye() {
        for urgency in [0.0, 0.5, 1] {
            for time in moments() {
                let gaze = PeeperPose(time: time, urgency: urgency, overdue: 0, pointer: pointer).gaze
                #expect(hypot(gaze.width, gaze.height) <= 1)
            }
        }
    }

    @Test func withNoTimeLeftItStaresAtThePointer() {
        // Once a dart of the eye has landed, the iris is on the line to the pointer.
        for time in moments() where time.truncatingRemainder(dividingBy: PeeperPose.fixation) > PeeperPose.dart {
            let gaze = PeeperPose(time: time, urgency: 1, overdue: 0, pointer: pointer).gaze
            #expect(abs(gaze.width * pointer.height - gaze.height * pointer.width) < 0.001)
            #expect(gaze.width > 0)
        }
    }

    @Test func withTimeToSpareItOnlyGlancesAtThePointer() {
        var glances = 0
        var fixations = 0
        for index in 0..<200 {
            let time = 1000 + (Double(index) + 0.9) * PeeperPose.fixation
            let gaze = PeeperPose(time: time, urgency: 0, overdue: 0, pointer: pointer).gaze
            fixations += 1
            if abs(gaze.width * pointer.height - gaze.height * pointer.width) < 0.001, gaze.width > 0 { glances += 1 }
        }
        #expect(glances > fixations / 10)
        #expect(glances < fixations / 2)
    }

    @Test func withoutAPointerItLooksAround() {
        let looks = Set(
            (0..<20).map { index in
                let gaze = PeeperPose(
                    time: 1000 + (Double(index) + 0.9) * PeeperPose.fixation, urgency: 1, overdue: 0, pointer: nil
                ).gaze
                return "\((gaze.width * 100).rounded()) \((gaze.height * 100).rounded())"
            }
        )
        #expect(looks.count > 10)
    }

    @Test func itBlinksShutAndOpensAgain() {
        let lids = moments(20).map { PeeperPose(time: $0, urgency: 0.5, overdue: 0, pointer: pointer).upper }
        #expect(lids.contains { $0 > 0.9 })
        #expect(lids.filter { $0 > 0.5 }.count < lids.count / 8)
    }

    @Test func aBlinkIsNotMovedByTheTimeRunningOut() {
        // Frame to frame the time left changes by a hair; a lid may not jump for it.
        for time in moments(40) {
            let lid = PeeperPose(time: time, urgency: 0.5, overdue: 0, pointer: nil).blink
            let next = PeeperPose(time: time + 1.0 / 120, urgency: 0.500_001, overdue: 0, pointer: nil).blink
            #expect(abs(next - lid) < 0.15)
        }
    }

    @Test func itIsSleepyAtFirstWideAwakeAtZeroAndGlaresPastIt() {
        // Between blinks the upper lid rests where the moment puts it.
        func rest(_ urgency: Double, _ overdue: Double) -> Double {
            moments(20).map { PeeperPose(time: $0, urgency: urgency, overdue: overdue, pointer: nil).upper }.min() ?? 1
        }
        #expect(rest(0, 0) > rest(0.5, 0))
        #expect(rest(0.5, 0) > rest(1, 0))
        #expect(rest(1, 1) > rest(1, 0))
    }
}
