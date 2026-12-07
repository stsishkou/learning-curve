// swift-tools-version: 6.2
import PackageDescription

let package = Package(
    name: "FocusKit",
    platforms: [.macOS("27.0"), .iOS("27.0"), .watchOS("27.0")],
    products: [.library(name: "FocusKit", targets: ["FocusKit"])],
    targets: [
        .target(name: "FocusKit"),
        .testTarget(name: "FocusKitTests", dependencies: ["FocusKit"]),
    ],
    swiftLanguageModes: [.v6]
)
