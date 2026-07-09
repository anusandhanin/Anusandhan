import type { Citation, KGEntity } from "@/lib/kg/types";
import type { HybridSearchResponse, RetrievalResult } from "@/lib/retrieval/types";

export type QueryIntent = "concept" | "formula" | "numerical" | "revision" | "doubt" | "pyq" | "general";

export interface UserContext {
  userId: string;
  examId: string;
  level: "beginner" | "intermediate" | "advanced";
  weakTopics: string[];
  strongTopics: string[];
  preferredLanguage: string;
  studyPattern: "daily" | "sporadic" | "intensive";
  engagement?: number;
}

export interface ExamContext {
  examId: string;
  importantTopics: string[];
  highWeightageTopics: string[];
  difficulty: "easy" | "moderate" | "hard";
  syllabus?: { subject: string; chapters: string[] }[];
  cutoffTrend?: number[];
}

export interface ConceptRef { id: string; name: string; summary?: string; }
export interface FormulaRef { id: string; latex: string; description?: string; }
export interface DefinitionRef { id: string; term: string; definition: string; }
export interface RelationRef { from: string; to: string; type: string; }

export interface KnowledgeContext {
  concepts: ConceptRef[];
  formulas: FormulaRef[];
  definitions: DefinitionRef[];
  relationships: RelationRef[];
}

export interface RetrievalContextSlice {
  documents: RetrievalResult[];
  pyqs: RetrievalResult[];
  notes: RetrievalResult[];
  flashcards: RetrievalResult[];
  score: number;
  citations: Citation[];
}

export interface LearningContext {
  currentTopic?: string;
  completion: number;
  revisionLevel: number;
  lastActivity?: string;
  mockScore?: number;
}

export interface MemoryContext {
  recentQueries: string[];
  weakConcepts: string[];
  mistakes: string[];
  pastExplanations?: string[];
}

export interface AIContext {
  query: string;
  intent: QueryIntent;
  user: UserContext;
  exam: ExamContext;
  knowledge: KnowledgeContext;
  retrieval: RetrievalContextSlice;
  learning: LearningContext;
  memory: MemoryContext;
  metadata: {
    timestamp: number;
    version: string;
    source: string[];
    confidenceScore: number;
    tokenBudget: number;
    tokensUsed: number;
    debug?: ContextDebugTrace;
  };
}

export interface ContextDebugTrace {
  fetched: Record<string, number>;
  droppedForBudget: string[];
  compressionRatio: number;
  prioritization: string[];
}

export interface AIContextInput {
  userId: string;
  query: string;
  examId: string;
  topicId?: string;
  tokenBudget?: number;
  debug?: boolean;
}

export interface ContextProviders {
  getUserContext: (userId: string, examId: string) => Promise<UserContext>;
  getExamContext: (examId: string) => Promise<ExamContext>;
  getLearningContext: (userId: string, examId: string, topicId?: string) => Promise<LearningContext>;
  getMemoryContext: (userId: string, query: string) => Promise<MemoryContext>;
  getRetrieval: (query: string, examId: string, topicId?: string) => Promise<HybridSearchResponse>;
  getKnowledgeFromEntities?: (entities: KGEntity[]) => KnowledgeContext;
}
