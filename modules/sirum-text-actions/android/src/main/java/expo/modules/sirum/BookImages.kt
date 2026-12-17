package expo.modules.sirum

import android.content.Context
import android.net.Uri
import java.io.File
import java.util.zip.CRC32
import java.util.zip.ZipFile
import org.json.JSONObject

/** Only derived illustrations under files/books/<id>/chapters are eligible.
 * Never remove a file unless the private EPUB can reproduce those exact bytes. */
internal object BookImages {
  private val media = Regex("media-[0-9]+[.](png|jpe?g|gif|webp|avif|svg)")
  private const val limit = 64L * 1024 * 1024

  @Synchronized
  fun process(context: Context, uri: String, request: List<String>?): Double {
    val dir = File(Uri.parse(uri).path ?: return 0.0).canonicalFile
    val book = dir.parentFile ?: return 0.0
    if (dir.name != "chapters" || book.parentFile != File(context.filesDir, "books").canonicalFile) return 0.0
    val files = request?.filter { media.matches(it) && !File(dir, it).exists() }?.toSet()
    if (files != null && files.isEmpty()) return 0.0
    val index = File(dir, "publication-assets-v2.json")
    val source = File(book, "original.epub")
    if (!source.isFile || !index.isFile || index.length() > 8L * 1024 * 1024) return 0.0
    val images = JSONObject(index.readText()).getJSONArray("images")
    var saved = 0L
    val buffer = ByteArray(32768)
    ZipFile(source).use { zip ->
      for (i in 0 until images.length()) {
        val pair = images.getJSONArray(i)
        val name = pair.getJSONObject(1).getString("file")
        if (!media.matches(name) || (files != null && name !in files)) continue
        val dest = File(dir, name)
        val entry = zip.getEntry(pair.getString(0)) ?: continue
        if (entry.size !in 65536L..limit || dest.canonicalFile.parentFile != dir) continue
        if (files == null && (!dest.isFile || dest.length() != entry.size)) continue
        val temp = File(dir, "$name.restore")
        try {
          val crc = CRC32()
          var count = 0L
          zip.getInputStream(entry).use { input ->
            val existing = if (files == null) dest.inputStream().buffered() else null
            val original = ByteArray(buffer.size)
            existing.use {
              (if (files == null) null else temp.outputStream()).use { output ->
                while (true) {
                  val n = input.read(buffer)
                  if (n < 0) break
                  count += n
                  check(count <= entry.size)
                  crc.update(buffer, 0, n)
                  if (existing != null) {
                    var offset = 0
                    while (offset < n) {
                      val len = existing.read(original, offset, n - offset)
                      check(len > 0)
                      offset += len
                    }
                    for (j in 0 until n) check(original[j] == buffer[j])
                  } else output!!.write(buffer, 0, n)
                }
              }
            }
          }
          check(count == entry.size && crc.value == entry.crc)
          if (files == null) {
            if (dest.delete()) saved += count
          } else check(temp.renameTo(dest))
        } catch (_: Exception) {
          // Keep unverified images and allow a later read to retry an interrupted extraction.
          if (files != null) temp.delete()
        }
      }
    }
    return saved.toDouble()
  }
}
