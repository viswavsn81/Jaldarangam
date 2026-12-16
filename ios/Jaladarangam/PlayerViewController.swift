import UIKit
import WebKit

/// Shows the Jaladarangam page full screen and gives it the iPhone's Taptic Engine.
///
/// The page is loaded from GitHub Pages, so every change pushed to the branch reaches the
/// phone on the next launch without rebuilding the app. With no network, the copy bundled
/// into the app at build time is used instead.
///
/// The page sends haptics through `window.webkit.messageHandlers.jdg.postMessage(...)`:
///   { kind: "impact", style: "light" | "medium" | "rigid" | "soft" | "heavy", intensity: 0...1 }
///   { kind: "notify", type: "success" | "warning" | "error" }
final class PlayerViewController: UIViewController, WKNavigationDelegate, WKScriptMessageHandler {
    static let remoteURL = URL(string: "https://viswavsn81.github.io/Jaldarangam/")!
    static let bundledURL = URL(string: "\(BundleSchemeHandler.scheme)://app/index.html")!

    private var webView: WKWebView!
    private var usingBundled = false
    private var impact: [String: UIImpactFeedbackGenerator] = [:]
    private let notifier = UINotificationFeedbackGenerator()

    override func loadView() {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.setURLSchemeHandler(BundleSchemeHandler(), forURLScheme: BundleSchemeHandler.scheme)

        let content = WKUserContentController()
        content.add(WeakMessageHandler(self), name: "jdg")
        let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "?"
        content.addUserScript(WKUserScript(
            source: "window.JDG_NATIVE = { platform: 'ios', version: '\(version)' };",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController = content

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.isOpaque = false
        webView.backgroundColor = .black
        webView.scrollView.backgroundColor = .black
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsLinkPreview = false
        webView.navigationDelegate = self
        if #available(iOS 16.4, *) { webView.isInspectable = true }   // Safari > Develop menu on a Mac can inspect it
        self.webView = webView
        view = webView
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        for style in ["light", "medium", "rigid", "soft", "heavy"] { generator(style).prepare() }
        notifier.prepare()
        loadRemote()
    }

    private func loadRemote() {
        usingBundled = false
        webView.load(URLRequest(url: Self.remoteURL, cachePolicy: .reloadRevalidatingCacheData, timeoutInterval: 8))
    }

    private func loadBundled() {
        usingBundled = true
        webView.load(URLRequest(url: Self.bundledURL))
    }

    // MARK: Full screen, landscape, no accidental system gestures

    // A finger swiping up from the bottom half must not open the app switcher.
    // Deferring the screen edges makes iOS give the first swipe from an edge to
    // the app; only a second swipe right after it goes to the system. iOS ignores
    // the deferral while the home indicator is auto-hidden, so the indicator stays
    // (it dims to a faint line on its own).
    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { false }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .landscape }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        setNeedsUpdateOfHomeIndicatorAutoHidden()
        setNeedsUpdateOfScreenEdgesDeferringSystemGestures()
    }

    /// The app is about to stop being active (app switcher, call, notification shade):
    /// iOS may take the touches without telling the page, so ask it to lift every finger.
    func pausePage() {
        webView?.evaluateJavaScript("window.JDG_onPause && window.JDG_onPause()", completionHandler: nil)
    }

    // MARK: Navigation: fall back to the bundled copy when offline

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if !usingBundled { loadBundled() }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if !usingBundled { loadBundled() }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }

    // MARK: Haptics bridge

    private func generator(_ style: String) -> UIImpactFeedbackGenerator {
        if let g = impact[style] { return g }
        let s: UIImpactFeedbackGenerator.FeedbackStyle
        switch style {
        case "medium": s = .medium
        case "rigid": s = .rigid
        case "soft": s = .soft
        case "heavy": s = .heavy
        default: s = .light
        }
        let g = UIImpactFeedbackGenerator(style: s)
        impact[style] = g
        return g
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let kind = body["kind"] as? String else { return }
        switch kind {
        case "impact":
            let g = generator(body["style"] as? String ?? "light")
            let intensity = (body["intensity"] as? NSNumber)?.doubleValue ?? 1.0
            g.impactOccurred(intensity: CGFloat(max(0, min(1, intensity))))
            g.prepare()
        case "notify":
            let type: UINotificationFeedbackGenerator.FeedbackType
            switch body["type"] as? String {
            case "error": type = .error
            case "warning": type = .warning
            default: type = .success
            }
            notifier.notificationOccurred(type)
            notifier.prepare()
        default:
            break
        }
    }
}

/// Avoids a retain cycle: WKUserContentController holds its message handlers strongly.
final class WeakMessageHandler: NSObject, WKScriptMessageHandler {
    private weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(userContentController, didReceive: message)
    }
}

/// Serves the page bundled into the app (folder "web", copied at build time) under
/// jdg-app://app/..., so it behaves like a website: fetch() works for the samples.
final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "jdg-app"

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url,
              let root = Bundle.main.resourceURL?.appendingPathComponent("web", isDirectory: true) else {
            urlSchemeTask.didFailWithError(URLError(.badURL)); return
        }
        var path = url.path
        if path.isEmpty || path == "/" { path = "/index.html" }
        let file = root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL
        guard file.path.hasPrefix(root.standardizedFileURL.path), let data = try? Data(contentsOf: file) else {
            urlSchemeTask.didFailWithError(URLError(.fileDoesNotExist)); return
        }
        let headers = ["Content-Type": Self.mimeType(file.pathExtension),
                       "Content-Length": String(data.count),
                       "Cache-Control": "no-cache"]
        let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!
        urlSchemeTask.didReceive(response)
        urlSchemeTask.didReceive(data)
        urlSchemeTask.didFinish()
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}

    static func mimeType(_ ext: String) -> String {
        switch ext.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js": return "text/javascript"
        case "css": return "text/css"
        case "json": return "application/json"
        case "webmanifest": return "application/manifest+json"
        case "png": return "image/png"
        case "wav": return "audio/wav"
        case "mp3": return "audio/mpeg"
        case "m4a": return "audio/mp4"
        default: return "application/octet-stream"
        }
    }
}
