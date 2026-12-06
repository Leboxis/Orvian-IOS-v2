// swift-tools-version:5.7
import PackageDescription

let package = Package(
  name: "tauri-plugin-orvian-ios",
  platforms: [
    .iOS(.v16),
  ],
  products: [
    .library(
      name: "tauri-plugin-orvian-ios",
      type: .static,
      targets: ["tauri-plugin-orvian-ios"]
    ),
  ],
  dependencies: [
    .package(name: "Tauri", path: "../.tauri/tauri-api")
  ],
  targets: [
    .target(
      name: "tauri-plugin-orvian-ios",
      dependencies: [
        .byName(name: "Tauri")
      ],
      path: "Sources"
    ),
  ]
)
