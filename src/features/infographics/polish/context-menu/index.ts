/**
 * Right-click context menu registry for canvas blocks. The editor
 * builds a `ContextMenu` from `menuFor(block, capabilities)`.
 */

export type ContextAction =
  | "duplicate" | "move" | "group" | "lock" | "hide"
  | "bring-forward" | "send-back" | "convert" | "beautify"
  | "ask-raman" | "delete";

export interface ContextMenuItem {
  id: ContextAction;
  label: string;
  hint?: string;
  shortcut?: string;
  destructive?: boolean;
  disabled?: boolean;
  divider?: boolean;
}

export interface ContextCapabilities {
  canGroup: boolean;
  canConvert: boolean;
  canBeautify: boolean;
}

export function menuFor(caps: ContextCapabilities): ContextMenuItem[] {
  return [
    { id: "duplicate", label: "Duplicate", shortcut: "⌘D" },
    { id: "move", label: "Move to…" },
    { id: "group", label: "Group", shortcut: "⌘G", disabled: !caps.canGroup },
    { id: "lock", label: "Lock" },
    { id: "hide", label: "Hide" },
    { id: "bring-forward", label: "Bring forward", shortcut: "⌘]", divider: true },
    { id: "send-back", label: "Send back", shortcut: "⌘[" },
    { id: "convert", label: "Convert to…", disabled: !caps.canConvert, divider: true },
    { id: "beautify", label: "Beautify with Raman", disabled: !caps.canBeautify },
    { id: "ask-raman", label: "Ask Raman about this" },
    { id: "delete", label: "Delete", shortcut: "⌫", destructive: true, divider: true },
  ];
}
