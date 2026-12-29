package expo.modules.sirum

import android.graphics.Rect
import android.os.Build
import expo.modules.kotlin.functions.Queues
import kotlin.math.roundToInt
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class TextActionsModule : Module() {
  private var deviceScan: DeviceBooks.Scan? = null
  private var readerRect: Rect? = null

  override fun definition() = ModuleDefinition {
    Name("SirumTextActions")

    AsyncFunction("pdfPageContent") { uri: String, index: Int, links: Boolean ->
      PdfPages.content(requireNotNull(appContext.reactContext), uri, index, links)
    }
    AsyncFunction("pdfPageCount") { uri: String ->
      PdfPages.count(requireNotNull(appContext.reactContext), uri)
    }
    AsyncFunction("renderPdfPage") { uri: String, index: Int, target: String, thumbnail: Boolean ->
      PdfPages.render(requireNotNull(appContext.reactContext), uri, index, target, thumbnail)
    }

    AsyncFunction("saveBackup") { tree: String, name: String, content: String ->
      BackupFile.save(requireNotNull(appContext.reactContext), Uri.parse(tree), name, content)
    }

    AsyncFunction("deviceAccess") {
      DeviceBooks.granted(requireNotNull(appContext.reactContext))
    }
    AsyncFunction("openDeviceAccess") {
      if (Build.VERSION.SDK_INT >= 30) {
        val activity = requireNotNull(appContext.currentActivity)
        val page = Intent(android.provider.Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
          Uri.parse("package:" + activity.packageName))
        try { activity.startActivity(page) }
        catch (_: android.content.ActivityNotFoundException) {
          activity.startActivity(Intent(android.provider.Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION))
        }
      }
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("takeOpenBook") { token: String ->
      OpenBookActivity.take(requireNotNull(appContext.reactContext), token)
    }
    AsyncFunction("scanDevice") { restart: Boolean, formats: List<String> ->
      val context = requireNotNull(appContext.reactContext)
      check(DeviceBooks.granted(context)) { "Storage permission is required for device scans." }
      if (restart) deviceScan = DeviceBooks.Scan(context, formats)
      requireNotNull(deviceScan).next().also { if (it["done"] == true) deviceScan = null }
    }
    AsyncFunction("stopDeviceScan") { deviceScan = null }

    AsyncFunction("retainBook") { uri: String ->
      BookAccess.retain(requireNotNull(appContext.reactContext), uri)
    }
    AsyncFunction("releaseBook") { uri: String ->
      BookAccess.release(requireNotNull(appContext.reactContext), uri)
    }
    AsyncFunction("activityNotice") { kind: String, title: String, body: String, progress: Int? ->
      ActivityNotice.show(requireNotNull(appContext.reactContext), kind, title, body, progress)
    }.runOnQueue(Queues.MAIN)
    OnDestroy {
      appContext.reactContext?.let { ReadingWorkService.cancelAll(it.applicationContext) }
    }

    AsyncFunction("bookImages") { dir: String, requested: List<String>? ->
      val context = appContext.reactContext ?: return@AsyncFunction 0.0
      BookImages.process(context, dir, requested)
    }

    AsyncFunction("publishLibrary") { json: String ->
      val context = appContext.reactContext ?: return@AsyncFunction
      LibraryWidget.publish(context, json)
    }

    Function("systemAccent") {
      val context = appContext.reactContext
      if (Build.VERSION.SDK_INT >= 31 && context != null) {
        listOf(android.R.color.system_accent1_200, android.R.color.system_accent1_800,
          android.R.color.system_accent1_700, android.R.color.system_accent1_100)
          .map { "#%06x".format(context.getColor(it) and 0xffffff) }
      } else null
    }

    AsyncFunction("readerEdge") { top: Double, height: Double ->
      if (Build.VERSION.SDK_INT >= 29) {
        val view = appContext.currentActivity?.window?.decorView ?: return@AsyncFunction
        val density = view.resources.displayMetrics.density
        val rects = view.systemGestureExclusionRects.filter { it != readerRect }.toMutableList()
        readerRect = if (height > 0 && view.width > 0) Rect(
          (view.width - 44 * density).roundToInt().coerceAtLeast(0), (top * density).roundToInt(),
          view.width, ((top + height) * density).roundToInt()
        ) else null
        readerRect?.let { rects.add(it) }
        view.systemGestureExclusionRects = rects
      }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("trimTemporaryFiles") {
      val context = requireNotNull(appContext.reactContext)
      @Suppress("DEPRECATION")
      val installedAt = context.packageManager.getPackageInfo(context.packageName, 0).lastUpdateTime
      StorageFiles.trim(context.cacheDir, installedAt, System.currentTimeMillis())
    }

    AsyncFunction("getStorageUsage") {
      val context = requireNotNull(appContext.reactContext)
      if (android.os.Build.VERSION.SDK_INT < 26) return@AsyncFunction null
      val manager = context.getSystemService(android.app.usage.StorageStatsManager::class.java)
      val app = context.applicationInfo
      val stats = manager.queryStatsForUid(app.storageUuid, app.uid)
      StorageFiles.measure(context.filesDir, context.cacheDir) +
        mapOf("app" to stats.appBytes, "data" to stats.dataBytes, "cache" to stats.cacheBytes)
    }

    AsyncFunction("listHandlers") {
      val context = requireNotNull(appContext.reactContext)
      val pm = context.packageManager
      val handlers = mutableListOf<Map<String, String>>()
      fun add(intent: Intent, kind: String, label: String? = null) {
        for (result in pm.queryIntentActivities(intent, PackageManager.MATCH_DEFAULT_ONLY)) {
          val activity = result.activityInfo
          if (!activity.exported || !activity.enabled || !activity.applicationInfo.enabled) continue
          if (activity.permission != null && context.checkSelfPermission(activity.permission) != PackageManager.PERMISSION_GRANTED) continue
          val actionName = result.loadLabel(pm).toString()
          val appName = activity.applicationInfo.loadLabel(pm).toString()
          val title = label ?: if (actionName == appName) appName else "$actionName · $appName"
          handlers.add(mapOf("kind" to kind, "label" to title,
            "actionLabel" to (label ?: actionName), "providerLabel" to (if (label == null && actionName != appName) appName else ""),
            "packageName" to activity.packageName, "className" to activity.name))
        }
      }
      add(Intent(Intent.ACTION_VIEW, Uri.parse("https://www.reddit.com/search/?q=test")).setPackage("com.reddit.frontpage"), "reddit", "Reddit search")
      add(Intent(Intent.ACTION_SEND).setType("text/plain").setPackage("com.google.android.apps.bard"), "gemini", "Ask Gemini")
      add(Intent(Intent.ACTION_PROCESS_TEXT).setType("text/plain"), "process")
      handlers.distinctBy { listOf(it["packageName"], it["className"], it["kind"]) }
        .sortedBy { it["label"] }
    }

    AsyncFunction("searchGoogle") { query: String ->
      appContext.throwingActivity.startActivity(Intent(Intent.ACTION_WEB_SEARCH)
        .setPackage("com.google.android.googlequicksearchbox").putExtra("query", query))
    }
  }
}
