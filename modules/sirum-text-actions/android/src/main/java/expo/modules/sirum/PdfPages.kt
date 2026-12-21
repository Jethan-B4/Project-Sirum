package expo.modules.sirum

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import java.io.File
import kotlin.math.roundToInt

/** One seekable descriptor and one bounded bitmap per request. No text extraction. */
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
