// All story text lives in story.aml (ArchieML: plain text, forgiving, no
// quotes to escape) so it can be edited without touching components.
import archieml from 'archieml';
import raw from './story.aml?raw';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const copy: any = archieml.load(raw);

/** Replace {name} placeholders with values. */
export function fill(text: string, values: Record<string, string | number>): string {
	return text.replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? `{${k}}`));
}

/** Split a comma-separated list from the copy file into trimmed ids. */
export function ids(text: string | undefined): string[] {
	return (text ?? '')
		.split(',')
		.map((s) => s.trim())
		.filter(Boolean);
}
