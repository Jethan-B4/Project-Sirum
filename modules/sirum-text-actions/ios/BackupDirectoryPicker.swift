import ExpoModulesCore
import UIKit
import UniformTypeIdentifiers

enum BackupDirectoryError: LocalizedError {
  case unavailable, invalidSize, verification

  var errorDescription: String? {
    switch self {
    case .unavailable: return "Choose the backup folder again to grant access."
    case .invalidSize: return "Choose a nonempty Sirum backup of at most 33,554,432 B."
    case .verification: return "Could not verify the saved backup."
    }
  }
}

final class BackupDirectoryPicker: NSObject, UIDocumentPickerDelegate, UIAdaptivePresentationControllerDelegate {
  private var pending: Promise?

  func present(from presenter: UIViewController, promise: Promise) throws {
    guard pending == nil else { throw BackupDirectoryError.unavailable }
    let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.folder], asCopy: false)
    pending = promise
    picker.delegate = self
    picker.presentationController?.delegate = self
    presenter.present(picker, animated: true)
  }

  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    defer { pending = nil }
    do {
      guard let url = urls.first, url.startAccessingSecurityScopedResource() else { throw BackupDirectoryError.unavailable }
      defer { url.stopAccessingSecurityScopedResource() }
      let bookmark = try url.bookmarkData(options: .minimalBookmark, includingResourceValuesForKeys: nil, relativeTo: nil)
      pending?.resolve(["uri": url.absoluteString, "bookmark": bookmark.base64EncodedString()])
    } catch { pending?.reject(error) }
  }

  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { cancel() }
  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) { cancel() }

  private func cancel() {
    pending?.resolve(nil)
    pending = nil
  }

  static func access<T>(_ bookmark: String, name: String? = nil, writing: Bool = false,
                        perform: @escaping (URL) throws -> T) throws -> T {
    guard let data = Data(base64Encoded: bookmark) else { throw BackupDirectoryError.unavailable }
    var stale = false
    let folder = try URL(resolvingBookmarkData: data, bookmarkDataIsStale: &stale)
    guard !stale, folder.startAccessingSecurityScopedResource() else { throw BackupDirectoryError.unavailable }
    defer { folder.stopAccessingSecurityScopedResource() }
    var url = folder
    if let name {
      guard name == (name as NSString).lastPathComponent, name.lowercased().hasSuffix(".json") else {
        throw BackupDirectoryError.unavailable
      }
      url = folder.appendingPathComponent(name)
    }
    let coordinator = NSFileCoordinator()
    var error: NSError?
    var result: Result<T, Error>?
    if writing {
      coordinator.coordinate(writingItemAt: url, options: .forReplacing, error: &error) { target in
        result = Result { try perform(target) }
      }
    } else {
      coordinator.coordinate(readingItemAt: url, options: [], error: &error) { target in
        result = Result { try perform(target) }
      }
    }
    if let error { throw error }
    guard let result else { throw BackupDirectoryError.unavailable }
    return try result.get()
  }
}
