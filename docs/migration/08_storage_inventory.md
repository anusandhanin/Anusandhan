# 08 — Storage Inventory

Four buckets, all **private** (`public = false`), no size limits, no MIME allow-lists.

| Bucket | Public | File size limit | Allowed MIME | Purpose |
|---|---|---|---|---|
| `avatars` | no | none | none | Profile pictures (`profiles.avatar_url`) |
| `content-sources` | no | none | none | Admin-uploaded source material feeding `content_sources` / `content_documents` |
| `tutor-uploads` | no | none | none | Student attachments sent to Raman / AI tutor (`ai_tutor_*`) |
| `database_export_25_07_26` | no | none | none | One-off database export archive — **not** used by application code |

## Policies on `storage.objects`

| Policy | Bucket | Roles | Rule |
|---|---|---|---|
| `Users manage own avatars` | avatars | authenticated | object owner = `auth.uid()` (first path segment) |
| `Avatars are readable` | avatars | authenticated | read within bucket |
| `Admins manage content-sources storage` | content-sources | authenticated | `public.has_role(auth.uid(), 'admin')` — **depends on the public schema** |
| `Users manage own tutor uploads` | tutor-uploads | authenticated | path prefix = `auth.uid()` |
| `Users read own tutor uploads` | tutor-uploads | authenticated | path prefix = `auth.uid()` |

Verbatim definitions are in `04_schema_export.sql` (storage section).

## Path conventions

```text
avatars/<user_id>/<filename>
tutor-uploads/<user_id>/<session_or_uuid>/<filename>
content-sources/<source_id>/<filename>
```

Code touching storage: `src/integrations/storage/`, avatar upload in profile settings,
tutor attachment upload in the Ask Raman composer, admin content upload in
`admin.content.*` routes.

## Migration steps

Because the **same Supabase project is reused**, buckets and objects do not move — nothing
to copy. Only verify:

1. Buckets exist and remain private.
2. The five policies exist (recreate from `04_schema_export.sql` if the schema was rebuilt).
3. `public.has_role()` exists before creating the content-sources policy.
4. Signed-URL generation still works from the new host (no CORS/host binding in Storage,
   but confirm one download end-to-end).

If you ever *do* move to a different Supabase project, copy objects with the Storage API
(list → download → upload preserving the path), then recreate buckets first with identical
names, since `profiles.avatar_url` and tutor attachment references store bucket-relative
paths.

## Cleanup opportunity

`database_export_25_07_26` is a snapshot artifact with no code references. Consider
deleting it after the migration is verified to reduce storage cost and attack surface.

## Verification

- [ ] Upload + display a new avatar
- [ ] Upload a PDF in Ask Raman and get a grounded answer
- [ ] Admin uploads a content source and it appears in `content_sources`
- [ ] A signed URL from user A cannot read user B's `tutor-uploads` path
