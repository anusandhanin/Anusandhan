import type { OrchestratorEventType, WorkerCapability } from "@/lib/schema/raman-orchestrator";

/**
 * Dynamic worker registry. Workers register capabilities at runtime;
 * the orchestrator never depends on a hardcoded worker list.
 */
class WorkerRegistry {
  private workers = new Map<string, WorkerCapability>();

  register(worker: WorkerCapability): void {
    this.workers.set(worker.worker_id, worker);
  }

  unregister(workerId: string): void {
    this.workers.delete(workerId);
  }

  get(workerId: string): WorkerCapability | undefined {
    return this.workers.get(workerId);
  }

  list(): WorkerCapability[] {
    return Array.from(this.workers.values());
  }

  findByEvent(event: OrchestratorEventType): WorkerCapability[] {
    return this.list().filter((w) => w.events.includes(event));
  }

  findByCapability(capability: string): WorkerCapability[] {
    return this.list().filter((w) => w.capabilities.includes(capability));
  }

  clear(): void {
    this.workers.clear();
  }
}

export const workerRegistry = new WorkerRegistry();

// Register default Anusandhan workforce
const DEFAULT_WORKERS: WorkerCapability[] = [
  {
    worker_id: "document-reader",
    name: "Document Reader Agent",
    version: "1.0",
    events: ["student.uploaded_pdf", "student.uploaded_image", "student.uploaded_notes"],
    capabilities: ["ocr", "pdf_parse", "structure_extraction"],
    health: "healthy",
  },
  {
    worker_id: "exam-architect",
    name: "Exam Architect Agent",
    version: "1.0",
    events: ["exam.added", "exam.updated", "student.selected_exam"],
    capabilities: ["exam_intelligence", "knowledge_graph"],
    health: "healthy",
  },
  {
    worker_id: "syllabus-builder",
    name: "Syllabus Builder Agent",
    version: "1.0",
    events: ["syllabus.updated", "student.uploaded_pdf"],
    capabilities: ["syllabus_parse", "topic_tree"],
    health: "healthy",
  },
  {
    worker_id: "pyq-intelligence",
    name: "PYQ Intelligence Agent",
    version: "1.0",
    events: ["pyq.uploaded"],
    capabilities: ["pyq_trends", "question_classification"],
    health: "healthy",
  },
  {
    worker_id: "mock-architect",
    name: "Mock Architect Agent",
    version: "1.0",
    events: ["mock.published", "student.started_mock", "student.finished_mock"],
    capabilities: ["mock_generation", "adaptive_difficulty"],
    health: "healthy",
  },
  {
    worker_id: "content-generator",
    name: "Content Generator Agent",
    version: "1.0",
    events: ["student.generated_notes", "student.generated_flashcards"],
    capabilities: ["notes", "flashcards", "mindmap", "revision_sheet"],
    health: "healthy",
  },
  {
    worker_id: "analytics-readiness",
    name: "Analytics & Readiness Agent",
    version: "1.0",
    events: ["student.finished_mock", "student.completed_mission", "student.session_finished"],
    capabilities: ["readiness_score", "prediction"],
    health: "healthy",
  },
  {
    worker_id: "daily-mission",
    name: "Daily Mission Agent",
    version: "1.0",
    events: ["student.logged_in", "student.session_started", "student.completed_mission"],
    capabilities: ["mission_plan", "personalization"],
    health: "healthy",
  },
  {
    worker_id: "notification-watcher",
    name: "Notification Watcher Agent",
    version: "1.0",
    events: ["notification.failed"],
    capabilities: ["notification_dispatch", "retry"],
    health: "healthy",
  },
  {
    worker_id: "workforce-dashboard",
    name: "Workforce Dashboard",
    version: "1.0",
    events: [],
    capabilities: ["observability", "telemetry"],
    health: "healthy",
  },
];

for (const w of DEFAULT_WORKERS) workerRegistry.register(w);
