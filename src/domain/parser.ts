import { Decimal, type Dec } from './decimal';
import { leadingNumberWordToDigits } from './number-words';
import type { Unit } from './types';

/**
 * Local, rule-based parser for ingredient lines (TZ §7 feature 4) — no AI, no network.
 * "300 г борошна", "2 cups sugar", "1 1/2 tbsp cocoa", "борошно 300 г".
 * Anything it can't read returns `null` → the UI falls back to a manual form, without an error.
 */

/** A known ingredient: `names` holds every form/synonym in any language (first = display name). */
export interface LexiconEntry {
  id: string;
  names: readonly string[];
}

export interface ParsedLine {
  qty: Dec;
  unit: Unit;
  /** False when no unit was typed and `pcs` was assumed ("3 яйця"). */
  unitExplicit: boolean;
  /** Name as typed, cleaned (lower case, single spaces). */
  name: string;
  /** Best lexicon match, if any. */
  match?: LexiconEntry | undefined;
}

const VULGAR: Record<string, string> = {
  '¼': '0.25',
  '½': '0.5',
  '¾': '0.75',
  '⅓': '1/3',
  '⅔': '2/3',
  '⅛': '0.125',
  '⅜': '0.375',
  '⅝': '0.625',
  '⅞': '0.875',
  '⅕': '0.2',
};
const VULGAR_CLASS = `[${Object.keys(VULGAR).join('')}]`;

function vulgarValue(ch: string): Dec {
  const v = VULGAR[ch] ?? '0';
  if (v.includes('/')) {
    const [n = '0', d = '1'] = v.split('/');
    return new Decimal(n).div(d);
  }
  return new Decimal(v);
}

// Order matters: pure fraction, mixed number, decimal (+ optional vulgar), vulgar alone.
const QTY = new RegExp(
  String.raw`^(?:(\d+)\s*\/\s*(\d+)|(\d+)\s+(\d+)\s*\/\s*(\d+)|(\d+(?:[.,]\d+)?)\s*(${VULGAR_CLASS})?|(${VULGAR_CLASS}))`,
  'u',
);

function parseQty(text: string): { qty: Dec; rest: string } | null {
  const m = QTY.exec(text);
  if (!m) return null;
  let qty: Dec;
  if (m[1] && m[2]) {
    if (m[2] === '0') return null;
    qty = new Decimal(m[1]).div(m[2]);
  } else if (m[3] && m[4] && m[5]) {
    if (m[5] === '0') return null;
    qty = new Decimal(m[3]).plus(new Decimal(m[4]).div(m[5]));
  } else if (m[6]) {
    qty = new Decimal(m[6].replace(',', '.'));
    if (m[7]) qty = qty.plus(vulgarValue(m[7]));
  } else {
    qty = vulgarValue(m[8] ?? '');
  }
  return { qty, rest: text.slice(m[0].length) };
}

/**
 * Unit aliases in en, uk, ru, pl, de, es. Checked in order; each must not be followed by a letter
 * (so "cucharadita" is never read as "cucharada", nor "łyżeczka" as "łyżka").
 */
const UNIT_PATTERNS: readonly [Unit, string][] = [
  ['fl_oz', String.raw`fl\.?\s*oz\.?|fluid\s+ounces?`],
  [
    'tbsp',
    String.raw`tablespoons?|tbsps?\.?|tbs\.?|ст\.?\s*л\.?|столов\p{L}*\s+ложк\p{L}*|ст\.\s*ложк\p{L}*` +
      String.raw`|łyżk\p{L}*|essl[öo]ffel\p{L}*|el\.?|cucharadas?|cdas?\.?`,
  ],
  [
    'tsp',
    String.raw`teaspoons?|tsps?\.?|ч\.?\s*л\.?|чайн\p{L}*\s+ложк\p{L}*|ч\.\s*ложк\p{L}*` +
      String.raw`|łyżeczk\p{L}*|teel[öo]ffel\p{L}*|tl\.?|cucharaditas?|cdtas?\.?|cditas?\.?`,
  ],
  [
    'kg',
    String.raw`kilograms?|kilogrammes?|kilogram\p{L}*|kilos?|kgs?\.?|кілограм\p{L}*|килограмм\p{L}*|кг\.?`,
  ],
  ['ml', String.raw`millilit(?:er|re)s?|mililitr\p{L}*|ml\.?|мілілітр\p{L}*|миллилитр\p{L}*|мл\.?`],
  ['cup', String.raw`cups?|склянк\p{L}*|склянок|стакан\p{L}*|szklank\p{L}*|tassen?|tazas?`],
  ['lb', String.raw`pounds?|lbs?\.?|фунт\p{L}*`],
  ['oz', String.raw`ounces?|oz\.?|унці\p{L}*|унци\p{L}*`],
  [
    'pcs',
    String.raw`pieces?|pcs\.?|pc\.?|штук\p{L}*|шт\.?|sztuk\p{L}*|szt\.?|stück|stk\.?|unidad(?:es)?|uds?\.?`,
  ],
  ['g', String.raw`grams?|grammes?|gram\p{L}*|gr\.?|g\.?|грам\p{L}*|гр\.?|г\.?`],
  ['l', String.raw`lit(?:er|re)s?|litr\p{L}*|l\.?|літр\p{L}*|литр\p{L}*|л\.?`],
];

const UNIT_RES = UNIT_PATTERNS.map(
  ([unit, pattern]) => [unit, new RegExp(String.raw`^(?:${pattern})(?!\p{L})`, 'iu')] as const,
);

function parseUnit(text: string): { unit: Unit; rest: string } | null {
  for (const [unit, re] of UNIT_RES) {
    const m = re.exec(text);
    if (m) return { unit, rest: text.slice(m[0].length) };
  }
  return null;
}

/** "2 cups of sugar" → "sugar"; trims punctuation and extra spaces. */
function cleanName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[’`ʼ']/g, '’')
    .replace(/^\s*(?:of|x|de)\s+/i, '') // "2 cups of sugar", "300 g de harina"
    .replace(/[,;:.!?()]+/g, ' ')
    .replace(/(^|\s)[—–-]+(?=\s|$)/g, ' ') // "борошно — 300 г": a free-standing dash
    .replace(/\s+/g, ' ')
    .trim();
}

interface QtyUnit {
  qty: Dec;
  unit: Unit;
  unitExplicit: boolean;
}

/** Reads "<qty>[ ]<unit>" at the start of `text`. */
function readAmount(text: string): { amount: QtyUnit; rest: string } | null {
  const q = parseQty(text);
  if (!q) return null;
  const afterQty = q.rest.replace(/^\s+/, '');
  const u = parseUnit(afterQty);
  if (u) return { amount: { qty: q.qty, unit: u.unit, unitExplicit: true }, rest: u.rest };
  // A number glued to letters that are not a unit ("3eggs") is still a count.
  return { amount: { qty: q.qty, unit: 'pcs', unitExplicit: false }, rest: q.rest };
}

export function parseIngredientLine(
  input: string,
  lexicon: readonly LexiconEntry[] = [],
): ParsedLine | null {
  const text = leadingNumberWordToDigits(input.normalize('NFC').trim());
  if (!text) return null;

  // 1) "<amount> <name>"
  const lead = readAmount(text);
  if (lead) {
    const name = cleanName(lead.rest);
    if (!name) return null;
    return { ...lead.amount, name, match: matchLexicon(name, lexicon) };
  }

  // 2) "<name> <amount>"
  const tail = /^(.*?\p{L}.*?)\s+(\d[\d\s.,/]*\s*\p{L}*\.?\s*\p{L}*\.?)$/u.exec(text);
  if (tail?.[1] && tail[2]) {
    const amount = readAmount(tail[2]);
    if (amount && amount.rest.trim() === '') {
      const name = cleanName(tail[1]);
      if (name) return { ...amount.amount, name, match: matchLexicon(name, lexicon) };
    }
  }
  return null;
}

// ─── Name matching ───────────────────────────────────────────────────────────

const UK_ENDINGS = [
  // adjectives ("вершкового масла", "соєвий віск"; ru "сливочного", "соевая")
  'ого',
  'ому',
  'ими',
  'ыми',
  'ій',
  'ої',
  'ий',
  'ый',
  'ая',
  'яя',
  'ое',
  'ее',
  'ые',
  'ие',
  'ой',
  'им',
  'ым',
  'их',
  'ых',
  // nouns
  'ями',
  'ами',
  'ові',
  'еві',
  'ою',
  'ею',
  'ів',
  'ей',
  'ам',
  'ям',
  'ах',
  'ях',
  'ом',
  'ем',
  'а',
  'я',
  'у',
  'ю',
  'і',
  'и',
  'ы',
  'е',
  'є',
  'о',
  'ь',
  'й',
];

/** Very small stemmer: Ukrainian/Russian case/number endings and English plurals. */
export function stem(word: string): string {
  const w = word.toLowerCase();
  if (/^[a-z]+$/.test(w)) {
    if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`;
    if (w.length > 4 && /(?:oes|ches|shes|xes|sses)$/.test(w)) return w.slice(0, -2);
    if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
    return w;
  }
  for (const ending of UK_ENDINGS) {
    if (w.endsWith(ending) && w.length - ending.length >= 3) return w.slice(0, -ending.length);
  }
  return w;
}

function phraseStem(phrase: string): string[] {
  return cleanName(phrase).split(' ').filter(Boolean).map(stem);
}

function distance(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0] ?? 0;
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = prev[j] ?? 0;
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      prev[j] = Math.min((prev[j] ?? 0) + 1, (prev[j - 1] ?? 0) + 1, diag + cost);
      diag = temp;
    }
  }
  return prev[b.length] ?? 0;
}

function startsWithStems(input: string[], entry: string[]): boolean {
  return entry.length > 0 && entry.length <= input.length && entry.every((s, i) => s === input[i]);
}

/** Same number of words; each word equal or one letter apart (both ≥ 4 letters). */
function fuzzyEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let differing = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i] ?? '';
    const y = b[i] ?? '';
    if (x === y) continue;
    if (x.length < 4 || y.length < 4 || distance(x, y) !== 1) return false;
    differing++;
  }
  return differing > 0;
}

/**
 * Matches a typed name against the lexicon: exact stems → longest prefix of stems →
 * one-letter typo / fleeting vowel ("цукру" ↔ "цукор", "воску" ↔ "віск") in words of ≥ 4 letters,
 * only when the fuzzy match is unique. Never guesses between several candidates.
 */
export function matchLexicon(
  name: string,
  lexicon: readonly LexiconEntry[],
): LexiconEntry | undefined {
  const input = phraseStem(name);
  if (input.length === 0) return undefined;
  const key = input.join(' ');

  let prefix: { entry: LexiconEntry; len: number } | undefined;
  const fuzzy = new Set<LexiconEntry>();

  for (const entry of lexicon) {
    for (const n of entry.names) {
      const stems = phraseStem(n);
      if (stems.join(' ') === key) return entry;
      if (startsWithStems(input, stems) && (!prefix || stems.length > prefix.len)) {
        prefix = { entry, len: stems.length };
      }
      if (fuzzyEqual(input, stems)) fuzzy.add(entry);
    }
  }
  if (prefix) return prefix.entry;
  if (fuzzy.size === 1) return [...fuzzy][0];
  return undefined;
}

// ─── A whole recipe pasted at once ──────────────────────────────────────────

/** Bullets and numbering at the start of a line: "- ", "• ", "1. ", "2) ". */
const BULLET = /^\s*(?:[-–—•*·▪●○◦]+|\d{1,2}[.)])\s+/u;
/** "борошно — 300 г", "мука: 300 г", "flour - 2 cups" → name and amount. */
const NAME_AMOUNT_SEPARATOR = /\s*(?:[—–:]|\s-)\s*(?=\d|[¼½¾⅓⅔⅛⅜⅝⅞⅕])/u;

/**
 * Splits pasted text (notes, a message, a web page) into ingredient lines: one per line,
 * bullets/numbering removed, "name — amount" turned into "name amount", empty lines dropped.
 */
export function splitRecipeLines(text: string): string[] {
  return text
    .normalize('NFC')
    .split(/\r?\n/)
    .map((raw) =>
      raw
        .replace(BULLET, '')
        .replace(NAME_AMOUNT_SEPARATOR, ' ')
        .replace(/[\s,;.]+$/u, '')
        .trim(),
    )
    .filter((line) => line !== '');
}

export interface RecipeTextLine {
  /** The line as it will be shown back to the person. */
  text: string;
  /** Null when the line is not an ingredient ("Для крему:") or can't be read. */
  parsed: ParsedLine | null;
}

/** Every line of a pasted recipe, parsed with the same rules as a single typed line. */
export function parseRecipeText(
  text: string,
  lexicon: readonly LexiconEntry[] = [],
): RecipeTextLine[] {
  return splitRecipeLines(text).map((line) => ({
    text: line,
    parsed: parseIngredientLine(line, lexicon),
  }));
}
