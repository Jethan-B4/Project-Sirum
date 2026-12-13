package com.jethan44.sirum.transfer;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.util.Log;
import java.io.*;
import java.util.zip.*;

/** This update replaces the old reader, so no reader or importer can write during a copy. */
public final class LibraryProvider extends ContentProvider {
  private static final String READER = "com.tanjiballs.sirum";
  @Override public boolean onCreate() { return true; }

  @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
    Context context = getContext();
    if (!READER.equals(getCallingPackage()) ||
        context.getPackageManager().checkSignatures(READER, context.getPackageName()) != PackageManager.SIGNATURE_MATCH) {
      throw new SecurityException("Only the signed Sirum reader can copy this library.");
    }
    if (!"r".equals(mode) || !"/v1".equals(uri.getPath())) throw new FileNotFoundException();
    return openPipeHelper(uri, "application/zip", null, context.getFilesDir(),
        (pipe, address, type, options, root) -> {
          try (ZipOutputStream zip = new ZipOutputStream(new BufferedOutputStream(
              new ParcelFileDescriptor.AutoCloseOutputStream(pipe)))) {
            zip.setLevel(0);
            byte[] buffer = new byte[32768];
            File db = new File(root, "SQLite/reader.db");
            if (!db.isFile() && new File(root, "books").exists()) throw new IOException("Library database missing");
            // Include committed WAL pages and any hot rollback journal. SQLite rebuilds the SHM index.
            for (String suffix : new String[]{"", "-wal", "-journal"}) {
              File f = new File(root, "SQLite/reader.db" + suffix);
              if (f.exists()) write(zip, f, "SQLite/" + f.getName(), buffer);
            }
            File books = new File(root, "books");
            if (books.exists()) write(zip, books, "books", buffer);
            zip.putNextEntry(new ZipEntry("transfer-complete-v1"));
            zip.closeEntry();
          } catch (IOException e) { Log.w("SirumTransfer", "Library transfer interrupted"); }
        });
  }

  private static void write(ZipOutputStream zip, File file, String path, byte[] buffer) throws IOException {
    try {
      if (android.system.OsConstants.S_ISLNK(android.system.Os.lstat(file.getPath()).st_mode))
        throw new IOException("Unexpected link");
    } catch (android.system.ErrnoException e) { throw new IOException(e); }
    if (file.isDirectory()) {
      zip.putNextEntry(new ZipEntry(path + "/"));
      zip.closeEntry();
      File[] children = file.listFiles();
      if (children == null) throw new IOException("Directory unavailable");
      for (File child : children) write(zip, child, path + "/" + child.getName(), buffer);
    } else {
      zip.putNextEntry(new ZipEntry(path));
      try (InputStream input = new FileInputStream(file)) {
        int n;
        while ((n = input.read(buffer)) != -1) zip.write(buffer, 0, n);
      }
      zip.closeEntry();
    }
  }

  @Override public String getType(Uri uri) { return "application/zip"; }
  @Override public Cursor query(Uri uri, String[] p, String s, String[] a, String order) { throw new UnsupportedOperationException(); }
  @Override public Uri insert(Uri uri, ContentValues v) { throw new UnsupportedOperationException(); }
  @Override public int update(Uri uri, ContentValues v, String s, String[] a) { throw new UnsupportedOperationException(); }
  @Override public int delete(Uri uri, String s, String[] a) { throw new UnsupportedOperationException(); }
}
