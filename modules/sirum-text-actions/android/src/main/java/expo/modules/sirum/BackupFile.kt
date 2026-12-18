package expo.modules.sirum

import android.content.Context
import android.net.Uri
import android.provider.DocumentsContract as Docs
import java.io.File
import java.io.InputStream
import java.security.MessageDigest

internal object BackupFile {
  // Provider document IDs need not contain the filename. Fail closed if listing
  // fails or the provider is still loading, instead of creating a numbered copy.
  fun save(context: Context, tree: Uri, name: String, content: String): String {
    require(name.matches(Regex("Sirum reading backup [0-9a-f]{24}[.]json")))
    val resolver = context.contentResolver
    val parent = Docs.getTreeDocumentId(tree)
    val children = Docs.buildChildDocumentsUriUsingTree(tree, parent)
    val fields = arrayOf(Docs.Document.COLUMN_DISPLAY_NAME, Docs.Document.COLUMN_DOCUMENT_ID)
    var match: Uri? = null
    checkNotNull(resolver.query(children, fields, null, null, null)).use { cursor ->
      check(!cursor.extras.getBoolean(Docs.EXTRA_LOADING) && !cursor.extras.containsKey(Docs.EXTRA_ERROR))
      while (cursor.moveToNext()) {
        if (cursor.getString(0) != name) continue
        check(match == null) { "Ambiguous backup filename" }
        match = Docs.buildDocumentUriUsingTree(tree, cursor.getString(1))
      }
    }
    val target = match ?: checkNotNull(Docs.createDocument(resolver,
      Docs.buildDocumentUriUsingTree(tree, parent), "application/json", name))
    if (match == null) {
      try {
        checkNotNull(resolver.query(target, fields, null, null, null)).use { cursor ->
          check(cursor.moveToFirst() && cursor.getString(0) == name) { "Provider renamed backup" }
        }
      } catch (error: Exception) {
        runCatching { Docs.deleteDocument(resolver, target) }
        throw error
      }
    }
    val bytes = content.toByteArray()
    // Retain a private rollback copy during replacement only. A killed process
    // leaves it available for a retry without adding anything to the user's folder.
    val token = MessageDigest.getInstance("SHA-256").digest(target.toString().toByteArray())
      .joinToString("") { "%02x".format(it) }
    val previous = File(context.noBackupFilesDir, "backup-$token")
    fun write(input: InputStream) = input.use { source ->
      checkNotNull(resolver.openOutputStream(target, "rwt")).use { source.copyTo(it) }
    }
    fun verify(input: InputStream) = input.buffered().use { expected ->
      checkNotNull(resolver.openInputStream(target)).buffered().use { actual ->
        val left = ByteArray(32768)
        val right = ByteArray(32768)
        while (true) {
          val n = expected.read(left)
          if (n < 0) { check(actual.read() == -1); break }
          java.io.DataInputStream(actual).readFully(right, 0, n)
          for (i in 0 until n) check(left[i] == right[i])
        }
      }
    }
    if (match != null && !previous.exists()) {
      val temp = File(previous.path + ".tmp")
      try {
        checkNotNull(resolver.openInputStream(target)).use { source ->
          temp.outputStream().use { out ->
            val buffer = ByteArray(32768)
            var total = 0L
            while (true) {
              val n = source.read(buffer)
              if (n < 0) break
              total += n
              check(total <= 33554432L)
              out.write(buffer, 0, n)
            }
            out.fd.sync()
          }
        }
        check(temp.renameTo(previous))
      } finally { temp.delete() }
    }
    try {
      write(bytes.inputStream())
      verify(bytes.inputStream())
    } catch (error: Exception) {
      if (previous.exists()) {
        write(previous.inputStream())
        verify(previous.inputStream())
        previous.delete()
      } else if (match == null) runCatching { Docs.deleteDocument(resolver, target) }
      throw error
    }
    previous.delete()
    return target.toString()
  }
}
