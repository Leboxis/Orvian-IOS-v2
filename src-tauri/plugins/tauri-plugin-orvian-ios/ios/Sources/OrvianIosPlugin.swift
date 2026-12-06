import AVFoundation
import AVKit
import PhotosUI
import SwiftRs
import Tauri
import UIKit

private class PlayVideoArgs: Decodable {
  let url: String
  let title: String?
}

private class HapticArgs: Decodable {
  let style: String
}

private class PickPhotosArgs: Decodable {
  let multiple: Bool?
}

private class ShareFilesArgs: Decodable {
  let paths: [String]
}

private final class PhotoPickerDelegate: NSObject, PHPickerViewControllerDelegate {
  private let onDone: ([String]) -> Void

  init(onDone: @escaping ([String]) -> Void) {
    self.onDone = onDone
  }

  func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
    picker.dismiss(animated: true)
    if results.isEmpty {
      onDone([])
      return
    }

    let tmpDir = FileManager.default.temporaryDirectory.appendingPathComponent("orvian-ios-tmp", isDirectory: true)
    try? FileManager.default.createDirectory(at: tmpDir, withIntermediateDirectories: true)

    let group = DispatchGroup()
    let lock = NSLock()
    var exported: [String] = []

    for result in results {
      let provider = result.itemProvider
      guard let typeId = provider.registeredTypeIdentifiers.first else { continue }
      group.enter()
      provider.loadFileRepresentation(forTypeIdentifier: typeId) { url, _ in
        defer { group.leave() }
        guard let src = url else { return }
        let safeName = "\(UUID().uuidString.prefix(8))_\(src.lastPathComponent)"
        let dst = tmpDir.appendingPathComponent(safeName)
        do {
          if FileManager.default.fileExists(atPath: dst.path) {
            try FileManager.default.removeItem(at: dst)
          }
          try FileManager.default.copyItem(at: src, to: dst)
          lock.lock()
          exported.append(dst.path)
          lock.unlock()
        } catch {}
      }
    }

    group.notify(queue: .main) {
      self.onDone(exported)
    }
  }
}

class OrvianIosPlugin: Plugin {
  private var activePickerDelegate: PhotoPickerDelegate?

  private func topViewController() -> UIViewController? {
    if let vc = self.manager.viewController {
      var top = vc
      while let presented = top.presentedViewController {
        top = presented
      }
      return top
    }
    guard let scene = UIApplication.shared.connectedScenes.first as? UIWindowScene,
          let root = scene.windows.first(where: { $0.isKeyWindow })?.rootViewController else {
      return nil
    }
    var top = root
    while let presented = top.presentedViewController {
      top = presented
    }
    return top
  }

  @objc public func playNativeVideo(_ invoke: Invoke) throws {
    let args = try invoke.parseArgs(PlayVideoArgs.self)
    guard let mediaUrl = URL(string: args.url) else {
      invoke.reject("Invalid video URL")
      return
    }

    DispatchQueue.main.async {
      do {
        try AVAudioSession.sharedInstance().setCategory(.playback, mode: .moviePlayback)
        try AVAudioSession.sharedInstance().setActive(true)
      } catch {}

      guard let presenter = self.topViewController() else {
        invoke.reject("No active view controller")
        return
      }

      let player = AVPlayer(url: mediaUrl)
      let vc = AVPlayerViewController()
      vc.player = player
      vc.allowsPictureInPicturePlayback = true
      if let title = args.title, !title.isEmpty {
        vc.title = title
      }
      presenter.present(vc, animated: true) {
        player.play()
        invoke.resolve()
      }
    }
  }

  @objc public func haptic(_ invoke: Invoke) throws {
    let args = try invoke.parseArgs(HapticArgs.self)
    DispatchQueue.main.async {
      switch args.style {
      case "light":
        let g = UIImpactFeedbackGenerator(style: .light)
        g.prepare()
        g.impactOccurred()
      case "heavy":
        let g = UIImpactFeedbackGenerator(style: .heavy)
        g.prepare()
        g.impactOccurred()
      case "selection":
        let g = UISelectionFeedbackGenerator()
        g.prepare()
        g.selectionChanged()
      case "success":
        let g = UINotificationFeedbackGenerator()
        g.prepare()
        g.notificationOccurred(.success)
      case "warning":
        let g = UINotificationFeedbackGenerator()
        g.prepare()
        g.notificationOccurred(.warning)
      case "error":
        let g = UINotificationFeedbackGenerator()
        g.prepare()
        g.notificationOccurred(.error)
      default:
        let g = UIImpactFeedbackGenerator(style: .medium)
        g.prepare()
        g.impactOccurred()
      }
      invoke.resolve()
    }
  }

  @objc public func pickPhotos(_ invoke: Invoke) throws {
    let args = try invoke.parseArgs(PickPhotosArgs.self)
    let multiple = args.multiple ?? true

    DispatchQueue.main.async {
      guard let presenter = self.topViewController() else {
        invoke.reject("No active view controller")
        return
      }

      var config = PHPickerConfiguration()
      config.selectionLimit = multiple ? 0 : 1
      config.filter = .any(of: [.images, .videos])

      let picker = PHPickerViewController(configuration: config)
      let delegate = PhotoPickerDelegate { [weak self] paths in
        self?.activePickerDelegate = nil
        invoke.resolve(["paths": paths])
      }
      self.activePickerDelegate = delegate
      picker.delegate = delegate
      presenter.present(picker, animated: true)
    }
  }

  @objc public func shareFiles(_ invoke: Invoke) throws {
    let args = try invoke.parseArgs(ShareFilesArgs.self)
    let urls = args.paths.map { URL(fileURLWithPath: $0) }
    if urls.isEmpty {
      invoke.resolve()
      return
    }

    DispatchQueue.main.async {
      guard let presenter = self.topViewController() else {
        invoke.reject("No active view controller")
        return
      }

      let activity = UIActivityViewController(activityItems: urls, applicationActivities: nil)
      if let pop = activity.popoverPresentationController {
        pop.sourceView = presenter.view
        pop.sourceRect = CGRect(
          x: presenter.view.bounds.midX,
          y: presenter.view.bounds.midY,
          width: 0,
          height: 0
        )
        pop.permittedArrowDirections = []
      }
      presenter.present(activity, animated: true) {
        invoke.resolve()
      }
    }
  }
}

@_cdecl("init_plugin_orvian_ios")
func initPlugin() -> Plugin {
  return OrvianIosPlugin()
}
