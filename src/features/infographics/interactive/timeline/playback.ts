/**
 * Timeline / process playback controller.
 *
 * Pure state — the UI wraps in setInterval / rAF. Supports play, pause,
 * previous, next and playback speed for historical and process diagrams.
 */

export interface PlaybackState {
  index: number;
  total: number;
  playing: boolean;
  speed: number; // 0.5 .. 3
  loop?: boolean;
}

export function initPlayback(total: number, opts?: Partial<PlaybackState>): PlaybackState {
  return { index: 0, total, playing: false, speed: 1, loop: false, ...opts };
}

export const play = (s: PlaybackState): PlaybackState => ({ ...s, playing: true });
export const pause = (s: PlaybackState): PlaybackState => ({ ...s, playing: false });

export function next(s: PlaybackState): PlaybackState {
  if (s.index + 1 >= s.total) {
    return s.loop ? { ...s, index: 0 } : { ...s, playing: false };
  }
  return { ...s, index: s.index + 1 };
}

export function prev(s: PlaybackState): PlaybackState {
  if (s.index === 0) return s;
  return { ...s, index: s.index - 1 };
}

export const seek = (s: PlaybackState, index: number): PlaybackState =>
  ({ ...s, index: Math.max(0, Math.min(s.total - 1, index)) });

export const setSpeed = (s: PlaybackState, speed: number): PlaybackState =>
  ({ ...s, speed: Math.max(0.25, Math.min(4, speed)) });

/** Frame interval in ms for a given base step and current speed. */
export function frameIntervalMs(baseMs: number, s: PlaybackState): number {
  return Math.max(80, Math.round(baseMs / s.speed));
}
