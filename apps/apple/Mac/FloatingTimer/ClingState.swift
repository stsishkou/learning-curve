import FocusKit
import Foundation
import Observation

/// Where the floating timer clings now, kept between launches, and where it would if it were let go this moment.
@Observable @MainActor
final class ClingState {
    var place: Cling? { didSet { store?.set(place?.rawValue, forKey: Self.key) } }
    /// Set while the timer is dragged within reach of a place: it shows that letting go will take it there
    var armed: Cling?

    @ObservationIgnored private let store: UserDefaults?
    private static let key = "cling"

    init(store: UserDefaults = .standard) {
        self.store = store
        place = store.string(forKey: Self.key).flatMap(Cling.init(rawValue:))
    }

    /// A state that is not kept, for a picture of the timer at `place`
    init(fixed place: Cling?) {
        store = nil
        self.place = place
    }
}
