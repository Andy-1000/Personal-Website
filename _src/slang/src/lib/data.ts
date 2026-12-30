import termsFile from '$data/terms.json';
import eventsFile from '$data/events.json';

export type GenId =
	| 'older'
	| 'lost'
	| 'greatest'
	| 'silent'
	| 'boomers'
	| 'genx'
	| 'millennials'
	| 'genz'
	| 'genalpha';

export interface Term {
	id: string;
	term: string;
	def: string;
	ex: string;
	att: number;
	attSrc: string;
	attBasis: string;
	pop: number | null;
	/** How the mainstream year was found: from a curve, a documented date, or a best guess. */
	popBasis: 'curve' | 'citations' | 'lag' | 'documented' | '';
	peak: number | null;
	fall: number | null;
	revived: number | null;
	gen: GenId;
	genBasis: string;
	genSrc: string | null;
	origin: string[];
	originConf: 'documented' | 'likely' | 'unknown' | null;
	originSrc: string | null;
	originNote: string | null;
	status: 'alive' | 'dated' | 'revived' | 'ironic' | 'unknown';
	curve: 'ngram' | 'trends' | 'wiktionary' | null;
	q: 'clean' | 'low' | 'none';
	/** The phrase counted in books, where it differs from the term ("okay" for OK). */
	query: string | null;
	region: string;
	sensitive: boolean;
	notes: string | null;
}

export interface Generation {
	id: GenId;
	name: string;
	born: [number | null, number];
}

export interface Event {
	term_id: string;
	date: string;
	stage: string;
	event: string;
	source_url: string;
}

export const generations = termsFile.meta.generations as Generation[];
export const terms = termsFile.terms as Term[];
export const events = eventsFile as Event[];
export const built = termsFile.meta.built;

export const termById = new Map(terms.map((t) => [t.id, t]));
export const genById = new Map(generations.map((g) => [g.id, g]));

export const genColour = (id: GenId) => `var(--gen-${id})`;

export const GEN_SHORT: Record<GenId, string> = {
	older: 'Earlier',
	lost: 'Lost',
	greatest: 'Greatest',
	silent: 'Silent',
	boomers: 'Boomers',
	genx: 'Gen X',
	millennials: 'Millennials',
	genz: 'Gen Z',
	genalpha: 'Gen Alpha'
};

/** Legend entries for the generation ramp, oldest first. */
export const genLegend = (ids: GenId[] = generations.map((g) => g.id)) =>
	ids.map((id) => ({ label: GEN_SHORT[id], colour: genColour(id) }));

export const ORIGINS: Record<string, string> = {
	aave: 'Black American speech (AAVE)',
	jazz: 'Jazz and swing musicians',
	ballroom: 'Ballroom and LGBTQ+ culture',
	hiphop: 'Hip hop',
	military: 'The military',
	underworld: 'Criminals and prisons',
	drugs: 'Drug culture',
	surf: 'Surfers and skaters',
	campus: 'Students and teenagers',
	counterculture: 'Beats and hippies',
	internet: 'Internet forums and social media',
	gaming: 'Gaming and streaming',
	media: 'The press, stage, film, TV and songs',
	music: 'Rock and pop music scenes',
	sport: 'Sport',
	chicano: 'Chicano and Latino English',
	australia: 'Australian English',
	britain: 'British English',
	general: 'General slang'
};

export interface Series {
	ngram: { start: number; step: 'year'; terms: Record<string, (number | null)[]> };
	trends: { start: string; end: string; step: 'month'; terms: Record<string, (number | null)[]> };
	wiktionary: {
		start: string;
		end: string;
		step: 'month';
		terms: Record<string, (number | null)[]>;
	};
}

let seriesPromise: Promise<Series> | null = null;

/** Curves are loaded on demand: the page itself ships only term metadata. */
export function loadSeries(): Promise<Series> {
	seriesPromise ??= import('$data/series.json').then((m) => m.default as unknown as Series);
	return seriesPromise;
}

/** A term's primary curve as [time, share-of-peak] points (time in fractional years). */
export function curvePoints(series: Series, t: Term): [number, number][] {
	if (!t.curve) return [];
	const src = series[t.curve];
	const values = src.terms[t.id];
	if (!values) return [];
	const pts: [number, number][] = [];
	if (t.curve === 'ngram') {
		values.forEach((v, i) => v != null && pts.push([(src.start as number) + i, v / 1000]));
	} else {
		const [y, m] = (src.start as string).split('-').map(Number);
		values.forEach((v, i) => v != null && pts.push([y + (m - 1 + i) / 12, v / 1000]));
	}
	return pts;
}

/** Era type class for a year: the period face the story uses for words of that time. */
export function eraClass(year: number): string {
	if (year < 1935) return 'era-1920';
	if (year < 1955) return 'era-1940';
	if (year < 1975) return 'era-1960';
	if (year < 2000) return 'era-1980';
	return 'era-2000';
}

export const STATUS_LABEL: Record<Term['status'], { short: string; detail: string }> = {
	alive: { short: 'Still going', detail: 'never fell below a quarter of its peak for long' },
	dated: { short: 'Faded', detail: 'fell below a quarter of its peak and stayed there' },
	revived: { short: 'Revived', detail: 'faded, then climbed back above half its peak' },
	ironic: { short: 'Mostly ironic now', detail: 'according to its dictionary entry' },
	unknown: { short: 'Unknown', detail: 'no reliable frequency curve' }
};

export const BASIS_LABEL: Record<string, string> = {
	GDoS: "Green's Dictionary of Slang",
	'Merriam-Webster': 'Merriam-Webster',
	'documented use': 'documented first use'
};

export const SOURCE_LABEL = {
	ngram: 'Google Books Ngram, English Fiction',
	trends: 'Google Trends',
	wiktionary: 'Wiktionary lookups'
} as const;
