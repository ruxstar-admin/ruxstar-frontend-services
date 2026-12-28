/** Rows of a CSV or a table pasted from a spreadsheet (tabs). Quoted cells may hold commas, quotes and new lines. */
export function parseTable(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const firstLine = source.slice(0, source.search(/\r|\n|$/));
  const separator = firstLine.includes("\t") ? "\t" : firstLine.includes(";") && !firstLine.includes(",") ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endCell = () => {
    row.push(cell.trim());
    cell = "";
  };
  const endRow = () => {
    endCell();
    if (row.some(Boolean)) rows.push(row);
    row = [];
  };
  for (let i = 0; i < source.length; i++) {
    const c = source[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (source[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (c === '"' && cell.trim() === "") {
      cell = "";
      quoted = true;
    } else if (c === separator) endCell();
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && source[i + 1] === "\n") i++;
      endRow();
    } else cell += c;
  }
  endRow();
  return rows;
}

export interface Column<K extends string> {
  key: K;
  /** The heading in the template. */
  label: string;
  /** Other headings taken for it. */
  also?: string[];
  required?: boolean;
  max?: number;
  example: string;
}

export interface Table<K extends string> {
  rows: Partial<Record<K, string>>[];
  /** What's wrong with the whole table; no rows are returned then. */
  problem: string | null;
}

const plain = (heading: string) => heading.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Reads a table whose first row names its columns, in any order. */
export function readTable<K extends string>(text: string, columns: readonly Column<K>[], maxRows: number): Table<K> {
  const [head, ...body] = parseTable(text);
  const fail = (problem: string): Table<K> => ({ rows: [], problem });
  if (!head) return fail("The list is empty.");
  const keys = head.map((h) => columns.find((c) => [c.key, c.label, ...(c.also ?? [])].some((name) => plain(name) === plain(h)))?.key ?? null);
  const missing = columns.filter((c) => c.required && !keys.includes(c.key)).map((c) => c.label);
  if (missing.length) return fail(`The first row has to name the columns. Missing: ${missing.join(", ")}.`);
  const unknown = head.filter((h, i) => h && !keys[i]);
  if (unknown.length) return fail(`These columns aren't known: ${unknown.join(", ")}. Use the names in the template.`);
  if (new Set(keys.filter(Boolean)).size !== keys.filter(Boolean).length) return fail("Two columns have the same name.");
  if (body.length === 0) return fail("There are no rows under the headings.");
  if (body.length > maxRows) return fail(`That's ${body.length} rows. Send up to ${maxRows} at a time.`);
  const rows = body.map((cells) => {
    const row: Partial<Record<K, string>> = {};
    keys.forEach((key, i) => {
      if (key && cells[i]) row[key] = cells[i];
    });
    return row;
  });
  for (const [i, row] of rows.entries()) {
    const long = columns.find((c) => c.max && (row[c.key]?.length ?? 0) > c.max);
    if (long) return fail(`Row ${i + 1}: ${long.label} is over ${long.max} characters.`);
  }
  return { rows, problem: null };
}

const quote = (cell: string) => (/[",\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell);

/** Headings and one example row, to fill in with a spreadsheet. */
export const templateOf = (columns: readonly Column<string>[]) =>
  `${columns.map((c) => quote(c.label)).join(",")}\r\n${columns.map((c) => quote(c.example)).join(",")}\r\n`;

/** Spreadsheets in India turn 2026-12-31 into 31-12-2026 or 31/12/2026; both come back as 2026-12-31. Anything else stays as typed. */
export function isoDate(text: string): string {
  const m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(text.trim());
  return m ? `${m[3]}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}` : text.trim();
}
