import CoreGraphics
import Testing

@testable import FocusKit

@Suite struct CardPlaceTests {
    private let screen = CGRect(x: 0, y: 40, width: 1512, height: 900)
    private let head: CGFloat = 52
    private let short = CGSize(width: 340, height: 96)
    private let full = CGSize(width: 340, height: 300)

    /// The strip the head covers, from its bottom to its top
    private func band(_ frame: CGRect, _ place: CardPlace) -> ClosedRange<CGFloat> {
        place.opensUp ? frame.minY...(frame.minY + head) : (frame.maxY - head)...frame.maxY
    }

    @Test func inTheOpenTheCardHangsBelowAHeadOverTheMark() {
        let mark = CGPoint(x: 700, y: 500)
        let place = CardPlace.of(full, head: head, mark: mark, in: screen)
        #expect(place == CardPlace(shift: 0, opensUp: false))
        let frame = place.frame(full, head: head, mark: mark)
        #expect(frame == CGRect(x: 530, y: 226, width: 340, height: 300))
        #expect(band(frame, place) == 474...526)
    }

    @Test func withoutRoomBelowItOpensUpAndStaysOnTheScreen() {
        let mark = CGPoint(x: 700, y: 130)
        let place = CardPlace.of(full, head: head, mark: mark, in: screen)
        #expect(place.opensUp)
        let frame = place.frame(full, head: head, mark: mark)
        #expect(screen.insetBy(dx: 8, dy: 8).contains(frame))
        #expect(band(frame, place) == 104...156)
    }

    @Test func aCardThatFitsBelowOpensDownEvenNearTheBottom() {
        let mark = CGPoint(x: 700, y: 130)
        #expect(!CardPlace.of(short, head: head, mark: mark, in: screen).opensUp)
    }

    @Test func aScreenWithLessRoomAboveKeepsTheCardBelow() {
        let low = CGRect(x: 0, y: 0, width: 1512, height: 200)
        #expect(!CardPlace.of(full, head: head, mark: CGPoint(x: 700, y: 120), in: low).opensUp)
    }

    @Test func theHeadDoesNotMoveWhenTheCardGrowsWhicheverWayItOpens() {
        var ways: Set<Bool> = []
        for mark in [CGPoint(x: 700, y: 500), CGPoint(x: 700, y: 870), CGPoint(x: 60, y: 300), CGPoint(x: 700, y: 130)] {
            for size in [short, full] {
                let place = CardPlace.of(size, head: head, mark: mark, in: screen)
                ways.insert(place.opensUp)
                #expect(band(place.frame(size, head: head, mark: mark), place) == (mark.y - head / 2)...(mark.y + head / 2))
            }
        }
        #expect(ways == [false, true])
    }

    @Test func nearASideTheCardMovesJustEnoughToStayOnTheScreen() {
        let left = CardPlace.of(short, head: head, mark: CGPoint(x: 60, y: 500), in: screen)
        #expect(left.frame(short, head: head, mark: CGPoint(x: 60, y: 500)).minX == 8)
        let right = CardPlace.of(short, head: head, mark: CGPoint(x: 1452, y: 500), in: screen)
        #expect(right.frame(short, head: head, mark: CGPoint(x: 1452, y: 500)).maxX == 1504)
    }

    @Test func theWindowHoldsTheCardWhereverTheMarkIs() {
        let room = CardPlace.room(for: full, head: head, margin: MarkPlace.margin)
        let inner = screen.insetBy(dx: MarkPlace.margin, dy: MarkPlace.margin)
        for x in stride(from: inner.minX, through: inner.maxX, by: 37) {
            for y in stride(from: inner.minY, through: inner.maxY, by: 29) {
                let mark = CGPoint(x: x, y: y)
                let window = CGRect(x: x - room.width / 2, y: y - room.height / 2, width: room.width, height: room.height)
                for size in [short, full] {
                    let place = CardPlace.of(size, head: head, mark: mark, in: screen)
                    #expect(window.contains(place.frame(size, head: head, mark: mark)))
                }
            }
        }
    }
}
