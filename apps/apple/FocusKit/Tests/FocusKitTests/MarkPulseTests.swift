import Testing

@testable import FocusKit

@Suite struct MarkPulseTests {
    private let lead = 600_000.0

    private func near(_ a: Double, _ b: Double) -> Bool { abs(a - b) < 0.0001 }

    @Test func theMarkIsQuietWhenItsLeadBegins() {
        let pulse = MarkPulse(left: lead, lead: lead)
        #expect(pulse.urgency == 0)
        #expect(pulse.overdue == 0)
        #expect(near(pulse.size, 12))
        #expect(near(pulse.density, 0.26))
        #expect(near(pulse.period, 4.2))
        #expect(near(pulse.swell, 0.07))
    }

    @Test func theMarkIsLoudAtZero() {
        let pulse = MarkPulse(left: 0, lead: lead)
        #expect(pulse.urgency == 1)
        #expect(pulse.overdue == 0)
        #expect(near(pulse.size, 32))
        #expect(near(pulse.density, 0.76))
        #expect(near(pulse.period, 1.4))
        #expect(near(pulse.swell, 0.19))
    }

    @Test func theMarkIsLoudestThreeMinutesPastZero() {
        for left in [-180_000.0, -3_600_000] {
            let pulse = MarkPulse(left: left, lead: lead)
            #expect(pulse.urgency == 1)
            #expect(pulse.overdue == 1)
            #expect(near(pulse.size, 50))
            #expect(near(pulse.density, 0.96))
            #expect(near(pulse.period, 0.95))
            #expect(near(pulse.swell, 0.29))
        }
    }

    @Test func theMarkOnlyGrowsLouderAsTimeRunsOut() {
        var before = MarkPulse(left: lead + 60_000, lead: lead)
        for left in stride(from: lead, through: -240_000, by: -15_000) {
            let pulse = MarkPulse(left: left, lead: lead)
            #expect(pulse.size >= before.size)
            #expect(pulse.density >= before.density)
            #expect(pulse.period <= before.period)
            before = pulse
        }
        // Most of the lead is quiet: half way through, the mark has grown by less than a third of its way.
        #expect(MarkPulse(left: lead / 2, lead: lead).urgency < 0.32)
    }

    @Test func aLeadOfNothingIsLoudAtOnce() {
        let pulse = MarkPulse(left: 0, lead: 0)
        #expect(pulse.urgency == 1)
        #expect(pulse.size.isFinite)
        #expect(MarkPulse(left: -60_000, lead: 0).overdue > 0)
    }

    @Test func aBreathSwellsAndSinksSmoothlyBeforeZero() {
        let pulse = MarkPulse(left: lead / 2, lead: lead)
        #expect(near(pulse.breath(phase: 0), 0))
        #expect(near(pulse.breath(phase: 0.5), 1))
        #expect(near(pulse.breath(phase: 0.25), 0.5))
        #expect(near(pulse.breath(phase: 1), 0))
    }

    @Test func pastZeroTheBreathIsADoubleBeat() {
        let pulse = MarkPulse(left: -180_000, lead: lead)
        #expect(pulse.breath(phase: 0.1) > 0.95)
        #expect(pulse.breath(phase: 0.2) < 0.2)
        #expect(pulse.breath(phase: 0.3) > 0.65)
        #expect(pulse.breath(phase: 0.7) < 0.01)
        for phase in stride(from: 0.0, through: 1, by: 0.01) {
            #expect((0...1).contains(pulse.breath(phase: phase)))
        }
    }

    @Test func theSonarSendsMoreRingsAsTimeRunsOut() {
        #expect(MarkPulse(left: lead, lead: lead).rings == 1)
        #expect(MarkPulse(left: lead * 0.4, lead: lead).rings == 2)
        #expect(MarkPulse(left: lead * 0.05, lead: lead).rings == 3)
        #expect(MarkPulse(left: -1, lead: lead).rings == 3)
    }
}
