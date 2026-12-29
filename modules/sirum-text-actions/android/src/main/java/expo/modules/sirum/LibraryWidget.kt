package expo.modules.sirum

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.drawable.Icon
import java.io.File
import android.net.Uri
import android.os.Build
import android.widget.RemoteViews
import org.json.JSONArray

class LibraryWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    val saved = context.getSharedPreferences("sirum_launcher", 0).getString("books", "[]")
    render(context, manager, ids, JSONArray(saved ?: "[]"))
  }

  companion object {
    private fun open(context: Context, id: String? = null): Intent {
      val intent = context.packageManager.getLaunchIntentForPackage(context.packageName)
        ?: Intent().setClassName(context.packageName, context.packageName + ".MainActivity")
      intent.action = Intent.ACTION_VIEW
      intent.data = Uri.parse(if (id == null) "sirum:///" else "sirum:///reader/" + Uri.encode(id))
      return intent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }

    private fun render(context: Context, manager: AppWidgetManager, ids: IntArray, books: JSONArray) {
      val views = RemoteViews(context.packageName, R.layout.sirum_library)
      val flags = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
      views.setOnClickPendingIntent(R.id.library, PendingIntent.getActivity(context, 0, open(context), flags))
      views.removeAllViews(R.id.widget_books)
      for (i in 0 until minOf(3, books.length())) {
        val book = books.getJSONObject(i)
        val title = book.getString("title")
        val row = RemoteViews(context.packageName, R.layout.sirum_widget_book)
        row.setImageViewBitmap(R.id.widget_cover, artwork(context, book.optString("cover"), title, false))
        row.setTextViewText(R.id.widget_title, title)
        row.setTextViewText(R.id.widget_details, book.optString("details"))
        row.setOnClickPendingIntent(R.id.widget_book, PendingIntent.getActivity(context, i + 1, open(context, book.getString("id")), flags))
        views.addView(R.id.widget_books, row)
      }
      manager.updateAppWidget(ids, views)
    }

    private fun artwork(context: Context, uri: String, title: String, shortcut: Boolean): Bitmap {
      val bitmap = Bitmap.createBitmap(if (shortcut) 144 else 96, if (shortcut) 144 else 136, Bitmap.Config.ARGB_8888)
      val canvas = Canvas(bitmap)
      val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
      val cover = runCatching {
        val file = File(requireNotNull(Uri.parse(uri).path)).canonicalFile
        require(file.path.startsWith(File(context.filesDir, "books").canonicalPath + "/"))
        val options = BitmapFactory.Options().apply { inJustDecodeBounds = true; inSampleSize = 1 }
        BitmapFactory.decodeFile(file.path, options)
        while (maxOf(options.outWidth, options.outHeight) / options.inSampleSize > 384) options.inSampleSize *= 2
        options.inJustDecodeBounds = false
        BitmapFactory.decodeFile(file.path, options)
      }.getOrNull()
      val bounds = if (shortcut) Rect(24, 4, 120, 140) else Rect(0, 0, 96, 136)
      if (cover != null) {
        canvas.drawBitmap(cover, null, bounds, paint)
        cover.recycle()
      } else {
        paint.color = 0xff365949.toInt()
        canvas.drawRect(bounds, paint)
        paint.color = 0xffffffff.toInt()
        paint.textAlign = Paint.Align.CENTER
        paint.textSize = 56f
        canvas.drawText(title.take(1).uppercase(), bounds.exactCenterX(), bounds.exactCenterY() + 20f, paint)
      }
      return bitmap
    }

    // One static, private preview. Never send titles or covers to the picker.
    private var previewAttempted = false
    private fun preview(context: Context) {
      if (Build.VERSION.SDK_INT < 35 || previewAttempted) return
      previewAttempted = true
      runCatching {
        val manager = AppWidgetManager.getInstance(context)
        val provider = ComponentName(context, LibraryWidget::class.java)
        val home = android.appwidget.AppWidgetProviderInfo.WIDGET_CATEGORY_HOME_SCREEN
        val info = manager.installedProviders.firstOrNull { it.provider == provider }
        if (info != null && (info.generatedPreviewCategories and home) == 0) {
          manager.setWidgetPreview(provider, home, RemoteViews(context.packageName, R.layout.sirum_library_preview))
        }
      }
    }

    fun publish(context: Context, json: String) {
      preview(context)
      val books = JSONArray(json)
      val prefs = context.getSharedPreferences("sirum_launcher", 0)
      val changed = prefs.getString("books", null) != json
      if (changed) {
        val manager = AppWidgetManager.getInstance(context)
        val ids = manager.getAppWidgetIds(ComponentName(context, LibraryWidget::class.java))
        if (ids.isNotEmpty()) render(context, manager, ids, books)
        prefs.edit().putString("books", json).apply()
      }
      if (Build.VERSION.SDK_INT < 25) return
      val shortcuts = context.getSystemService(ShortcutManager::class.java) ?: return
      // Reading progress and author changes only affect the widget. Preserve
      // the shortcut manager's rate limit for title, order and artwork edits.
      for (i in 0 until books.length()) books.getJSONObject(i).remove("details")
      val shortcutJson = books.toString()
      if (books.length() == 0) {
        prefs.edit().remove("published").apply()
        shortcuts.removeAllDynamicShortcuts()
        return
      }
      if (prefs.getString("published", "") == shortcutJson && shortcuts.dynamicShortcuts.isNotEmpty()) return
      val items = (0 until minOf(books.length(), shortcuts.maxShortcutCountPerActivity)).map { i ->
        val book = books.getJSONObject(i)
        val id = book.getString("id")
        ShortcutInfo.Builder(context, "book-" + id)
          .setShortLabel(book.getString("title")).setRank(i)
          .setIcon(Icon.createWithBitmap(artwork(context, book.optString("cover"), book.getString("title"), true)))
          .setIntent(open(context, id)).build()
      }
      if (shortcuts.setDynamicShortcuts(items)) prefs.edit().putString("published", shortcutJson).apply()
    }
  }
}
