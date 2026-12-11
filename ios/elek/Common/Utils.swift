import Foundation

func getThumbnailURL(from urlString: String?) -> URL? {
    guard let urlString = urlString, !urlString.isEmpty, let url = URL(string: urlString) else { return nil }
    guard var urlComponents = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return url }

    let path = urlComponents.path
    let pathExtension = (path as NSString).pathExtension
    let filename = (path as NSString).deletingPathExtension
    let thumbnailFilename = "\(filename)_t.\(pathExtension)"

    urlComponents.path = thumbnailFilename

    return urlComponents.url
}

import UIKit

/// Dismisses the keyboard when the user taps anywhere outside a text input.
/// One recognizer is installed on the app window. It never cancels touches, so
/// buttons and gestures keep working, and it ignores taps that land on a text input.
final class KeyboardDismissTapHandler: NSObject, UIGestureRecognizerDelegate {
    static let shared = KeyboardDismissTapHandler()

    private weak var installedWindow: UIWindow?

    override private init() {
        super.init()
        // The window may not be key yet when the app starts, so retry once it becomes key.
        NotificationCenter.default.addObserver(
            forName: UIWindow.didBecomeKeyNotification, object: nil, queue: .main
        ) { [weak self] _ in self?.install() }
    }

    /// Installs the tap recognizer on the key window. Safe to call more than once.
    func install() {
        guard let window = UIApplication.shared.connectedScenes
            .compactMap({ $0 as? UIWindowScene })
            .flatMap(\.windows)
            .first(where: \.isKeyWindow),
            window !== installedWindow
        else { return }

        let recognizer = UITapGestureRecognizer(target: self, action: #selector(handleTap))
        recognizer.cancelsTouchesInView = false
        recognizer.delegate = self
        window.addGestureRecognizer(recognizer)
        installedWindow = window
    }

    @objc private func handleTap() {
        UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
    }

    func gestureRecognizer(_: UIGestureRecognizer, shouldReceive touch: UITouch) -> Bool {
        var view = touch.view
        while let current = view {
            if current is UITextField || current is UITextView { return false }
            view = current.superview
        }
        return true
    }

    func gestureRecognizer(_: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith _: UIGestureRecognizer) -> Bool {
        true
    }
}
