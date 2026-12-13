package tj.mylife.os

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import org.json.JSONArray

/**
 * Ёдраскуниҳо: барнома ҷадвали 48 соати ояндаро медиҳад, Android онро бо AlarmManager нигоҳ медорад
 * ва огоҳиро ҳатто вақте ки барнома пӯшида аст нишон медиҳад. Пас аз бозоғозии телефон аз нав танзим мешавад.
 */
object Reminders {
    const val CHANNEL = "mylifeos_reminders"
    const val ACTION = "tj.mylife.os.REMIND"
    private const val PREFS = "mylifeos_alarms"
    private const val BASE = 1000

    fun ensureChannel(ctx: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
            if (nm.getNotificationChannel(CHANNEL) == null) {
                nm.createNotificationChannel(NotificationChannel(CHANNEL, ctx.getString(R.string.channel_name), NotificationManager.IMPORTANCE_HIGH))
            }
        }
    }

    private fun pending(ctx: Context, code: Int, title: String?, text: String?, flags: Int): PendingIntent? {
        val i = Intent(ctx, ReminderReceiver::class.java).setAction(ACTION)
            .putExtra("id", code).putExtra("title", title).putExtra("text", text)
        return PendingIntent.getBroadcast(ctx, code, i, flags or PendingIntent.FLAG_IMMUTABLE)
    }

    fun schedule(ctx: Context, json: String) {
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val old = prefs.getInt("count", 0)
        for (c in 0 until old) {
            pending(ctx, BASE + c, null, null, PendingIntent.FLAG_NO_CREATE)?.let { am.cancel(it); it.cancel() }
        }
        val arr = try { JSONArray(json) } catch (e: Exception) { JSONArray() }
        val now = System.currentTimeMillis()
        var n = 0
        for (i in 0 until minOf(arr.length(), 60)) {
            val o = arr.optJSONObject(i) ?: continue
            val at = o.optLong("at", 0L)
            if (at <= now) continue
            val pi = pending(ctx, BASE + n, o.optString("title", "MY LIFE OS"), o.optString("text", ""), PendingIntent.FLAG_UPDATE_CURRENT) ?: continue
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
            n++
        }
        prefs.edit().putInt("count", n).putString("json", json).apply()
    }

    fun reschedule(ctx: Context) {
        val json = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("json", null) ?: return
        schedule(ctx, json)
    }
}

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        Reminders.ensureChannel(ctx)
        val open = PendingIntent.getActivity(
            ctx, 0, Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val text = intent.getStringExtra("text") ?: ""
        val notification = NotificationCompat.Builder(ctx, Reminders.CHANNEL)
            .setSmallIcon(R.drawable.ic_notify)
            .setContentTitle(intent.getStringExtra("title") ?: "MY LIFE OS")
            .setContentText(text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(text))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setContentIntent(open)
            .setAutoCancel(true)
            .build()
        try {
            NotificationManagerCompat.from(ctx).notify(intent.getIntExtra("id", 1), notification)
        } catch (e: SecurityException) {
            // иҷозати огоҳӣ дода нашудааст
        }
    }
}

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED) Reminders.reschedule(ctx)
    }
}
