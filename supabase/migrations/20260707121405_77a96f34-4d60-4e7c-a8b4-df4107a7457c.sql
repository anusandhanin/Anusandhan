
-- Slice 5: Knowledge Retrieval — allow students to read published+approved
-- content and add a vector-search RPC over content_extracted_items.

-- Read-only policy: any authenticated user can see approved items whose
-- parent document is published. Admin ALL-policy from earlier migration remains.
CREATE POLICY "Authenticated read published approved items"
  ON public.content_extracted_items FOR SELECT TO authenticated
  USING (
    approved = true
    AND EXISTS (
      SELECT 1 FROM public.content_documents d
      WHERE d.id = document_id
        AND d.review_status = 'published'
        AND d.status = 'ready'
    )
  );

-- Allow reading the parent document metadata for citations.
CREATE POLICY "Authenticated read published documents"
  ON public.content_documents FOR SELECT TO authenticated
  USING (review_status = 'published' AND status = 'ready');

-- Vector similarity search RPC. Filters to published+approved via the same
-- predicates so RLS + RPC agree. Returns top-N with cosine similarity.
CREATE OR REPLACE FUNCTION public.match_content_items(
  query_embedding vector(1536),
  match_count int DEFAULT 8,
  filter_exam text DEFAULT NULL,
  filter_subject text DEFAULT NULL,
  filter_kinds text[] DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  document_id uuid,
  kind text,
  title text,
  body text,
  data jsonb,
  page_start int,
  page_end int,
  language text,
  similarity float,
  document_title text,
  document_exam text,
  document_subject text,
  document_chapter text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    i.id,
    i.document_id,
    i.kind,
    i.title,
    i.body,
    i.data,
    i.page_start,
    i.page_end,
    i.language,
    1 - (i.embedding <=> query_embedding) AS similarity,
    d.title AS document_title,
    d.exam AS document_exam,
    d.subject AS document_subject,
    d.chapter AS document_chapter
  FROM public.content_extracted_items i
  JOIN public.content_documents d ON d.id = i.document_id
  WHERE i.approved = true
    AND i.embedding IS NOT NULL
    AND d.review_status = 'published'
    AND d.status = 'ready'
    AND (filter_exam IS NULL OR d.exam = filter_exam)
    AND (filter_subject IS NULL OR d.subject = filter_subject)
    AND (filter_kinds IS NULL OR i.kind = ANY(filter_kinds))
  ORDER BY i.embedding <=> query_embedding
  LIMIT LEAST(GREATEST(match_count, 1), 50);
$$;

GRANT EXECUTE ON FUNCTION public.match_content_items(vector, int, text, text, text[]) TO authenticated;
