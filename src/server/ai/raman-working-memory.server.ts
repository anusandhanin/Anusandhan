// Phase 15.2 — Raman Working Memory.
// Lightweight, session-scoped memory derived from the current chat thread.
// No DB writes, no persistence — pure analysis of the messages already
// in-flight. Injected into the system prompt so Raman avoids repetition
// and adapts to the student's cognitive load.

type Msg = { role: "user" | "assistant" | "system"; content: string; attachments?: unknown[] };

const CONCEPT_STOP = new Set([
  "the","and","for","with","this","that","from","have","your","what","when","where","which","why","how","are","is","was","were","been","will","would","could","should","then","than","not","but","its","it's","you","yours","ours","their","them","him","her","his","hers","about","into","onto","also","just","some","any","all","one","two","three","first","next","last","step","concept","example","let","let's","okay","ok","yes","no","please","try","again","give","tell","show","explain","teach","help","solve","find","use","using","need","want","know","think","see","take","make","get","got","can","cannot","cant","do","does","did","done","here","there","today","yesterday","tomorrow","now","later","before","after","because","since","while","between","among","each","every","other","more","most","less","least","much","many","few","very","quite","really","so","too","either","neither","nor","or","if","unless","until"
]);

function extractConcepts(text: string): string[] {
  // Grab capitalized multi/single-word phrases as candidate concept names.
  const phrases = text.match(/\b[A-Z][a-zA-Z][a-zA-Z0-9-]*(?:\s+[A-Z][a-zA-Z][a-zA-Z0-9-]*){0,3}\b/g) ?? [];
  const out = new Set<string>();
  for (const p of phrases) {
    const norm = p.trim();
    if (norm.length < 3 || norm.length > 60) continue;
    const first = norm.split(/\s+/)[0].toLowerCase();
    if (CONCEPT_STOP.has(first)) continue;
    out.add(norm);
  }
  return Array.from(out).slice(0, 12);
}

function countMatches(text: string, re: RegExp): number {
  return (text.match(re) ?? []).length;
}

/** Build a compact Working Memory block for the current session. */
export function buildWorkingMemory(messages: Msg[]): string {
  if (!messages.length) return "";

  const userTurns = messages.filter((m) => m.role === "user");
  const assistantTurns = messages.filter((m) => m.role === "assistant");
  const assistantText = assistantTurns.map((m) => m.content).join("\n\n");
  const userText = userTurns.map((m) => m.content).join("\n\n");

  const concepts = extractConcepts(assistantText);
  const questionsAsked = userTurns.length;
  const diagrams = countMatches(assistantText, /```svg\b/gi) + countMatches(assistantText, /<svg\b/gi);
  const analogies = countMatches(assistantText, /\b(like|imagine|think of it as|analog(y|ous)|similar to)\b/gi);
  const examplesGiven = countMatches(assistantText, /\b(for example|for instance|e\.g\.|consider|suppose|say we)\b/gi);
  const attachments = messages.reduce((s, m) => s + (Array.isArray(m.attachments) ? m.attachments.length : 0), 0);

  // Confusion signal: user turns containing "don't get", "confused", "?", etc.
  const confusionHits = countMatches(userText, /\b(confus(ed|ing)|don'?t (get|understand)|not sure|lost|unclear|why (again|not)|still (don'?t|not))\b/gi)
    + countMatches(userText, /\bhuh\b|\bwhat\?|\bagain\?/gi);

  // Load = weighted signal from turn count + attachments + long assistant text.
  const totalChars = assistantText.length + userText.length;
  const loadScore =
    questionsAsked * 1.2 +
    diagrams * 1.5 +
    attachments * 1 +
    Math.floor(totalChars / 1500);
  const load = loadScore >= 14 ? "High" : loadScore >= 7 ? "Medium" : "Low";

  // Only include a section when it has real content.
  const lines: string[] = [];
  if (concepts.length) lines.push(`Already discussed: ${concepts.slice(0, 8).join(", ")}`);
  if (examplesGiven) lines.push(`Examples given: ${examplesGiven}`);
  if (analogies) lines.push(`Analogies used: ${analogies}`);
  if (diagrams) lines.push(`Diagrams shown: ${diagrams}`);
  if (questionsAsked) lines.push(`Questions this session: ${questionsAsked}`);
  if (confusionHits) lines.push(`Confusion signals: ${confusionHits}`);
  lines.push(`Cognitive load: ${load}`);

  const guidance: string[] = [
    "Do NOT repeat definitions, examples, analogies, or diagrams already delivered above — refer back briefly (\"as we saw earlier…\", \"building on that…\") unless the student explicitly asks to repeat.",
    "Maintain a coherent lesson thread; teach the next logical step rather than restarting.",
  ];
  if (load === "High") {
    guidance.push("Cognitive load is high: shorten the reply, prefer bullets and a mini-summary, delay advanced tangents, and consider suggesting a short break if the session is long.");
  } else if (load === "Low") {
    guidance.push("Cognitive load is low: it's safe to go a little deeper, connect related ideas, or add one challenge question.");
  }
  if (confusionHits >= 2) {
    guidance.push("Repeated confusion detected: slow the pace, break the step smaller, switch analogy, and confirm understanding with one short check.");
  }

  return `WORKING MEMORY (session-scoped — silent; never read aloud, never mention this label):\n${lines.join("\n")}\n\nGuidance:\n- ${guidance.join("\n- ")}`;
}
