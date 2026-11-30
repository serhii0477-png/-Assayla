/**
 * Small number words at the start of a line → digits, so dictated or typed lines like
 * "два яйця", "пів склянки цукру", "half a cup of sugar", "zwei Eier" parse like "2 яйця".
 * Speech recognition writes big numbers as digits; only 0.5–12 come as words.
 */
const WORDS: Record<string, string> = {};

function add(value: string, words: string): void {
  for (const w of words.split(' ')) WORDS[w] = value;
}

// uk
add('0.5', 'пів половина');
add('1.5', 'півтори півтора');
add('1', 'один одна одне одну');
add('2', 'два дві');
add('3', 'три');
add('4', 'чотири');
add('5', 'п’ять пять');
add('6', 'шість');
add('7', 'сім');
add('8', 'вісім');
add('9', 'дев’ять девять');
add('10', 'десять');
add('11', 'одинадцять');
add('12', 'дванадцять');
// ru (shared words above are the same)
add('0.5', 'пол');
add('1.5', 'полтора полторы');
add('1', 'одно');
add('2', 'две');
add('4', 'четыре');
add('5', 'пять');
add('6', 'шесть');
add('7', 'семь');
add('8', 'восемь');
add('9', 'девять');
add('11', 'одиннадцать');
add('12', 'двенадцать');
// en
add('0.5', 'half');
add('1', 'one');
add('2', 'two');
add('3', 'three');
add('4', 'four');
add('5', 'five');
add('6', 'six');
add('7', 'seven');
add('8', 'eight');
add('9', 'nine');
add('10', 'ten');
add('11', 'eleven');
add('12', 'twelve');
// pl
add('0.5', 'pół');
add('1.5', 'półtora');
add('1', 'jeden jedna jedno');
add('2', 'dwa dwie');
add('3', 'trzy');
add('4', 'cztery');
add('5', 'pięć');
add('6', 'sześć');
add('7', 'siedem');
add('8', 'osiem');
add('9', 'dziewięć');
add('10', 'dziesięć');
// de
add('0.5', 'halb halbe halben');
add('1.5', 'anderthalb eineinhalb');
add('1', 'ein eine einen eins');
add('2', 'zwei');
add('3', 'drei');
add('4', 'vier');
add('5', 'fünf');
add('6', 'sechs');
add('7', 'sieben');
add('8', 'acht');
add('9', 'neun');
add('10', 'zehn');
add('11', 'elf');
add('12', 'zwölf');
// es
add('0.5', 'medio media');
add('1', 'un una uno');
add('2', 'dos');
add('3', 'tres');
add('4', 'cuatro');
add('5', 'cinco');
add('6', 'seis');
add('7', 'siete');
add('8', 'ocho');
add('9', 'nueve');
add('10', 'diez');
add('11', 'once');
add('12', 'doce');

/** Leading word(s) that only glue the number to the unit: "half a cup", "eine halbe Tasse". */
const FILLER = /^(?:a|an)\s+/i;

/** Replaces a leading number word with digits; other text is returned unchanged. */
export function leadingNumberWordToDigits(text: string): string {
  const m = /^(\p{L}+(?:[’'ʼ]\p{L}+)?)(\s+)/u.exec(text);
  if (!m?.[1]) return text;
  const word = m[1].toLowerCase().replace(/['ʼ]/g, '’');
  const value = WORDS[word];
  if (!value) return text;
  let rest = text.slice(m[0].length);
  // "half a cup" → "0.5 cup"; "eine halbe Tasse" → "0.5 Tasse"
  if (value === '0.5') rest = rest.replace(FILLER, '');
  if (value === '1') {
    const half = /^(\p{L}+)(\s+)/u.exec(rest);
    if (half?.[1] && WORDS[half[1].toLowerCase()] === '0.5') {
      return `0.5 ${rest.slice(half[0].length)}`;
    }
  }
  return `${value} ${rest}`;
}
