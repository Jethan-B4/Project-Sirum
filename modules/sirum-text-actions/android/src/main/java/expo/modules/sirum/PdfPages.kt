package expo.modules.sirum

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.Build
import java.io.File
import kotlin.math.roundToInt

/** Open only the requested page. Searching never allocates a bitmap. */
internal object PdfPages {
  private fun <T> open(context: Context, uri: String, read: (PdfRenderer) -> T): T {
    val descriptor = requireNotNull(context.contentResolver.openFileDescriptor(Uri.parse(uri), "r"))
    val renderer = try { PdfRenderer(descriptor) } catch (error: Exception) {
      descriptor.close()
      throw error
    }
    return renderer.use(read)
  }

  fun count(context: Context, uri: String) = open(context, uri) { it.pageCount }

  fun content(context: Context, uri: String, index: Int, links: Boolean): Map<String, Any> {
    if (Build.VERSION.SDK_INT < 35) return emptyMap()
    return open(context, uri) { renderer ->
      renderer.openPage(index).use { page ->
        val text = buildString {
          for (part in page.textContents) {
            if (length >= 524288) break
            if (isNotEmpty()) append('\n')
            append(part.text.take(524288 - length))
          }
        }
        val areas = mutableListOf<Map<String, Any>>()
        fun add(bounds: List<android.graphics.RectF>, href: String) {
          for (rect in bounds) {
            if (areas.size >= 128) return
            areas.add(mapOf("href" to href,
              "left" to rect.left / page.width, "right" to rect.right / page.width,
              "top" to rect.top / page.height, "bottom" to rect.bottom / page.height))
          }
        }
        if (links) runCatching {
          for (link in page.linkContents) add(link.bounds, link.uri.toString())
          for (link in page.gotoLinks) add(link.bounds, link.destination.pageNumber.toString())
        }
        mapOf("text" to text, "links" to areas)
      }
    }
  }

  fun render(context: Context, uri: String, index: Int, target: String, thumbnail: Boolean) =
    open(context, uri) { renderer ->
      renderer.openPage(index).use { page ->
        require(page.width > 0 && page.height > 0)
        val edge = if (thumbnail) 288 else 2048
        val scale = edge.toDouble() / maxOf(page.width, page.height)
        val width = (page.width * scale).roundToInt().coerceAtLeast(1)
        val height = (page.height * scale).roundToInt().coerceAtLeast(1)
        val output = File(requireNotNull(Uri.parse(target).path)).canonicalFile
        val root = if (thumbnail) context.filesDir else context.cacheDir
        require(output.path.startsWith(root.canonicalPath + "/") && output.extension == "jpg")
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        try {
          bitmap.eraseColor(Color.WHITE)
          page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
          output.outputStream().use {
            check(bitmap.compress(Bitmap.CompressFormat.JPEG, if (thumbnail) 78 else 92, it))
          }
          mapOf("width" to width, "height" to height)
        } catch (error: Exception) {
          output.delete()
          throw error
        } finally { bitmap.recycle() }
      }
    }
}
