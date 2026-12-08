import SwiftUI
import WebKit
import UIKit
import QuickLook

/// WKWebView, ки барномаи веб-ро аз папкаи `web` дар дохили барнома бор мекунад (бе интернет).
/// Пулҳо: `print` (чоп/PDF), `save` (сабт/фиристодани DOCX ва JSON), `openBook` (PDF-и китоб).
struct WebContainer: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let cfg = WKWebViewConfiguration()
        let uc = cfg.userContentController
        uc.add(context.coordinator, name: "print")
        uc.add(context.coordinator, name: "save")
        uc.add(context.coordinator, name: "openBook")
        cfg.websiteDataStore = .default()
        let web = WKWebView(frame: .zero, configuration: cfg)
        web.isOpaque = false
        web.backgroundColor = UIColor(red: 15 / 255, green: 29 / 255, blue: 51 / 255, alpha: 1)
        web.allowsBackForwardNavigationGestures = true
        web.navigationDelegate = context.coordinator
        context.coordinator.web = web
        if let dir = Bundle.main.url(forResource: "web", withExtension: nil) {
            web.loadFileURL(dir.appendingPathComponent("index.html"), allowingReadAccessTo: dir)
        }
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate, QLPreviewControllerDataSource {
        weak var web: WKWebView?
        private var previewURL: URL?

        private var root: UIViewController? {
            UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow }.first?.rootViewController
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard let web = web else { return }
            switch message.name {
            case "print":
                let info = UIPrintInfo(dictionary: nil)
                info.outputType = .general
                info.jobName = (message.body as? String).flatMap { $0.isEmpty ? nil : $0 } ?? "TJ LEGAL CASES"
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
            case "openBook":
                guard let url = Bundle.main.url(forResource: "TJ_Legal_Cases_A5", withExtension: "pdf", subdirectory: "web/book") else { return }
                previewURL = url
                let ql = QLPreviewController()
                ql.dataSource = self
                root?.present(ql, animated: true)
            default:
                break
            }
        }

        func numberOfPreviewItems(in controller: QLPreviewController) -> Int { previewURL == nil ? 0 : 1 }
        func previewController(_ controller: QLPreviewController, previewItemAt index: Int) -> QLPreviewItem { previewURL! as NSURL }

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
