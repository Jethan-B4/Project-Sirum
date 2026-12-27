package expo.modules.sirum

import android.app.Notification
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.Looper

/** Keep the existing reader runtime alive for user-initiated transfers. All state is main-thread only. */
class ReadingWorkService : Service() {
  companion object {
    private val pending = linkedMapOf<Int, Notification>()
    private var running: ReadingWorkService? = null
    // Main-thread handoff. A small scan can finish before Android delivers onStartCommand.
    private var starting: Pair<Int, Notification>? = null

    fun update(context: Context, id: Int, notice: Notification) {
      // If Android denied promotion for an earlier job, let a new user action
      // try again even when the earlier job is still reporting progress.
      if (pending.put(id, notice) != null) return
      context.getSystemService(NotificationManager::class.java)?.cancel(ActivityNotice.resultId(id))
      if (running != null || starting != null) return
      val intent = Intent(context, ReadingWorkService::class.java)
      try {
        val started = if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(intent)
          else context.startService(intent)
        if (started != null) starting = id to notice
      } catch (_: IllegalStateException) {
        // Android may already have backgrounded us. The transfer can still finish.
      } catch (_: SecurityException) { /* OS policy may disallow promotion. */ }
    }

    fun finish(id: Int) {
      if (pending.remove(id) != null) running?.refresh()
    }

    fun cancelAll(context: Context) {
      Handler(Looper.getMainLooper()).post {
        val manager = context.getSystemService(NotificationManager::class.java)
        pending.keys.forEach { manager?.cancel(it) }
        pending.clear()
        running?.refresh()
      }
    }
  }

  private var primary = 0
  private fun refresh() {
    val next = pending.entries.firstOrNull()
    if (next == null) {
      stopForeground(STOP_FOREGROUND_REMOVE)
      primary = 0
      stopSelf()
      running = null
      return
    }
    if (next.key != primary) promote(next.key, next.value)
  }

  private fun promote(id: Int, notice: Notification) {
    try {
      if (Build.VERSION.SDK_INT >= 29) startForeground(id, notice, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
      else startForeground(id, notice)
      primary = id
    } catch (_: RuntimeException) {
      running = null
      stopSelf()
    }
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val launch = starting
    starting = null
    running = this
    // startForegroundService requires promotion even if the job already ended.
    // Completion notifications use separate IDs and survive the immediate teardown.
    if (pending.isEmpty() && launch != null) promote(launch.first, launch.second)
    refresh()
    return START_NOT_STICKY
  }

  override fun onTimeout(startId: Int, fgsType: Int) {
    stopForeground(STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  override fun onDestroy() {
    if (running === this) running = null
    super.onDestroy()
  }

  override fun onBind(intent: Intent?) = null
}
