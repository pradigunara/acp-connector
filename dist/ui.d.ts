/**
 * Shared command-UI rendering primitives, per docs/command-ui-spec.md.
 * Every operator-facing list/confirmation follows the same anatomy:
 *
 *   <icon> <Title>[ "<filter>"] (<count>)
 *   <blank>
 *   <numbered rows, never capped, names untruncated>
 *   <blank>
 *   <footer lines, one action per line>
 *
 * Mobile-first: no em-dashes (separator is ` · `), no leading bullets,
 * current value marked with a trailing ✓.
 */
/** Semantic icons per config option. Category wins over id; well-known
 * id fallbacks cover agents that name the same knob differently. */
export declare function optionIcon(id: string, category?: string): string;
/** Prompts always truncate at 60 chars, UI and logs (spec rule 4b):
 * the first part is enough to recognize the prompt and not exposing the
 * whole content is a security property. */
export declare const PROMPT_TRUNC = 60;
export declare function truncPrompt(text: string, max?: number): string;
/** A footer line: italic label, plain command. One action per line. */
export declare function footerLine(label: string, command: string): string;
/** Error line per spec: `❌ <what> · <the fix>`, one line. */
export declare function errorLine(what: string, fix: string): string;
export interface PickerRow {
    value: string;
    name: string;
}
/**
 * Render a numbered picker list per spec anatomy. Rows are never capped
 * and names never truncated; long output chunks at the transport layer.
 * The row matching `currentValue` gets a trailing ✓.
 */
export declare function renderPickerList({ icon, title, filter, rows, currentValue, footer, }: {
    icon: string;
    title: string;
    filter?: string;
    rows: PickerRow[];
    currentValue?: string;
    footer?: string[];
}): string;
/** Substring filter over rows, case-insensitive, matching name or value. */
export declare function filterRows(rows: PickerRow[], text: string): PickerRow[];
//# sourceMappingURL=ui.d.ts.map