// All story text lives in story.aml (ArchieML) so it can be edited without
// touching components. It's parsed at build time.
import raw from './story.aml?raw';
import archieml from 'archieml';

export const copy = archieml.load(raw);

/**
 * Fill %name% tokens in copy with numbers computed from the data, so a count in
 * the text can't drift from the chart beside it.
 */
export function fill(text, vars) {
  return text.replace(/%(\w+)%/g, (m, k) => (k in vars ? vars[k] : m));
}

/** Split a paragraph with [[shown|term]] markers into plain and marked pieces. */
export function marked(paragraph) {
  const parts = [];
  const re = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
  let last = 0;
  let m;
  while ((m = re.exec(paragraph))) {
    if (m.index > last) parts.push({ text: paragraph.slice(last, m.index) });
    parts.push({ text: m[1], term: m[2] ?? m[1].toLowerCase() });
    last = re.lastIndex;
  }
  if (last < paragraph.length) parts.push({ text: paragraph.slice(last) });
  return parts;
}
