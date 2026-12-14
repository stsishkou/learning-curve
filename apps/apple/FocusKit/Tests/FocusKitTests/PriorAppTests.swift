import Testing

@testable import FocusKit

@Suite struct PriorAppTests {
    private let own: Int32 = 10
    private let safari: Int32 = 20
    private let mail: Int32 = 30

    @Test func theAppInFrontAtLaunchIsKnownBeforeAnyOtherComesForward() {
        let prior = PriorApp(own: own, front: safari)
        #expect(prior.before(front: own) == safari)
    }

    @Test func thisAppComingForwardDoesNotTakeThePlaceOfTheOneBefore() {
        var prior = PriorApp(own: own, front: safari)
        prior.activated(own)
        #expect(prior.before(front: own) == safari)
        prior.activated(mail)
        #expect(prior.before(front: own) == mail)
    }

    @Test func anotherAppInFrontIsItself() {
        let prior = PriorApp(own: own, front: own)
        #expect(prior.before(front: own) == nil)
        #expect(prior.before(front: mail) == mail)
    }
}
