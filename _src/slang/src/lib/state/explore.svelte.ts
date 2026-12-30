/**
 * Asks the word explorer to open a word, from anywhere in the story (a dot
 * clicked in the river). `nonce` lets the same word be asked for twice.
 */
export const explore = $state({ id: null as string | null, nonce: 0 });

export function exploreWord(id: string) {
	explore.id = id;
	explore.nonce += 1;
}
