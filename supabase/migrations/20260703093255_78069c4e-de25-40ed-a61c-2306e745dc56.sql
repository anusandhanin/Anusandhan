-- Phase 4.4: Semantic AI Knowledge Engine
-- Adds pgvector-backed chunks per PDF document + a semantic-match RPC and a search history.

create extension if not exists vector;

-- --- pdf_chunks -------------------------------------------------------------
create table if not exists public.pdf_chunks (
  id            uuid primary key default gen_random_uuid(),
  document_id   uuid not null references public.pdf_documents(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  section_id    uuid references public.pdf_sections(id) on delete set null,
  chunk_index   integer not null,
  page          integer not null,
  page_end      integer,
  chapter_title text,
  heading       text,
  kind          text not null default 'paragraph',
  text          text not null,
  tokens        integer,
  embedding     vector(3072),
  embedding_model text,
  created_at    timestamptz not null default now(),
  unique (document_id, chunk_index)
);

grant select, insert, update, delete on public.pdf_chunks to authenticated;
grant all on public.pdf_chunks to service_role;

alter table public.pdf_chunks enable row level security;

create policy "Users manage their own pdf chunks"
  on public.pdf_chunks
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists pdf_chunks_doc_idx on public.pdf_chunks (document_id, chunk_index);
create index if not exists pdf_chunks_user_idx on public.pdf_chunks (user_id);
create index if not exists pdf_chunks_kind_idx on public.pdf_chunks (document_id, kind);

-- Note: vector(3072) exceeds the 2000-dim ceiling for HNSW/IVFFlat indexes in
-- pgvector 0.8. Semantic search runs as a scoped sequential scan against a
-- single document_id (typically < 10k rows), which is fast enough. If a
-- global multi-document search is added later, migrate to halfvec(3072) with
-- an HNSW index on halfvec_cosine_ops.

-- --- pdf_search_history -----------------------------------------------------
create table if not exists public.pdf_search_history (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  document_id  uuid references public.pdf_documents(id) on delete cascade,
  query        text not null,
  result_count integer,
  filters      jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);

grant select, insert, delete on public.pdf_search_history to authenticated;
grant all on public.pdf_search_history to service_role;

alter table public.pdf_search_history enable row level security;

create policy "Users manage their own pdf search history"
  on public.pdf_search_history
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists pdf_search_history_user_idx
  on public.pdf_search_history (user_id, document_id, created_at desc);

-- --- match_pdf_chunks RPC ---------------------------------------------------
-- Security definer so callers don't need direct table read on the RPC path;
-- filters strictly to the caller's rows. Never returns another user's chunks.
create or replace function public.match_pdf_chunks(
  _query_embedding vector(3072),
  _document_id     uuid,
  _match_count     integer default 8,
  _kinds           text[] default null,
  _min_page        integer default null,
  _max_page        integer default null
)
returns table (
  id            uuid,
  chunk_index   integer,
  page          integer,
  page_end      integer,
  chapter_title text,
  heading       text,
  kind          text,
  text          text,
  similarity    float
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id,
    c.chunk_index,
    c.page,
    c.page_end,
    c.chapter_title,
    c.heading,
    c.kind,
    c.text,
    1 - (c.embedding <=> _query_embedding) as similarity
  from public.pdf_chunks c
  where c.document_id = _document_id
    and c.user_id     = auth.uid()
    and c.embedding is not null
    and (_kinds is null or c.kind = any(_kinds))
    and (_min_page is null or c.page >= _min_page)
    and (_max_page is null or c.page <= _max_page)
  order by c.embedding <=> _query_embedding
  limit greatest(1, least(_match_count, 40));
$$;

grant execute on function public.match_pdf_chunks(vector, uuid, integer, text[], integer, integer)
  to authenticated;

-- --- pdf_documents.indexed_at + chunk_count ---------------------------------
alter table public.pdf_documents
  add column if not exists indexed_at   timestamptz,
  add column if not exists chunk_count  integer not null default 0;
