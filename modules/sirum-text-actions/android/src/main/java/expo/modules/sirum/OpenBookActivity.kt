package expo.modules.sirum

import android.app.Activity
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import java.util.UUID

/** Keep provider URIs out of router paths. An ordinary sirum:// link cannot supply a file. */
class OpenBookActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    try {
      val uri = intent.data ?: return
      if (intent.action != Intent.ACTION_VIEW || uri.scheme != "content" || uri.authority.isNullOrBlank()) return
      val type = intent.type ?: contentResolver.getType(uri) ?: return
      if (type !in types) return
      val token = UUID.randomUUID().toString()
      synchronized(pending) {
        if (pending.size >= 8) pending.remove(pending.keys.first())
        pending[token] = uri to type
      }
      startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("sirum:///open-book?request=$token")).apply {
        setClassName(packageName, "$packageName.MainActivity")
        clipData = ClipData.newRawUri("Book", uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK or
          Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      })
    } catch (_: Exception) {
      android.widget.Toast.makeText(this, "Could not open this book.", android.widget.Toast.LENGTH_SHORT).show()
    } finally {
      finish()
    }
  }

  companion object {
    private val types = setOf("application/epub+zip", "application/pdf", "text/plain", "text/markdown", "text/x-markdown")
    private val pending = linkedMapOf<String, Pair<Uri, String>>()

    fun take(context: Context, token: String): Map<String, String> {
      val (uri, type) = requireNotNull(synchronized(pending) { pending.remove(token) })
      val resolver = context.contentResolver
      val name = runCatching {
        resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
          if (it.moveToFirst()) it.getString(0) else null
        }
      }.getOrNull()
      return mapOf("uri" to uri.toString(), "mimeType" to type, "name" to (name ?: "Book"))
    }
  }
}
