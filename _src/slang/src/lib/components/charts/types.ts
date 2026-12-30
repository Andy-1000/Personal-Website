export interface Line {
	id: string;
	points: [number, number][];
	colour: string;
	width?: number;
	dashed?: boolean;
	/** Direct label at the line's end, in ink beside a colour key. */
	label?: string;
	/** smooth (default), step (survival curves) or linear. */
	curve?: 'smooth' | 'step' | 'linear';
	/** Shade the area under the line (single-series charts only). */
	area?: boolean;
}

export interface Note {
	x: number;
	y: number;
	text: string;
	align?: 'start' | 'middle' | 'end';
	/** Draw a ring at (x, y) and put the text this many pixels above it. */
	lift?: number;
}

export interface Mark {
	x: number;
	/** A short badge (a stage number); the full text lives outside the chart. */
	badge: string;
	/** Read out in the hover tooltip and the accessible name. */
	label: string;
}

export interface LegendItem {
	label: string;
	colour: string;
	/** dot (default), line, dashed or hollow (an estimate). */
	kind?: 'dot' | 'line' | 'dashed' | 'hollow';
}

/** One word's life: the year it took off, and the year it faded (null: still going). */
export interface Life {
	id: string;
	pop: number;
	fall: number | null;
}

export interface LifeGroup {
	label: string;
	from: number;
	to: number;
	/** Shown beside the group: "4% faded within 20 years". */
	note: string;
}
