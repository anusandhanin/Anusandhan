// PYQ Intelligence — embedding + clustering worker helpers.
// Server-only. Loaded from the /api/public/hooks/pyq-reindex route.

const EMBEDDING_MODEL = "openai/text-embedding-3-small"; // 1536 dims
const EMBEDDING_URL = "https://ai.gateway.lovable.dev/v1/embeddings";
const CLUSTER_THRESHOLD = 0.82; // cosine similarity

function toVectorLiteral(v: number[]): string {
  return `[${v.join(",")}]`;
}

function questionText(row: { stem: string; options: unknown }): string {
  const opts = Array.isArray(row.options)
    ? row.options
        .map((o: any, i: number) =>
          typeof o === "string" ? o : (o?.text ?? o?.label ?? ""),
        )
        .filter(Boolean)
        .map((t: string, i: number) => `(${String.fromCharCode(65 + i)}) ${t}`)
        .join(" ")
    : "";
  return `${row.stem}${opts ? "\n" + opts : ""}`.slice(0, 6000);
}

async function embedBatch(inputs: string[]): Promise<number[][]> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");
  const res = await fetch(EMBEDDING_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model: EMBEDDING_MODEL, input: inputs }),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`Embedding gateway ${res.status}: ${t.slice(0, 400)}`);
  }
  const json = (await res.json()) as {
    data: Array<{ index: number; embedding: number[] }>;
  };
  const out: number[][] = new Array(inputs.length);
  for (const d of json.data) out[d.index] = d.embedding;
  return out;
}

export type EmbedResult = {
  embedded: number;
  batches: number;
  remaining: number;
};

export async function embedUnembedded(
  supabaseAdmin: any,
  { maxQuestions = 200, batchSize = 32 }: { maxQuestions?: number; batchSize?: number } = {},
): Promise<EmbedResult> {
  let embedded = 0;
  let batches = 0;
  while (embedded < maxQuestions) {
    const take = Math.min(batchSize, maxQuestions - embedded);
    const { data, error } = await supabaseAdmin.rpc("pyq_unembedded_batch", {
      _limit: take,
    });
    if (error) throw new Error(`pyq_unembedded_batch: ${error.message}`);
    const rows = (data ?? []) as Array<{ id: string; stem: string; options: unknown }>;
    if (rows.length === 0) break;

    const vectors = await embedBatch(rows.map((r) => questionText(r)));
    const payload = rows.map((r, i) => ({
      question_id: r.id,
      embedding: toVectorLiteral(vectors[i]) as unknown as number[],
      model_version: EMBEDDING_MODEL,
      updated_at: new Date().toISOString(),
    }));
    const { error: upErr } = await supabaseAdmin
      .from("pyq_embeddings")
      .upsert(payload, { onConflict: "question_id" });
    if (upErr) throw new Error(`upsert pyq_embeddings: ${upErr.message}`);

    embedded += rows.length;
    batches += 1;
    if (rows.length < take) break;
  }
  // Signal whether more remain
  const { count } = await supabaseAdmin
    .from("pyq_questions")
    .select("id", { count: "exact", head: true });
  const { count: embCount } = await supabaseAdmin
    .from("pyq_embeddings")
    .select("question_id", { count: "exact", head: true });
  return {
    embedded,
    batches,
    remaining: Math.max(0, (count ?? 0) - (embCount ?? 0)),
  };
}

// -- Clustering ------------------------------------------------------------
// Greedy nearest-centroid clustering per (exam_id, topic_id | chapter_id).
// Pulls embeddings back as JSON via a lightweight RPC-free query.

function cosine(a: number[], b: number[]): number {
  let dot = 0,
    na = 0,
    nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

function parseVector(raw: unknown): number[] {
  if (Array.isArray(raw)) return raw as number[];
  if (typeof raw === "string") {
    const trimmed = raw.replace(/^\[|\]$/g, "");
    return trimmed.split(",").map(Number);
  }
  return [];
}

export type ClusterResult = {
  groups: number;
  clusters: number;
  memberships: number;
};

export async function recomputeClusters(
  supabaseAdmin: any,
  { examId }: { examId?: string } = {},
): Promise<ClusterResult> {
  // Load all embeddings joined with question grouping fields.
  const q = supabaseAdmin
    .from("pyq_embeddings")
    .select(
      "question_id, embedding, pyq_questions!inner(id, exam_id, subject_id, chapter_id, topic_id, concept_id, stem)",
    );
  if (examId) q.eq("pyq_questions.exam_id", examId);
  const { data, error } = await q;
  if (error) throw new Error(`load embeddings: ${error.message}`);

  type Row = {
    question_id: string;
    embedding: unknown;
    pyq_questions: {
      id: string;
      exam_id: string;
      subject_id: string | null;
      chapter_id: string | null;
      topic_id: string | null;
      concept_id: string | null;
      stem: string;
    };
  };
  const rows = (data ?? []) as Row[];
  const buckets = new Map<string, Row[]>();
  for (const r of rows) {
    const q = r.pyq_questions;
    const key = `${q.exam_id}|${q.topic_id ?? q.chapter_id ?? q.subject_id ?? "_"}`;
    let arr = buckets.get(key);
    if (!arr) buckets.set(key, (arr = []));
    arr.push(r);
  }

  // Wipe existing clusters for these exams so we can regenerate deterministically.
  const affectedExams = examId
    ? [examId]
    : Array.from(new Set(rows.map((r) => r.pyq_questions.exam_id)));
  if (affectedExams.length) {
    const { data: existing } = await supabaseAdmin
      .from("pyq_clusters")
      .select("id")
      .in("exam_id", affectedExams);
    const ids = (existing ?? []).map((e: any) => e.id);
    if (ids.length) {
      await supabaseAdmin.from("pyq_question_clusters").delete().in("cluster_id", ids);
      await supabaseAdmin.from("pyq_clusters").delete().in("id", ids);
    }
  }

  let clustersMade = 0;
  let memberships = 0;

  for (const [_, bucket] of buckets) {
    if (bucket.length === 0) continue;
    const vecs = bucket.map((r) => parseVector(r.embedding));
    type Centroid = { vec: number[]; members: number[]; canonicalIdx: number };
    const centroids: Centroid[] = [];

    for (let i = 0; i < bucket.length; i++) {
      const v = vecs[i];
      let bestIdx = -1;
      let bestSim = -1;
      for (let c = 0; c < centroids.length; c++) {
        const s = cosine(v, centroids[c].vec);
        if (s > bestSim) {
          bestSim = s;
          bestIdx = c;
        }
      }
      if (bestIdx >= 0 && bestSim >= CLUSTER_THRESHOLD) {
        const c = centroids[bestIdx];
        const n = c.members.length;
        // incremental mean
        for (let k = 0; k < v.length; k++) {
          c.vec[k] = (c.vec[k] * n + v[k]) / (n + 1);
        }
        c.members.push(i);
      } else {
        centroids.push({ vec: v.slice(), members: [i], canonicalIdx: i });
      }
    }

    for (const c of centroids) {
      const canonical = bucket[c.canonicalIdx].pyq_questions;
      const { data: inserted, error: insErr } = await supabaseAdmin
        .from("pyq_clusters")
        .insert({
          exam_id: canonical.exam_id,
          subject_id: canonical.subject_id,
          chapter_id: canonical.chapter_id,
          topic_id: canonical.topic_id,
          concept_id: canonical.concept_id,
          canonical_question_id: canonical.id,
          centroid: toVectorLiteral(c.vec) as unknown as number[],
          size: c.members.length,
          label: canonical.stem.slice(0, 120),
        })
        .select("id")
        .single();
      if (insErr) throw new Error(`insert pyq_clusters: ${insErr.message}`);
      const clusterId = (inserted as any).id;
      clustersMade += 1;

      const rowsToInsert = c.members.map((idx) => ({
        cluster_id: clusterId,
        question_id: bucket[idx].pyq_questions.id,
        similarity: cosine(vecs[idx], c.vec),
      }));
      // chunk inserts
      for (let s = 0; s < rowsToInsert.length; s += 500) {
        const slice = rowsToInsert.slice(s, s + 500);
        const { error: mErr } = await supabaseAdmin
          .from("pyq_question_clusters")
          .insert(slice);
        if (mErr) throw new Error(`insert memberships: ${mErr.message}`);
        memberships += slice.length;
      }
    }
  }

  return { groups: buckets.size, clusters: clustersMade, memberships };
}

export async function refreshAggregates(
  supabaseAdmin: any,
  { examId }: { examId?: string } = {},
): Promise<{ yearly_rows: number; weight_rows: number }> {
  const { data: yr, error: e1 } = await supabaseAdmin.rpc(
    "refresh_pyq_yearly_stats",
    { _exam_id: examId ?? null },
  );
  if (e1) throw new Error(`refresh_pyq_yearly_stats: ${e1.message}`);
  const { data: wr, error: e2 } = await supabaseAdmin.rpc(
    "refresh_pyq_concept_weights",
    { _exam_id: examId ?? null },
  );
  if (e2) throw new Error(`refresh_pyq_concept_weights: ${e2.message}`);
  return { yearly_rows: (yr as number) ?? 0, weight_rows: (wr as number) ?? 0 };
}
