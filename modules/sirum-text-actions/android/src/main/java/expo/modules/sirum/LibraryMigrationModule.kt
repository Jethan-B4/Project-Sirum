package expo.modules.sirum

import android.content.Context
import android.content.pm.PackageManager
import android.database.sqlite.SQLiteDatabase
import android.net.Uri
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.zip.ZipInputStream

class LibraryMigrationModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SirumLibraryMigration")
    AsyncFunction("status") { LibraryTransfer.status(requireNotNull(appContext.reactContext)) }
    AsyncFunction("copyLibrary") { LibraryTransfer.copyLibrary(requireNotNull(appContext.reactContext)) }
    AsyncFunction("bundledHelper") {
      val context = requireNotNull(appContext.reactContext)
      val file = File(context.cacheDir, "sirum-transfer-1.3.0.apk")
      context.assets.open(file.name).use { input -> file.outputStream().use { input.copyTo(it) } }
      Uri.fromFile(file).toString()
    }
  }
}

internal object LibraryTransfer {
  private const val OLD = "com.jethan44.sirum"
  private const val AUTHORITY = "$OLD.librarytransfer"
  private const val DATABASE = "SQLite/reader.db"
  private fun stage(context: Context) = File(context.noBackupFilesDir, "library-transfer-v1")

  @Synchronized fun status(context: Context): String {
    if (File(stage(context), "ready").isFile) return "copy"
    if (File(context.filesDir, DATABASE).exists() ||
        context.getSharedPreferences("library-transfer", 0).getBoolean("done", false)) return "reader"
    val pm = context.packageManager
    try { pm.getApplicationInfo(OLD, 0) } catch (_: PackageManager.NameNotFoundException) { return "reader" }
    if (pm.checkSignatures(context.packageName, OLD) != PackageManager.SIGNATURE_MATCH) return "differentSigner"
    return if (pm.resolveContentProvider(AUTHORITY, 0)?.packageName == OLD) "copy" else "helper"
  }

  @Synchronized fun copyLibrary(context: Context) {
    val stage = stage(context)
    val ready = File(stage, "ready")
    if (!ready.exists()) {
      check(status(context) == "copy") { "Install the signed Sirum transfer helper first." }
      check(!File(context.filesDir, "books").exists()) { "This installation already contains books." }
      check(!stage.exists() || stage.deleteRecursively())
      check(stage.mkdirs())
      try {
        val uri = Uri.parse("content://$AUTHORITY/v1")
        val input = requireNotNull(context.contentResolver.openInputStream(uri))
        ZipInputStream(input.buffered()).use { zip ->
          var complete = false
          while (true) {
            val entry = zip.nextEntry ?: break
            check(!complete)
            val name = entry.name.removeSuffix("/")
            if (name == "transfer-complete-v1") {
              complete = true
            } else {
              check(name == "books" || name.startsWith("books/") ||
                name in setOf(DATABASE, "$DATABASE-wal", "$DATABASE-journal"))
              check(name.split('/').none { it.isEmpty() || it == "." || it == ".." })
              val file = File(stage, name)
              if (entry.isDirectory) {
                check(file.mkdirs() || file.isDirectory)
              } else {
                file.parentFile!!.mkdirs()
                check(file.createNewFile())
                file.outputStream().use { zip.copyTo(it, 32768) }
              }
            }
            zip.closeEntry()
          }
          check(complete) { "The library copy was interrupted." }
        }
        val database = File(stage, DATABASE)
        if (database.exists()) prepareDatabase(database, context)
        else check(!File(stage, "books").exists()) { "The source database is missing." }
        check(ready.createNewFile())
      } catch (e: Exception) {
        stage.deleteRecursively()
        throw e
      }
    }
    // Both directories share the app's private filesystem. A ready stage can finish after process death.
    // Publish the database last. Never replace a destination that a reader has already populated.
    for (name in listOf("books", DATABASE)) {
      val source = File(stage, name)
      if (source.exists()) {
        val target = File(context.filesDir, name)
        target.parentFile!!.mkdirs()
        check(!target.exists() && source.renameTo(target)) { "Could not finish copying the library." }
      }
    }
    check(context.getSharedPreferences("library-transfer", 0).edit().putBoolean("done", true).commit())
    check(stage.deleteRecursively())
  }

  private fun prepareDatabase(file: File, context: Context) {
    SQLiteDatabase.openDatabase(file.path, null,
      SQLiteDatabase.OPEN_READWRITE or SQLiteDatabase.NO_LOCALIZED_COLLATORS).use { db ->
      val schema = db.version
      check(schema in 1..6) { "This library uses an unsupported Sirum database version." }
      db.rawQuery("PRAGMA integrity_check", null).use { check(it.moveToFirst() && it.getString(0) == "ok") }
      db.rawQuery("PRAGMA foreign_key_check", null).use { check(!it.moveToFirst()) }
      // Fold committed WAL pages into the staged database before moving it away from its sidecars.
      db.rawQuery("PRAGMA journal_mode=DELETE", null).use {
        check(it.moveToFirst() && it.getString(0).equals("delete", ignoreCase = true))
      }
      val destination = Uri.fromFile(File(context.filesDir, "books")).toString() + "/"
      val oldFiles = context.packageManager.getApplicationInfo(OLD, 0).dataDir + "/files/books/"
      val prefixes = setOf(oldFiles, "/data/data/$OLD/files/books/").map { Uri.fromFile(File(it)).toString() + "/" }
      db.beginTransaction()
      try {
        val pathColumns = if (schema == 1) listOf("local_uri") else listOf("local_uri", "cover_uri", "text_dir")
        for (column in pathColumns) {
          for (prefix in prefixes) {
            db.execSQL("UPDATE documents SET $column = ? || substr($column, length(?) + 1) " +
              "WHERE substr($column, 1, length(?)) = ?", arrayOf(destination, prefix, prefix, prefix))
          }
        }
        db.setTransactionSuccessful()
      } finally { db.endTransaction() }
    }
  }
}
