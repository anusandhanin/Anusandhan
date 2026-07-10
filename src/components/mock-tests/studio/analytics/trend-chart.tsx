// Lazy-loaded trend chart. Kept minimal so the analytics view stays fast.
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from "recharts";
import type { TrendPoint } from "./analytics-view-model";

export function TrendChart({ trend }: { trend: TrendPoint[] }) {
  if (trend.length === 0) {
    return <div className="h-56 grid place-items-center text-xs text-muted-foreground">No attempts yet.</div>;
  }
  const data = trend.map((p) => ({
    name: `#${p.index}`,
    accuracy: p.accuracy,
    readiness: p.readiness,
    speed: p.avgSecPerQ,
  }));
  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: -10 }}>
          <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
          <XAxis dataKey="name" fontSize={11} />
          <YAxis fontSize={11} domain={[0, 100]} />
          <Tooltip
            contentStyle={{ fontSize: 12, borderRadius: 8 }}
            formatter={(v: number, k: string) => k === "speed" ? [`${v}s`, "Speed"] : [`${v}%`, k]}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Line type="monotone" dataKey="accuracy" stroke="#6366f1" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="readiness" stroke="#10b981" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
