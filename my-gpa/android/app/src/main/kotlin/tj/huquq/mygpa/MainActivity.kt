package tj.huquq.mygpa

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.io.IOException
import kotlin.concurrent.thread

/**
 * The biometric prompt needs a fragment activity. The channel saves an
 * exported file to a folder that the student chooses in the system dialog,
 * so the app needs no storage permission.
 */
class MainActivity : FlutterFragmentActivity() {
    private var source: File? = null
    private var reply: MethodChannel.Result? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, CHANNEL)
            .setMethodCallHandler { call, result ->
                if (call.method != "save") {
                    result.notImplemented()
                } else {
                    startSaving(
                        File(call.argument<String>("path")!!),
                        call.argument<String>("name")!!,
                        call.argument<String>("mime")!!,
                        result,
                    )
                }
            }
    }

    private fun startSaving(file: File, name: String, mime: String, result: MethodChannel.Result) {
        if (reply != null) {
            result.error("busy", "Another file is being saved", null)
            return
        }
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(mime)
            .putExtra(Intent.EXTRA_TITLE, name)
        source = file
        reply = result
        try {
            @Suppress("DEPRECATION")
            startActivityForResult(intent, SAVE_REQUEST)
        } catch (e: ActivityNotFoundException) {
            source = null
            reply = null
            result.error("no_dialog", e.message, null)
        }
    }

    @Deprecated("The plugins of this app still use this callback")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        @Suppress("DEPRECATION")
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != SAVE_REQUEST) return
        val file = source
        val result = reply ?: return
        source = null
        reply = null
        val target = data?.data
        if (resultCode != Activity.RESULT_OK || target == null || file == null) {
            result.success(false)
            return
        }
        thread {
            try {
                val stream = contentResolver.openOutputStream(target, "wt")
                    ?: throw IOException("No output stream")
                stream.use { out -> file.inputStream().use { it.copyTo(out) } }
                runOnUiThread { result.success(true) }
            } catch (e: Exception) {
                runOnUiThread { result.error("write_failed", e.message, null) }
            }
        }
    }

    private companion object {
        const val CHANNEL = "tj.huquq.mygpa/files"
        const val SAVE_REQUEST = 4711
    }
}
