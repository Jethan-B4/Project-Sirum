// Exclusive transactions and the import log use separate SQLite connections.
// Queue only database writes. File reads, hashing and indexing stay concurrent.
let writer = Promise.resolve();

export function queueImportWrite<T>(write: () => Promise<T>) {
  const next = writer.then(write);
  writer = next.then(() => {}, () => {});
  return next;
}

// A settings or progress write can briefly hold SQLite's single writer lock.
// Retry only a rolled-back transaction, never file operations or log inserts.
export function commitImport(transaction: () => Promise<void>) {
  return queueImportWrite(async () => {
    const delays = [25, 75, 150];
    for (let attempt = 0; ; attempt++) {
      try {
        return await transaction();
      } catch (error) {
        if (attempt >= delays.length || !/SQLITE_BUSY|database is locked/i.test(String(error))) {
          throw error;
        }
        await new Promise(resolve => setTimeout(resolve, delays[attempt]));
      }
    }
  });
}
