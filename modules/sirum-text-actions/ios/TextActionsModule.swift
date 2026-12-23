import ExpoModulesCore
import PDFKit
import UIKit

public final class TextActionsModule: Module {
  private var transfers: [String: UIBackgroundTaskIdentifier] = [:]

  private func finishTransfer(_ kind: String) {
    if let id = transfers.removeValue(forKey: kind), id != .invalid {
      UIApplication.shared.endBackgroundTask(id)
    }
  }

  private let backupPicker = BackupDirectoryPicker()
  private static func allocatedBytes(in directory: URL) throws -> Int64 {
    let keys: Set<URLResourceKey> = [.isRegularFileKey, .totalFileAllocatedSizeKey, .fileAllocatedSizeKey]
    guard let files = FileManager.default.enumerator(at: directory, includingPropertiesForKeys: Array(keys)) else { return 0 }
    var total: Int64 = 0
    for case let file as URL in files {
      let info = try file.resourceValues(forKeys: keys)
      if info.isRegularFile == true {
        total += Int64(info.totalFileAllocatedSize ?? info.fileAllocatedSize ?? 0)
      }
    }
    return total
  }

  public func definition() -> ModuleDefinition {
    Name("SirumTextActions")

    AsyncFunction("activityNotice") { (kind: String, title: String, body: String, progress: Int?) in
      if progress == nil {
        self.finishTransfer(kind)
      } else if self.transfers[kind] == nil {
        self.transfers[kind] = UIApplication.shared.beginBackgroundTask(withName: kind) { [weak self] in
          self?.finishTransfer(kind)
        }
      }
    }.runOnQueue(.main)

    AsyncFunction("pdfPageContent") { (uri: URL, index: Int, links: Bool) -> [String: Any] in
      guard let document = PDFDocument(url: uri), let page = document.page(at: index) else {
        throw CocoaError(.fileReadCorruptFile)
      }
      var areas = [[String: Any]]()
      if links, let reference = page.pageRef {
        let unit = CGRect(x: 0, y: 0, width: 1, height: 1)
        let transform = reference.getDrawingTransform(.cropBox, rect: unit, rotate: 0, preserveAspectRatio: false)
        for annotation in page.annotations.prefix(128) {
          let href: String
          if let url = annotation.url { href = url.absoluteString }
          else if let target = annotation.destination?.page { href = String(document.index(for: target)) }
          else { continue }
          let rect = annotation.bounds.applying(transform)
          areas.append(["href": href, "left": rect.minX, "right": rect.maxX,
                        "top": 1 - rect.maxY, "bottom": 1 - rect.minY])
        }
      }
      return ["text": String((page.string ?? "").prefix(524288)), "links": areas]
    }

    AsyncFunction("pdfPageCount") { (uri: URL) -> Int in
      guard let document = CGPDFDocument(uri as CFURL), document.isUnlocked else { return 0 }
      return document.numberOfPages
    }

    AsyncFunction("renderPdfPage") { (uri: URL, index: Int, target: URL, thumbnail: Bool) -> [String: Int] in
      guard let document = CGPDFDocument(uri as CFURL), document.isUnlocked,
            let page = document.page(at: index + 1) else { throw CocoaError(.fileReadCorruptFile) }
      let box = page.getBoxRect(.cropBox)
      guard box.width > 0, box.height > 0 else { throw CocoaError(.fileReadCorruptFile) }
      let scale: CGFloat = (thumbnail ? 288 : 2048) / max(box.width, box.height)
      let rotated = page.rotationAngle % 180 != 0
      let size = CGSize(width: max(1, ((rotated ? box.height : box.width) * scale).rounded()),
                        height: max(1, ((rotated ? box.width : box.height) * scale).rounded()))
      let rect = CGRect(origin: .zero, size: size)
      let format = UIGraphicsImageRendererFormat()
      format.scale = 1
      format.opaque = true
      let bytes = UIGraphicsImageRenderer(size: size, format: format).jpegData(withCompressionQuality: thumbnail ? 0.78 : 0.92) { context in
        let cg = context.cgContext
        cg.setFillColor(UIColor.white.cgColor)
        cg.fill(rect)
        cg.translateBy(x: 0, y: size.height)
        cg.scaleBy(x: 1, y: -1)
        cg.concatenate(page.getDrawingTransform(.cropBox, rect: rect, rotate: 0, preserveAspectRatio: true))
        cg.drawPDFPage(page)
      }
      try bytes.write(to: target, options: .atomic)
      return ["width": Int(size.width), "height": Int(size.height)]
    }

    AsyncFunction("pickBackupDirectory") { (promise: Promise) in
      guard let presenter = self.appContext?.utilities?.currentViewController() else {
        throw BackupDirectoryError.unavailable
      }
      try self.backupPicker.present(from: presenter, promise: promise)
    }.runOnQueue(.main)

    AsyncFunction("listBackupDirectory") { (bookmark: String) in
      try BackupDirectoryPicker.access(bookmark) { folder in
        try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: [.isRegularFileKey],
          options: [.skipsHiddenFiles]).filter { url in
            url.pathExtension.lowercased() == "json" && (try? url.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile) == true
          }.map { $0.absoluteString }
      }
    }

    AsyncFunction("readBackupFile") { (bookmark: String, name: String, limit: Int) in
      try BackupDirectoryPicker.access(bookmark, name: name) { file in
        let size = try file.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
        guard size > 0, size <= limit else { throw BackupDirectoryError.invalidSize }
        return try String(contentsOf: file, encoding: .utf8)
      }
    }

    AsyncFunction("writeBackupFile") { (bookmark: String, name: String, content: String) in
      try BackupDirectoryPicker.access(bookmark, name: name, writing: true) { file in
        let bytes = Data(content.utf8)
        try bytes.write(to: file, options: .atomic)
        guard try Data(contentsOf: file) == bytes else { throw BackupDirectoryError.verification }
        return file.absoluteString
      }
    }

    AsyncFunction("getStorageUsage") { () throws -> [String: Int64] in
      let manager = FileManager.default
      let cache = try manager.url(for: .cachesDirectory, in: .userDomainMask, appropriateFor: nil, create: false)
      return [
        "app": try Self.allocatedBytes(in: Bundle.main.bundleURL),
        "data": try Self.allocatedBytes(in: URL(fileURLWithPath: NSHomeDirectory())),
        "cache": try Self.allocatedBytes(in: cache)
      ]
    }

    AsyncFunction("hasDefinition") { (term: String) -> Bool in
      UIReferenceLibraryViewController.dictionaryHasDefinition(forTerm: term)
    }.runOnQueue(.main)

    AsyncFunction("define") { (term: String) in
      guard let presenter = self.appContext?.utilities?.currentViewController() else {
        throw NSError(domain: "SirumTextActions", code: 1)
      }
      presenter.present(UIReferenceLibraryViewController(term: term), animated: true)
    }.runOnQueue(.main)
  }
}
