package expo.modules.sirum

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.DocumentsContract
import java.io.FileInputStream

internal object BookAccess {
  // Link local SAF files only. A cloud provider can become unreadable offline.
  fun retain(context: Context, value: String): Boolean = runCatching {
    val uri = Uri.parse(value)
    if (uri.scheme == "file") return@runCatching DeviceBooks.canLink(context, uri)
    require(uri.scheme == "content" && uri.authority in setOf(
      "com.android.externalstorage.documents", "com.android.providers.downloads.documents"))
    val resolver = context.contentResolver
    resolver.openFileDescriptor(uri, "r")!!.use { descriptor ->
      require(descriptor.statSize > 0)
      FileInputStream(descriptor.fileDescriptor).channel.use { it.position(0) }
    }
    val grant = if (DocumentsContract.isTreeUri(uri))
      DocumentsContract.buildTreeDocumentUri(uri.authority, DocumentsContract.getTreeDocumentId(uri)) else uri
    if (resolver.persistedUriPermissions.none { it.uri == grant && it.isReadPermission }) {
      // Leave room for the backup and scan folders. Never evict older books.
      require(resolver.persistedUriPermissions.size < 120)
      resolver.takePersistableUriPermission(grant, Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    true
  }.getOrDefault(false)

  fun release(context: Context, value: String) {
    val uri = Uri.parse(value)
    // Folder grants are shared by other books and the folder scanner.
    if (uri.scheme == "content" && !DocumentsContract.isTreeUri(uri)) {
      runCatching { context.contentResolver.releasePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION) }
    }
  }
}
