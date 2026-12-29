import { sql as init } from './001_init';
import { sql as formatsAndChapters } from './002_formats_and_chapters';
import { sql as coversAndImportLog } from './003_covers_and_import_log';
import { sql as libraryCategories } from './004_library_categories';
import { sql as importName } from './005_import_name';
import { sql as historyVisibility } from './006_history_visibility';
import { sql as completion } from './007_completion';

export type Migration = { version: number; sql: string };

// Append new migrations here with the next version number.
// Never edit a migration that has shipped.
export const migrations: Migration[] = [
  { version: 1, sql: init },
  { version: 2, sql: formatsAndChapters },
  { version: 3, sql: coversAndImportLog },
  { version: 4, sql: libraryCategories },
  { version: 5, sql: importName },
  { version: 6, sql: historyVisibility },
  { version: 7, sql: completion },
];
