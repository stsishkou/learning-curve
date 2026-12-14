import Foundation
import Testing

@testable import FocusKit

@Suite struct BlockingWorkTests {
    @Test func workThatAnswersInTimeIsTaken() async {
        let value = await BlockingWork.run(within: .seconds(2), otherwise: 0) { 7 }
        #expect(value == 7)
    }

    @Test func workPastTheDeadlineIsGivenUpOnWithoutWaitingForIt() async {
        let started = ContinuousClock.now
        let value = await BlockingWork.run(within: .milliseconds(100), otherwise: 0) {
            Thread.sleep(forTimeInterval: 2)
            return 7
        }
        #expect(value == 0)
        #expect(ContinuousClock.now - started < .seconds(1))
    }
}
