import ExpoModulesCore
import UIKit

public final class TextActionsModule: Module {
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
