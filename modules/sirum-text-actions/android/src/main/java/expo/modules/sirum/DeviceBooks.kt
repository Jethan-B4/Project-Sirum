package expo.modules.sirum

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.storage.StorageManager
import java.io.File

internal object DeviceBooks {
  fun granted(context: Context): Boolean = when {
    Build.VERSION.SDK_INT >= 30 -> Environment.isExternalStorageManager()
    Build.VERSION.SDK_INT == 29 -> false // Scoped storage. Use the document picker.
    else -> context.checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED
  }

  private fun roots(context: Context): List<File> {
    val volumes = if (Build.VERSION.SDK_INT >= 30) {
      context.getSystemService(StorageManager::class.java).storageVolumes.mapNotNull { it.directory }
    } else {
      // <volume>/Android/data/<package>/files
      context.getExternalFilesDirs(null).mapNotNull { it?.parentFile?.parentFile?.parentFile?.parentFile }
    }
    return volumes.mapNotNull { runCatching { it.canonicalFile }.getOrNull() }.distinct()
  }

  private val formats = setOf("epub", "pdf", "txt", "md")

  fun canLink(context: Context, uri: Uri): Boolean {
    if (!granted(context)) return false
    val file = File(uri.path ?: return false)
    return file.canonicalFile == file && file.extension.lowercase() in formats &&
      file.isFile && file.canRead() && roots(context).any { file.startsWith(it) }
  }

  // Walk lazily on the module queue. Never follow symlinks or inspect app-private trees.
  class Scan(context: Context, requested: List<String>) {
    private val accepted = formats.intersect(requested.toSet())
    private val volumes = roots(context)
    private var skipped = 0
    private val entries = volumes.asSequence().flatMap { root ->
      root.walkTopDown().onEnter { dir ->
        dir != File(root, "Android/data") && dir != File(root, "Android/obb") &&
          runCatching { dir.canonicalFile == dir }.getOrDefault(false)
      }.onFail { _, _ -> skipped++ }.asSequence()
    }.iterator()

    fun next(): Map<String, Any> {
      val files = mutableListOf<Map<String, Any>>()
      var inspected = 0
      while (inspected++ < 1024 && files.size < 200 && entries.hasNext()) {
        val file = entries.next()
        val ext = file.extension.lowercase()
        if (ext !in accepted || !file.isFile || !file.canRead() ||
          !runCatching { file.canonicalFile == file }.getOrDefault(false)) continue
        files.add(mapOf("name" to file.name, "ext" to ext, "size" to file.length(),
          "path" to Uri.fromFile(file).toString()))
      }
      return mapOf("files" to files, "done" to !entries.hasNext(), "skipped" to skipped)
    }
  }
}
