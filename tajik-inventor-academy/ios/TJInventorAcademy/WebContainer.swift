import SwiftUI
import WebKit
import UIKit

/// WKWebView, ки барномаи веб-ро аз папкаи `web` дар дохили барнома бор мекунад (бе интернет).
/// Пулҳо: `print` (чоп/PDF) ва `save` (сабт/фиристодани файл). Тирезаҳои alert/confirm низ дастгирӣ мешаванд.
struct WebContainer: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let cfg = WKWebViewConfiguration()
        let uc = cfg.userContentController
        uc.add(context.coordinator, name: "print")
        uc.add(context.coordinator, name: "save")
        cfg.websiteDataStore = .default()
        cfg.applicationNameForUserAgent = "TIAApp"
        let web = WKWebView(frame: .zero, configuration: cfg)
        web.isOpaque = false
        web.backgroundColor = UIColor(red: 10 / 255, green: 22 / 255, blue: 40 / 255, alpha: 1)
        web.allowsBackForwardNavigationGestures = true
        web.navigationDelegate = context.coordinator
        web.uiDelegate = context.coordinator
        context.coordinator.web = web
        if let dir = Bundle.main.url(forResource: "web", withExtension: nil) {
            web.loadFileURL(dir.appendingPathComponent("index.html"), allowingReadAccessTo: dir)
        }
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
        weak var web: WKWebView?

        private var root: UIViewController? {
            UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow }.first?.rootViewController
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard let web = web else { return }
            switch message.name {
            case "print":
                let info = UIPrintInfo(dictionary: nil)
                info.outputType = .general
                info.jobName = (message.body as? String).flatMap { $0.isEmpty ? nil : $0 } ?? "TAJIK INVENTOR ACADEMY"
                let pc = UIPrintInteractionController.shared
                pc.printInfo = info
                pc.printFormatter = web.viewPrintFormatter()
                pc.present(animated: true)
            case "save":
                guard let d = message.body as? [String: Any], let name = d["name"] as? String,
                      let b64 = d["b64"] as? String, let data = Data(base64Encoded: b64) else { return }
                let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
                try? data.write(to: url, options: .atomic)
                let vc = UIActivityViewController(activityItems: [url], applicationActivities: nil)
                vc.popoverPresentationController?.sourceView = web
                vc.popoverPresentationController?.sourceRect = CGRect(x: web.bounds.midX, y: web.bounds.midY, width: 1, height: 1)
                root?.present(vc, animated: true)
            default:
                break
            }
        }

        // alert() ва confirm() — барои «Нест карда шавад?»
        func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
            let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
            if let r = root { r.present(a, animated: true) } else { completionHandler() }
        }

        func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
            let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "Бекор", style: .cancel) { _ in completionHandler(false) })
            a.addAction(UIAlertAction(title: "Ҳа", style: .destructive) { _ in completionHandler(true) })
            if let r = root { r.present(a, animated: true) } else { completionHandler(false) }
        }

        func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = navigationAction.request.url else { decisionHandler(.cancel); return }
            if url.isFileURL || url.scheme == "about" || url.scheme == "blob" || url.scheme == "data" {
                decisionHandler(.allow)
            } else {
                UIApplication.shared.open(url)
                decisionHandler(.cancel)
            }
        }
    }
}
