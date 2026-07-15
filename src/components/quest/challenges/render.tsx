/**
 * Raman Quest — challenge switch.
 *
 * The one place the engine maps a ChallengeKind to its component. Adding a
 * new interaction type = one new file + one case here.
 */
import type { ChallengePayload, ChallengeProps } from "@/lib/quest/types";
import { LightningMatch } from "./lightning-match";
import { TimelineBuilder } from "./timeline-builder";
import { Classification } from "./classification";
import { McqRoom } from "./mcq-room";

type Props = {
  payload: ChallengePayload;
  onSubmit: ChallengeProps["onSubmit"];
  onHint: ChallengeProps["onHint"];
};

export function ChallengeRenderer({ payload, onSubmit, onHint }: Props) {
  switch (payload.kind) {
    case "lightning-match":
      return <LightningMatch payload={payload} onSubmit={onSubmit} onHint={onHint} />;
    case "timeline-builder":
      return <TimelineBuilder payload={payload} onSubmit={onSubmit} onHint={onHint} />;
    case "classification":
      return <Classification payload={payload} onSubmit={onSubmit} onHint={onHint} />;
    case "mcq-room":
      return <McqRoom payload={payload} onSubmit={onSubmit} onHint={onHint} />;
  }
}
