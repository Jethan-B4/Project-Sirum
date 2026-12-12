package expo.modules.sirum

import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class TextActionsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SirumTextActions")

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
