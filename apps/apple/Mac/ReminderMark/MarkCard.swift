import FocusKit
import SwiftUI

/// What the mark opens into under the pointer. Its head lies over the mark: the sign of what a click does, the time,
/// the reminder's words and a switch between the short card and the full one. The short card adds the controls as a
/// row of words; the full one says the title at its length, the event's calendar and hours and what a click does,
/// and gives each control a line that says what it does.
struct MarkCard: View {
    var reminder: Reminder
    var tint: Color
    /// The card was pressed anywhere but on a button
    var pressed: () -> Void = {}
    /// A press does what the reminder is for; false for a reader, who can start nothing
    var startable = false
    var controls: [MarkCardControl] = []
    var full = false
    /// The rest of the card is above its head: the screen has no room for it below
    var opensUp = false
    /// Where the pointer is, in `MarkView.space`
    var pointer: CGPoint?
    var toggle: () -> Void = {}
    @State private var face = CGRect.zero
    @State private var details = CGRect.zero

    static let width = 340.0
    nonisolated static let head = 52.0
    /// The tallest the card grows: the full card of a long title with three controls, in the longest language
    static let tallest = 360.0
    private static let radius = 16.0

    var body: some View {
        VStack(spacing: 0) {
            if opensUp {
                rest
                head
            } else {
                head
                rest
            }
        }
        .frame(width: Self.width)
        .background {
            BackdropBlur(mask: .card(radius: Self.radius), material: .hudWindow)
            RoundedRectangle(cornerRadius: Self.radius).fill(Color(white: 0.05).opacity(0.86))
        }
        .overlay { RoundedRectangle(cornerRadius: Self.radius).strokeBorder(tint.opacity(0.5), lineWidth: 1) }
        .environment(\.colorScheme, .dark)
    }

    private var head: some View {
        HStack(spacing: 8) {
            MarkCardFace(
                reminder: reminder, tint: tint, startable: startable, full: full,
                lit: pointer.map { face.contains($0) || full && details.contains($0) } ?? false
            )
            // The buttons are outside this: a press on one must never count as a press on the mark.
            .gesture(press)
            .onGeometryChange(for: CGRect.self) { $0.frame(in: .named(MarkView.space)) } action: { face = $0 }
            MarkHoverButton(pointer: pointer, radius: 12, action: toggle) {
                Label(full ? "Show less" : "Show more", systemImage: full == opensUp ? "chevron.down" : "chevron.up")
                    .labelStyle(.iconOnly)
                    .font(.system(size: 11, weight: .bold))
                    .foregroundStyle(.white.opacity(0.75))
                    .frame(width: 26, height: 26)
            }
            .help(Text(full ? "Show less" : "Show more"))
        }
        .padding(.leading, 12)
        .padding(.trailing, 10)
        .frame(height: Self.head)
    }

    @ViewBuilder private var rest: some View {
        if full || !controls.isEmpty {
            VStack(spacing: 10) {
                if full {
                    MarkCardDetails(reminder: reminder, tint: tint, startable: startable)
                        .gesture(press)
                        .onGeometryChange(for: CGRect.self) { $0.frame(in: .named(MarkView.space)) } action: {
                            details = $0
                        }
                    if !controls.isEmpty {
                        Rectangle().fill(.white.opacity(0.08)).frame(height: 1)
                    }
                }
                if !controls.isEmpty {
                    MarkCardControls(controls: controls, full: full, pointer: pointer)
                }
            }
            .padding(.horizontal, 12)
            .padding(opensUp ? .top : .bottom, 12)
            .padding(opensUp ? .bottom : .top, full ? 2 : 0)
        }
    }

    private var press: some Gesture {
        DragGesture(minimumDistance: 0).onChanged { _ in pressed() }
    }
}
