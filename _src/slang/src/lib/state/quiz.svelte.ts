/**
 * Quiz answers, held in memory only: nothing is stored or sent anywhere.
 * They power the "linguistic age" result near the end of the story.
 */
export type Answer = 'use' | 'ironic' | 'never';

export const quiz = $state({
	answers: {} as Record<string, Answer>
});

export function answer(id: string, value: Answer) {
	quiz.answers[id] = value;
}

export function reset() {
	quiz.answers = {};
}
