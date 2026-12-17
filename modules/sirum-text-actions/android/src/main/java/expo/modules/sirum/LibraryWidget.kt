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
import android.view.View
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
      val rows = intArrayOf(R.id.book_one, R.id.book_two, R.id.book_three)
      rows.forEachIndexed { i, row ->
        val book = books.optJSONObject(i)
        views.setViewVisibility(row, if (book == null) View.GONE else View.VISIBLE)
        if (book != null) {
          views.setTextViewText(row, book.getString("title"))
          views.setOnClickPendingIntent(row, PendingIntent.getActivity(context, i + 1, open(context, book.getString("id")), flags))
        }
      }
      manager.updateAppWidget(ids, views)
    }

    private fun shortcutCover(context: Context, uri: String, title: String): Icon {
      val bitmap = Bitmap.createBitmap(144, 144, Bitmap.Config.ARGB_8888)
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
      val bounds = Rect(24, 4, 120, 140)
      if (cover != null) {
        canvas.drawBitmap(cover, null, bounds, paint)
        cover.recycle()
      } else {
        paint.color = 0xff365949.toInt()
        canvas.drawRect(bounds, paint)
        paint.color = 0xffffffff.toInt()
        paint.textAlign = Paint.Align.CENTER
        paint.textSize = 56f
        canvas.drawText(title.take(1).uppercase(), 72f, 92f, paint)
      }
      return Icon.createWithBitmap(bitmap)
    }

    fun publish(context: Context, json: String) {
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
      if (books.length() == 0) {
        prefs.edit().remove("published").apply()
        shortcuts.removeAllDynamicShortcuts()
        return
      }
      if (!changed && shortcuts.dynamicShortcuts.isNotEmpty() && prefs.getString("published", "") == json) return
      val items = (0 until minOf(books.length(), shortcuts.maxShortcutCountPerActivity)).map { i ->
        val book = books.getJSONObject(i)
        val id = book.getString("id")
        ShortcutInfo.Builder(context, "book-" + id)
          .setShortLabel(book.getString("title")).setRank(i)
          .setIcon(shortcutCover(context, book.optString("cover"), book.getString("title")))
          .setIntent(open(context, id)).build()
      }
      if (shortcuts.setDynamicShortcuts(items)) prefs.edit().putString("published", json).apply()
    }
  }
}
