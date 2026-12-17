**## Table `documents`**



\### Columns



| Name | Type | Constraints |

|------|------|-------------|

| `id` | `uuid` | Primary |

| `user\_id` | `uuid` |  |

| `title` | `text` |  |

| `author` | `text` |  Nullable |

| `content\_hash` | `text` |  |

| `size\_bytes` | `int8` |  Nullable |

| `encoding` | `text` |  Nullable |

| `normalization\_version` | `int4` |  |

| `char\_count` | `int4` |  Nullable |

| `storage\_path` | `text` |  Nullable |

| `created\_at` | `timestamptz` |  |

| `updated\_at` | `timestamptz` |  |

| `deleted\_at` | `timestamptz` |  Nullable |

| `server\_updated\_at` | `timestamptz` |  |

| `format` | `text` |  |

| `chapter\_count` | `int4` |  |

| `cover\_width` | `int4` |  Nullable |

| `cover\_height` | `int4` |  Nullable |



\## Table `reading\_progress`



\### Columns



| Name | Type | Constraints |

|------|------|-------------|

| `document\_id` | `uuid` | Primary |

| `user\_id` | `uuid` |  |

| `char\_offset` | `int4` |  |

| `percent` | `float4` |  |

| `snippet` | `text` |  Nullable |

| `last\_read\_at` | `timestamptz` |  |

| `created\_at` | `timestamptz` |  |

| `updated\_at` | `timestamptz` |  |

| `deleted\_at` | `timestamptz` |  Nullable |

| `server\_updated\_at` | `timestamptz` |  |

| `chapter\_index` | `int4` |  |

| `chapter\_char\_offset` | `int4` |  |



\## Table `bookmarks`



\### Columns



| Name | Type | Constraints |

|------|------|-------------|

| `id` | `uuid` | Primary |

| `user\_id` | `uuid` |  |

| `document\_id` | `uuid` |  |

| `char\_offset` | `int4` |  |

| `label` | `text` |  Nullable |

| `snippet` | `text` |  Nullable |

| `created\_at` | `timestamptz` |  |

| `updated\_at` | `timestamptz` |  |

| `deleted\_at` | `timestamptz` |  Nullable |

| `server\_updated\_at` | `timestamptz` |  |

| `chapter\_index` | `int4` |  |

| `chapter\_char\_offset` | `int4` |  |



\## Table `highlights`



\### Columns



| Name | Type | Constraints |

|------|------|-------------|

| `id` | `uuid` | Primary |

| `user\_id` | `uuid` |  |

| `document\_id` | `uuid` |  |

| `start\_offset` | `int4` |  |

| `end\_offset` | `int4` |  |

| `color` | `text` |  Nullable |

| `note` | `text` |  Nullable |

| `created\_at` | `timestamptz` |  |

| `updated\_at` | `timestamptz` |  |

| `deleted\_at` | `timestamptz` |  Nullable |

| `server\_updated\_at` | `timestamptz` |  |

| `chapter\_index` | `int4` |  |



\## Table `settings`



\### Columns



| Name | Type | Constraints |

|------|------|-------------|

| `user\_id` | `uuid` | Primary |

| `key` | `text` | Primary |

| `value` | `jsonb` |  |

| `updated\_at` | `timestamptz` |  |

| `server\_updated\_at` | `timestamptz` |  |



\## Table `import\_log`



\### Columns



| Name | Type | Constraints |

|------|------|-------------|

| `id` | `uuid` | Primary |

| `user\_id` | `uuid` |  |

| `file\_name` | `text` |  |

| `source\_uri` | `text` |  Nullable |

| `status` | `text` |  |

| `reason` | `text` |  Nullable |

| `created\_at` | `timestamptz` |  |



\## RLS Policies



\### `documents`



| Policy | Command | Roles | Action | USING | WITH CHECK |

|--------|---------|-------|--------|-------|------------|

| `documents\_select\_own` | SELECT | authenticated | PERMISSIVE | `(( SELECT auth.uid() AS uid) = user\_id)` | — |

| `documents\_insert\_own` | INSERT | authenticated | PERMISSIVE | — | `(( SELECT auth.uid() AS uid) = user\_id)` |

| `documents\_update\_own` | UPDATE | authenticated | PERMISSIVE | `(( SELECT auth.uid() AS uid) = user\_id)` | `(( SELECT auth.uid() AS uid) = user\_id)` |



\### `reading\_progress`



| Policy | Command | Roles | Action | USING | WITH CHECK |

|--------|---------|-------|--------|-------|------------|

| `reading\_progress\_select\_own` | SELECT | authenticated | PERMISSIVE | `(( SELECT auth.uid() AS uid) = user\_id)` | — |

| `reading\_progress\_insert\_own` | INSERT | authenticated | PERMISSIVE | — | `(( SELECT auth.uid() AS uid) = user\_id)` |

| `reading\_progress\_update\_own` | UPDATE | authenticated | PERMISSIVE | `(( SELECT auth.uid() AS uid) = user\_id)` | `(( SELECT auth.uid() AS uid) = user\_id)` |



\### `bookmarks`



| Policy | Command | Roles | Action | USING | WITH CHECK |

|--------|---------|-------|--------|-------|------------|

| `bookmarks\_select\_own` | SELECT | authenticated | PERMISSIVE | `(( SELECT auth.uid() AS uid) = user\_id)` | — |

| `bookmarks\_insert\_own` | INSERT | authenticated | PERMISSIVE | — | `(( SELECT auth.uid() AS uid) = user\_id)` |

| `bookmarks\_update\_own` | UPDATE | authenticated | PERMISSIVE | `(( SELECT auth.uid() AS uid) = user\_id)` | `(( SELECT auth.uid() AS uid) = user\_id)` |



\### `highlights`



| Policy | Command | Roles | Action | USING | WITH CHECK |

|--------|---------|-------|--------|-------|------------|

| `highlights\_select\_own` | SELECT | authenticated | PERMISSIVE | `(( SELECT auth.uid() AS uid) = user\_id)` | — |

| `highlights\_insert\_own` | INSERT | authenticated | PERMISSIVE | — | `(( SELECT auth.uid() AS uid) = user\_id)` |

| `highlights\_update\_own` | UPDATE | authenticated | PERMISSIVE | `(( SELECT auth.uid() AS uid) = user\_id)` | `(( SELECT auth.uid() AS uid) = user\_id)` |



\### `settings`



| Policy | Command | Roles | Action | USING | WITH CHECK |

|--------|---------|-------|--------|-------|------------|

| `settings\_select\_own` | SELECT | authenticated | PERMISSIVE | `(( SELECT auth.uid() AS uid) = user\_id)` | — |

| `settings\_insert\_own` | INSERT | authenticated | PERMISSIVE | — | `(( SELECT auth.uid() AS uid) = user\_id)` |

| `settings\_update\_own` | UPDATE | authenticated | PERMISSIVE | `(( SELECT auth.uid() AS uid) = user\_id)` | `(( SELECT auth.uid() AS uid) = user\_id)` |



\### `import\_log`



| Policy | Command | Roles | Action | USING | WITH CHECK |

|--------|---------|-------|--------|-------|------------|

| `import\_log\_select\_own` | SELECT | authenticated | PERMISSIVE | `(( SELECT auth.uid() AS uid) = user\_id)` | — |

| `import\_log\_insert\_own` | INSERT | authenticated | PERMISSIVE | — | `(( SELECT auth.uid() AS uid) = user\_id)` |

| `import\_log\_update\_own` | UPDATE | authenticated | PERMISSIVE | `(( SELECT auth.uid() AS uid) = user\_id)` | `(( SELECT auth.uid() AS uid) = user\_id)` |





