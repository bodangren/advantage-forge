/** The blank that stands for a word the student has not found yet (3 to 6 underscores). */
export const blankOf = (word: string): string => '_'.repeat(Math.min(6, Math.max(3, word.length)));
