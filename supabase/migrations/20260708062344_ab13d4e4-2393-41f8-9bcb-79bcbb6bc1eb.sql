
-- Phase 2: Standardize pdf_chunks on openai/text-embedding-3-small (1536 dims)
-- The old 3072-dim embeddings from google/gemini-embedding-001 are not comparable
-- to the new model, so we clear them; users can re-index each PDF from the UI.

DROP FUNCTION IF EXISTS public.match_pdf_chunks(vector, uuid, integer, text[], integer, integer);

-- Clear stale embeddings before shrinking the column so no cast is attempted.
UPDATE public.pdf_chunks SET embedding = NULL WHERE embedding IS NOT NULL;

ALTER TABLE public.pdf_chunks
  ALTER COLUMN embedding TYPE vector(1536);

-- Mark documents as needing re-indexing.
UPDATE public.pdf_documents
   SET indexed_at = NULL, chunk_count = 0
 WHERE indexed_at IS NOT NULL;

DELETE FROM public.pdf_chunks;

-- HNSW is directly indexable at 1536 dims (< 2000 ceiling).
CREATE INDEX IF NOT EXISTS pdf_chunks_embedding_hnsw
  ON public.pdf_chunks USING hnsw (embedding vector_cosine_ops);

-- Recreate RPC at 1536 dims. Called by service_role only (see prior phase);
-- the caller pre-verifies document ownership under RLS, so we accept _user_id
-- explicitly instead of relying on auth.uid() (which is NULL under service_role).
CREATE OR REPLACE FUNCTION public.match_pdf_chunks(
  _query_embedding vector(1536),
  _document_id     uuid,
  _user_id         uuid,
  _match_count     integer default 8,
  _kinds           text[] default null,
  _min_page        integer default null,
  _max_page        integer default null
)
RETURNS TABLE (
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
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.id, c.chunk_index, c.page, c.page_end,
    c.chapter_title, c.heading, c.kind, c.text,
    1 - (c.embedding <=> _query_embedding) AS similarity
  FROM public.pdf_chunks c
  WHERE c.document_id = _document_id
    AND c.user_id     = _user_id
    AND c.embedding IS NOT NULL
    AND (_kinds    IS NULL OR c.kind = ANY(_kinds))
    AND (_min_page IS NULL OR c.page >= _min_page)
    AND (_max_page IS NULL OR c.page <= _max_page)
  ORDER BY c.embedding <=> _query_embedding
  LIMIT GREATEST(1, LEAST(_match_count, 40));
$$;

REVOKE EXECUTE ON FUNCTION public.match_pdf_chunks(vector, uuid, uuid, integer, text[], integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.match_pdf_chunks(vector, uuid, uuid, integer, text[], integer, integer) TO service_role;
