package tj.legalcases.app

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.MediaStore
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.core.content.FileProvider
import androidx.webkit.WebViewAssetLoader
import java.io.File

/**
 * TJ LEGAL CASES — барномаи таълимии бе интернет.
 * Ҳамаи файлҳо (HTML, маълумот, тасвирҳо, PDF-и китоб) дар assets/www ҷойгиранд ва
 * тавассути WebViewAssetLoader аз суроғаи https://appassets.androidplatform.net/assets/ бор мешаванд
 * (шабака истифода намешавад).
 */
class MainActivity : Activity() {

    private lateinit var web: WebView
    private val startUrl = "https://appassets.androidplatform.net/assets/www/index.html"

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        setContentView(web)

        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true          // пешрафт ва натиҷаҳо (localStorage)
            allowFileAccess = false
            allowContentAccess = false
            setSupportZoom(true)
            builtInZoomControls = true
            displayZoomControls = false
            textZoom = 100
        }
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(request.url)

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val u = request.url
                if (u.host == "appassets.androidplatform.net") return false
                try { startActivity(Intent(Intent.ACTION_VIEW, u)) } catch (_: Exception) { }
                return true
            }
        }
        web.webChromeClient = WebChromeClient()
        web.addJavascriptInterface(Bridge(), "AndroidBridge")

        if (savedInstanceState != null) web.restoreState(savedInstanceState) else web.loadUrl(startUrl)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    @Deprecated("Deprecated in Java")
    @Suppress("DEPRECATION")
    override fun onBackPressed() {
        if (web.canGoBack()) web.goBack() else super.onBackPressed()
    }

    private fun toast(msg: String) = runOnUiThread { Toast.makeText(this, msg, Toast.LENGTH_LONG).show() }

    /** Пули JavaScript: чоп/PDF, сабти DOCX/JSON ва кушодани PDF-и китоб. */
    inner class Bridge {

        @JavascriptInterface
        fun print(title: String) {
            runOnUiThread {
                val pm = getSystemService(Context.PRINT_SERVICE) as PrintManager
                val name = if (title.isBlank()) "TJ LEGAL CASES" else title
                pm.print(name, web.createPrintDocumentAdapter(name),
                    PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build())
            }
        }

        @JavascriptInterface
        fun saveFile(name: String, b64: String, mime: String) {
            val bytes = Base64.decode(b64, Base64.DEFAULT)
            val safe = name.replace(Regex("[\\\\/:*?\"<>|]"), "_")
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val values = ContentValues().apply {
                        put(MediaStore.Downloads.DISPLAY_NAME, safe)
                        put(MediaStore.Downloads.MIME_TYPE, mime)
                        put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/TJ Legal Cases")
                    }
                    val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                        ?: throw IllegalStateException("MediaStore")
                    contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
                    toast(getString(R.string.saved, "Download/TJ Legal Cases/$safe"))
                } else {
                    val dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: cacheDir
                    val f = File(dir, safe).apply { writeBytes(bytes) }
                    share(f, mime)
                }
            } catch (e: Exception) {
                val f = File(cacheDir, safe).apply { writeBytes(bytes) }
                share(f, mime)
            }
        }

        @JavascriptInterface
        fun openBook() {
            try {
                val out = File(cacheDir, "TJ_Legal_Cases_A5.pdf")
                if (!out.exists()) {
                    assets.open("www/book/TJ_Legal_Cases_A5.pdf").use { input -> out.outputStream().use { input.copyTo(it) } }
                }
                val uri: Uri = FileProvider.getUriForFile(this@MainActivity, "$packageName.files", out)
                val i = Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/pdf")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                runOnUiThread { startActivity(Intent.createChooser(i, "PDF")) }
            } catch (e: Exception) {
                toast(getString(R.string.no_viewer))
            }
        }

        private fun share(f: File, mime: String) {
            val uri = FileProvider.getUriForFile(this@MainActivity, "$packageName.files", f)
            val i = Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            runOnUiThread { startActivity(Intent.createChooser(i, getString(R.string.share))) }
        }
    }
}
