export type ChartKind =
  | "timeseries"
  | "heatmap"
  | "pie"
  | "bar"
  | "area"
  | "treemap"
  | "sankey"
  | "graph"
  | "histogram";

export interface DashboardWidget {
  id: string;
  title: string;
  chart: ChartKind;
  metric?: string;
  event?: string;
  window?: string;
}

export interface Dashboard {
  id: string;
  name: string;
  description?: string;
  widgets: DashboardWidget[];
}

export const CANONICAL_DASHBOARDS: Dashboard[] = [
  { id: "executive", name: "Executive", widgets: [] },
  { id: "system-health", name: "System Health", widgets: [] },
  { id: "ai-usage", name: "AI Usage", widgets: [] },
  { id: "tokens", name: "Tokens", widgets: [] },
  { id: "cost", name: "Cost", widgets: [] },
  { id: "latency", name: "Latency", widgets: [] },
  { id: "workflow", name: "Workflow", widgets: [] },
  { id: "provider", name: "Provider", widgets: [] },
  { id: "evaluation", name: "Evaluation", widgets: [] },
  { id: "student", name: "Student", widgets: [] },
  { id: "learning-analytics", name: "Learning Analytics", widgets: [] },
  { id: "agent", name: "Agent", widgets: [] },
  { id: "queue", name: "Queue", widgets: [] },
  { id: "infrastructure", name: "Infrastructure", widgets: [] },
  { id: "cache", name: "Cache", widgets: [] },
  { id: "knowledge-graph", name: "Knowledge Graph", widgets: [] },
  { id: "mock-test", name: "Mock Test", widgets: [] },
  { id: "tutor", name: "Tutor", widgets: [] },
  { id: "notification", name: "Notification", widgets: [] },
  { id: "revenue", name: "Revenue", widgets: [] },
  { id: "admin", name: "Admin", widgets: [] },
];

export class DashboardRegistry {
  private dashboards = new Map<string, Dashboard>();
  constructor(seed: Dashboard[] = CANONICAL_DASHBOARDS) {
    for (const d of seed) this.dashboards.set(d.id, d);
  }
  register(d: Dashboard) {
    this.dashboards.set(d.id, d);
  }
  get(id: string) {
    return this.dashboards.get(id);
  }
  list() {
    return [...this.dashboards.values()];
  }
}
