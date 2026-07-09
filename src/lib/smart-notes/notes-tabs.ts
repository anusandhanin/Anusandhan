/**
 * Smart Notes — tabbed session.
 *
 * A Tab represents an open note in the workspace. The tab list is a
 * serializable data structure with an "active" pointer plus pinned /
 * dirty flags. Reordering and restore-closed are pure functions.
 */

export type NoteTab = {
  note_id: string;
  pinned: boolean;
  dirty: boolean;
  scroll?: number;
  cursor?: number;
};

export type NoteTabsState = {
  tabs: NoteTab[];
  active_id: string | null;
  recently_closed: string[];   // stack (last 20)
};

export function emptyTabsState(): NoteTabsState {
  return { tabs: [], active_id: null, recently_closed: [] };
}

function upsert(state: NoteTabsState, note_id: string, pinned = false): NoteTabsState {
  const existing = state.tabs.find((t) => t.note_id === note_id);
  if (existing) return { ...state, active_id: note_id };
  return {
    ...state,
    tabs: [...state.tabs, { note_id, pinned, dirty: false }],
    active_id: note_id,
  };
}

export function openTab(state: NoteTabsState, note_id: string): NoteTabsState {
  const restored = state.recently_closed.filter((id) => id !== note_id);
  return { ...upsert(state, note_id), recently_closed: restored };
}

export function closeTab(state: NoteTabsState, note_id: string): NoteTabsState {
  const tabs = state.tabs.filter((t) => t.note_id !== note_id);
  const active = state.active_id === note_id ? (tabs[tabs.length - 1]?.note_id ?? null) : state.active_id;
  const recent = [note_id, ...state.recently_closed.filter((id) => id !== note_id)].slice(0, 20);
  return { tabs, active_id: active, recently_closed: recent };
}

export function reorderTabs(state: NoteTabsState, from: number, to: number): NoteTabsState {
  if (from === to || from < 0 || to < 0 || from >= state.tabs.length || to >= state.tabs.length) return state;
  const tabs = [...state.tabs];
  const [moved] = tabs.splice(from, 1);
  tabs.splice(to, 0, moved);
  return { ...state, tabs };
}

export function pinTab(state: NoteTabsState, note_id: string, pinned: boolean): NoteTabsState {
  return { ...state, tabs: state.tabs.map((t) => t.note_id === note_id ? { ...t, pinned } : t) };
}

export function markDirty(state: NoteTabsState, note_id: string, dirty: boolean): NoteTabsState {
  return { ...state, tabs: state.tabs.map((t) => t.note_id === note_id ? { ...t, dirty } : t) };
}

export function restoreLastClosed(state: NoteTabsState): { state: NoteTabsState; note_id: string | null } {
  const [head, ...rest] = state.recently_closed;
  if (!head) return { state, note_id: null };
  return { state: { ...upsert(state, head), recently_closed: rest }, note_id: head };
}

export function setActive(state: NoteTabsState, note_id: string): NoteTabsState {
  if (!state.tabs.some((t) => t.note_id === note_id)) return state;
  return { ...state, active_id: note_id };
}

export function updateTabPosition(state: NoteTabsState, note_id: string, scroll?: number, cursor?: number): NoteTabsState {
  return { ...state, tabs: state.tabs.map((t) => t.note_id === note_id ? { ...t, scroll, cursor } : t) };
}
