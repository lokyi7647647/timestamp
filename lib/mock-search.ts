/**
 * Stand-in for AI search: ranks timestamped lines by keyword overlap with the
 * query. The real app will send the index and the query to an LLM instead.
 */

const STOP_WORDS = new Set(
  "the and when they them their him his her she was are where what who why how with from that this then there into onto about does explain explains explained talk talks part show shows mean means can you your its it's for are not find get look like want see moment bit section video discuss discusses covers any all some".split(
    " ",
  ),
);

export type Searchable = {
  start: number;
  text: string;
  /** Surrounding context, such as a chapter title. Counts for less than the text. */
  context?: string;
};

export type Ranked<T> = { item: T; confidence: number };

/** Crude stemming so "rotating" ~ "rotate" and "multiplication" ~ "multiply". */
function stem(word: string) {
  return word.replace(/(ications?|ations?|ing|ed|ies|es|s|y)$/, "");
}

function tokens(text: string) {
  return (
    text
      .toLowerCase()
      .match(/[a-z0-9]+/g)
      ?.filter((w) => (w.length > 2 || /\d/.test(w)) && !STOP_WORDS.has(w))
      .map(stem) ?? []
  );
}

function matches(queryWord: string, lineWord: string) {
  if (queryWord === lineWord) return true;
  const shorter = Math.min(queryWord.length, lineWord.length);
  return shorter >= 4 && (lineWord.startsWith(queryWord) || queryWord.startsWith(lineWord));
}

/**
 * The best matches for `query`, highest first. Lines closer together than
 * `minGapSec` count as one moment. Confidence is 50–98.
 */
export function rankByKeywords<T extends Searchable>(
  items: T[],
  query: string,
  { limit = 3, minGapSec = 10 }: { limit?: number; minGapSec?: number } = {},
): Ranked<T>[] {
  const words = [...new Set(tokens(query))];
  if (words.length === 0) return [];

  const index = items.map((item) => ({
    item,
    words: tokens(item.text),
    contextWords: item.context ? tokens(item.context) : [],
  }));

  // Rarer words count for more, so "eigenvalue" outweighs "vector".
  const weight = new Map(
    words.map((w) => {
      const df = index.filter((line) => line.words.some((lw) => matches(w, lw))).length;
      return [w, Math.log(1 + index.length / (1 + df))];
    }),
  );
  const best = words.reduce((sum, w) => sum + weight.get(w)!, 0);

  const scored = index
    .map((line) => ({
      line,
      score: words.reduce((sum, w) => {
        if (line.words.some((lw) => matches(w, lw))) return sum + weight.get(w)!;
        if (line.contextWords.some((cw) => matches(w, cw))) return sum + weight.get(w)! * 0.3;
        return sum;
      }, 0),
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.line.item.start - b.line.item.start);

  const picked: typeof scored = [];
  for (const hit of scored) {
    if (picked.length === limit) break;
    if (picked.every((p) => Math.abs(p.line.item.start - hit.line.item.start) >= minGapSec)) picked.push(hit);
  }

  return picked.map(({ line, score }) => ({
    item: line.item,
    confidence: Math.min(98, Math.round(50 + 48 * (score / best))),
  }));
}
