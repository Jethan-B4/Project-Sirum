import ExpoModulesCore
import UIKit

public final class TextActionsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SirumTextActions")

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
