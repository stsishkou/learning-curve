import AppKit
import FocusKit

/// The short menu under a right click on the menu-bar item: the press of the moment and the things reached without
/// opening the plan.
@MainActor
enum StatusMenu {
    static func make(_ model: AppModel) -> NSMenu {
        let menu = NSMenu()
        let locked = model.focus.waiting || !model.focus.canCommand
        if let session = model.session, let press = model.mainPress {
            let heading = NSMenuItem(title: session.topic, action: nil, keyEquivalent: "")
            heading.isEnabled = false
            menu.addItem(heading)
            let main = ActionMenuItem(title(press, model), symbol: press == .pause ? "pause.fill" : "play.fill") {
                model.press(press)
            }
            main.isEnabled = !locked
            menu.addItem(main)
            if model.canFinish {
                let finish = ActionMenuItem(String(localized: "Finish"), symbol: "checkmark") {
                    model.press(.finish(nil))
                }
                finish.isEnabled = !locked
                menu.addItem(finish)
            }
            menu.addItem(.separator())
        }
        let floating = ActionMenuItem(String(localized: "Floating timer"), symbol: "pip") {
            model.settings.floating.toggle()
        }
        floating.state = model.settings.floating ? .on : .off
        menu.addItem(floating)
        menu.addItem(
            ActionMenuItem(String(localized: "Open the planner"), symbol: "arrow.up.forward") {
                PlannerOpener.open(settings: model.settings)
            }
        )
        menu.addItem(.separator())
        menu.addItem(ActionMenuItem(String(localized: "Settings…"), symbol: "gearshape", key: ",") { SettingsOpener.open() })
        menu.addItem(ActionMenuItem(String(localized: "Quit"), key: "q") { NSApplication.shared.terminate(nil) })
        // The items are enabled by hand: none of them answers the questions a menu asks its targets.
        menu.autoenablesItems = false
        return menu
    }

    private static func title(_ press: FocusPress, _ model: AppModel) -> String {
        if press == .pause { return String(localized: "Pause") }
        guard let reading = model.focus.reading(), model.focus.snapshot?.state.watch != nil else {
            return String(localized: "Start")
        }
        if reading.kind == .rest {
            return reading.over ? String(localized: "Back to work") : String(localized: "End the break")
        }
        return String(localized: "Resume")
    }
}
