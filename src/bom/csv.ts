/** Reading tables from files as spreadsheets and manufacturers' sites write them: whichever
 * separator, character set and quoting they use. */

/** The text in a file. Throws, in words for the user, for what isn't a text file. */
export function decodeText(bytes: Uint8Array): string {
  const [a, b, c] = bytes;
  if (a === 0x50 && b === 0x4b) {
    throw new Error('This is an Excel file. Save it from Excel as CSV UTF-8, and import that.');
  }
  if (a === 0xff && b === 0xfe) return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  if (a === 0xfe && b === 0xff) return new TextDecoder('utf-16be').decode(bytes.subarray(2));
  if (bytes.subarray(0, 4096).includes(0)) {
    throw new Error('This isn’t a text file. Import a CSV file.');
  }
  if (a === 0xef && b === 0xbb && c === 0xbf) return new TextDecoder().decode(bytes.subarray(3));
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    // Older spreadsheets on Windows.
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** The rows of `text`, at most `limit`. A quote opens a field only at its start, and closes it
 * only at its end, so that 1/2" in the middle of a text is just that. */
export function parseSeparated(text: string, separator: string, limit = Infinity): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  // Once a quote is found never to end, none after it does either.
  let quotes = true;
  let i = 0;
  while (i < text.length && rows.length < limit) {
    let value = '';
    let closed = false;
    if (quotes && text[i] === '"') {
      let j = i + 1;
      for (;;) {
        const q = text.indexOf('"', j);
        if (q < 0) break;
        const next = text[q + 1];
        if (next === '"') {
          value += text.slice(j, q + 1);
          j = q + 2;
        } else if (next === undefined || next === separator || next === '\n' || next === '\r') {
          value += text.slice(j, q);
          i = q + 1;
          closed = true;
          break;
        } else {
          value += text.slice(j, q + 1);
          j = q + 1;
        }
      }
      quotes = closed;
    }
    if (!closed) {
      let end = i;
      while (end < text.length && !(text[end] === separator || text[end] === '\n')) end++;
      value = text.slice(i, end);
      i = end;
    }
    row.push(value.trim());
    if (text[i] === '\r') i++;
    if (text[i] === separator) {
      i++;
      if (i < text.length) continue;
      row.push('');
    } else i++;
    if (row.some(Boolean)) rows.push(row);
    row = [];
  }
  return rows;
}

const SEPARATORS = [';', '\t', ',', '|'];

/** The separator that cuts the first rows into the most alike number of columns. */
export function guessSeparator(text: string): string {
  let best = ';';
  let bestScore = 0;
  for (const separator of SEPARATORS) {
    const widths = parseSeparated(text.slice(0, 50_000), separator, 30).map((r) => r.length);
    const counts = new Map<number, number>();
    for (const w of widths) if (w > 1) counts.set(w, (counts.get(w) ?? 0) + 1);
    for (const [width, n] of counts) {
      const score = n / widths.length + Math.min(width, 20) / 100;
      if (score > bestScore) [best, bestScore] = [separator, score];
    }
  }
  return best;
}

export function readTable(text: string): string[][] {
  // What Excel itself writes to say which separator it is.
  const told = /^sep=(.)\r?\n/i.exec(text);
  if (told) return parseSeparated(text.slice(told[0].length), told[1]!);
  return parseSeparated(text, guessSeparator(text));
}
