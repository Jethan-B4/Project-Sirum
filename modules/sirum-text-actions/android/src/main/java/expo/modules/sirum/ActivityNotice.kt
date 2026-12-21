package expo.modules.sirum

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build

internal object ActivityNotice {
  fun resultId(progressId: Int) = progressId + 10

  @Suppress("DEPRECATION")
  fun show(context: Context, kind: String, title: String, body: String, progress: Int?) {
    val manager = context.getSystemService(NotificationManager::class.java) ?: return

    val id = when (kind) { "update" -> 1; "import" -> 2; "backup" -> 3; "sync" -> 5; else -> 4 }
    // Android can restore the service's last progress notification as it stops.
    // Publish the result under a separate ID so teardown cannot overwrite it.
    val resultId = resultId(id)
    if (title.isEmpty()) { manager.cancel(id); manager.cancel(resultId); return }
    val channel = "sirum_" + kind
    val builder = if (Build.VERSION.SDK_INT >= 26) {
      val label = when (kind) { "sync" -> "Reading data sync"; "update" -> "App updates"; "import" -> "Book imports"; else -> "Backups and storage" }
      manager.createNotificationChannel(NotificationChannel(channel, label, NotificationManager.IMPORTANCE_LOW))
      Notification.Builder(context, channel)
    } else Notification.Builder(context).setPriority(Notification.PRIORITY_LOW)
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return
    launch.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    builder.setSmallIcon(R.drawable.sirum_notice).setContentTitle(title).setContentText(body)
      .setStyle(Notification.BigTextStyle().bigText(body))
      .setOnlyAlertOnce(true).setOngoing(progress != null).setAutoCancel(progress == null)
      .setContentIntent(PendingIntent.getActivity(context, id, launch, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
    if (progress != null) builder.setProgress(100, progress.coerceIn(0, 100), progress < 0)
    if (Build.VERSION.SDK_INT >= 31 && progress != null) {
      builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
    }
    val notice = builder.build()
    // Android still requires a service notification when the permission is denied.
    ReadingWorkService.update(context.applicationContext, id, notice, progress != null)
    if (progress == null) {
      manager.cancel(id)
      if (manager.areNotificationsEnabled()) manager.notify(resultId, notice)
    } else if (manager.areNotificationsEnabled()) {
      manager.notify(id, notice)
    }
  }
}
