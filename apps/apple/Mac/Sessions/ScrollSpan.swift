import SwiftUI

/// How far a list is scrolled, and where a bar beside it stands for that
struct ScrollSpan: Equatable {
    var offset: CGFloat = 0
    var content: CGFloat = 0
    var room: CGFloat = 0

    private static let shortest: CGFloat = 28

    init() {}

    init(_ geometry: ScrollGeometry) {
        offset = geometry.contentOffset.y + geometry.contentInsets.top
        content = geometry.contentSize.height
        room = geometry.containerSize.height
    }

    var scrolls: Bool { content > room + 1 }

    var length: CGFloat {
        guard scrolls else { return 0 }
        return min(room, max(Self.shortest, room * room / content))
    }

    var start: CGFloat {
        guard scrolls else { return 0 }
        return (room - length) * min(max(offset / (content - room), 0), 1)
    }
}
