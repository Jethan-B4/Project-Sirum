package expo.modules.sirum

import java.io.File

internal object StorageFiles {
  private const val installer = "sirum-update.apk"
  private const val day = 86_400_000L
  private val restore = Regex("sirum-restore-[0-9a-fA-F-]{36}[.]json")

  // Restrict maintenance to direct children in known private scratch locations.
  // An APK newer than the installed package may be waiting for user approval.
  fun trim(cache: File, installedAt: Long, now: Long) {
    val root = cache.canonicalFile
    fun expire(file: File, cutoff: Long) {
      if (file.isFile && file.canonicalFile == file && file.lastModified() in 1L until cutoff) file.delete()
    }
    expire(File(root, installer), installedAt)
    root.listFiles()?.forEach { if (restore.matches(it.name)) expire(it, now - day) }
    for (folder in listOf("DocumentPicker", "ImageManipulator")) {
      val dir = File(root, folder)
      if (dir.canonicalFile == dir) dir.listFiles()?.forEach { expire(it, now - day) }
    }
  }

  fun measure(files: File, cache: File): Map<String, Any> {
    var originals = 0L
    var illustrations = 0L
    var derived = 0L
    val bookBytes = mutableMapOf<String, Long>()
    File(files, "books").listFiles()?.forEach { book ->
      if (!book.isDirectory) return@forEach
      var bytes = 0L
      book.walkTopDown().maxDepth(3).filter { it.isFile }.forEach {
        val size = it.length()
        bytes += size
        when {
          it.name.startsWith("original.") -> originals += size
          it.name.startsWith("media-") -> illustrations += size
          else -> derived += size
        }
      }
      bookBytes[book.name] = bytes
    }
    return mapOf("originals" to originals, "illustrations" to illustrations, "derived" to derived,
      "bookBytes" to bookBytes, "installer" to File(cache, installer).length())
  }
}
