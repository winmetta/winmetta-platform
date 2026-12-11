// The manual review export (docs/english-myanmar-dictionary.md §8). Pure planning, dedupe and flagging, plus
// `runExport`, which does all S3 and file access through injected objects, so the tests need no AWS.
// Nothing here logs a review: the caller's `log` receives counts, days and object keys only.
/** The only AWS account this script may touch (`winmetta`). */
export const ACCOUNT_ID = '591129296650';
export const RETENTION_DAYS = 90;
/** A day closes this long after midnight UTC: a request just before midnight can land seconds later. */
export const DAY_MARGIN_MS = 15 * 60 * 1000;
/** Consecutive same-verdict reviews by one contributor that raise `same-verdict-run`. */
export const VERDICT_RUN = 20;
/** Senses that get the same suggested text from one contributor before `same-text-many`. */
export const SAME_TEXT_SENSES = 3;
/** Reviews by one contributor in one second before `burst-same-second`. */
export const SAME_SECOND = 3;
/** Reviews by one contributor in any 60 seconds before `many-in-a-minute`. */
export const PER_MINUTE = 20;
/** Suggested texts this short or shorter raise `short-text` (characters). */
export const SHORT_TEXT = 2;

const DAY_MS = 24 * 60 * 60 * 1000;
const RELEASE = /^v\d+\.\d+\.\d+$/;
const KEY =
  /^reviews\/(v\d+\.\d+\.\d+)\/(\d{4})\/(\d{2})\/(\d{2})\/\d{9}-[0-9a-f-]{36}\.json$/;

export type Flag =
  | 'disagreement'
  | 'contradictory-verdicts'
  | 'same-verdict-run'
  | 'same-text-many'
  | 'burst-same-second'
  | 'many-in-a-minute'
  | 'short-text'
  | 'text-same-as-shown';

/** The object the Lambda writes: the review fields plus the server's time. */
export interface StoredReview {
  id: string;
  contributor: string;
  dict: string;
  sense: string;
  headword: string;
  shown: string;
  verdict: string;
  text?: string;
  server_time: string;
}

export interface Row extends StoredReview {
  /** The S3 key it came from. */
  key: string;
  day: string;
  /** True when the same contributor reviewed the same sense and release again later. */
  superseded: boolean;
  /** The ID of the review that replaced it, when superseded. */
  superseded_by: string;
  flags: Flag[];
}

export interface ObjectInfo {
  key: string;
  lastModified: Date;
}

/** Everything the script needs from S3 and STS. The real one is in `scripts/export-reviews.mjs`. */
export interface ExportClient {
  /** The AWS account the credentials belong to. */
  accountId(): Promise<string>;
  /** Every object under a prefix, all pages. */
  list(prefix: string): Promise<ObjectInfo[]>;
  get(key: string): Promise<string>;
  put(key: string, body: string): Promise<void>;
  delete(keys: string[]): Promise<void>;
}

export interface ExportOutput {
  /** Writes a file under the output folder; resolves only when it is complete. */
  write(relativePath: string, content: string): Promise<void>;
}

export const dayOf = (date: Date): string => date.toISOString().slice(0, 10);
export const markerKey = (release: string, day: string): string =>
  `exported/${release}/${day}`;
export const dayPrefix = (release: string, day: string): string =>
  `reviews/${release}/${day.replaceAll('-', '/')}/`;
const dayStart = (day: string): number => Date.parse(`${day}T00:00:00.000Z`);

/** The UTC day a review key belongs to, or null when the key is not one the Lambda writes. */
export function keyDay(key: string, release: string): string | null {
  const match = KEY.exec(key);
  if (!match || match[1] !== release) return null;
  return `${match[2]}-${match[3]}-${match[4]}`;
}

/** True once the day is over, by `DAY_MARGIN_MS`. The current UTC day is never closed. */
export function dayClosed(day: string, now: Date): boolean {
  return now.getTime() >= dayStart(day) + DAY_MS + DAY_MARGIN_MS;
}

export interface Plan {
  /** Days to export, oldest first, with their object keys. */
  days: { day: string; keys: string[] }[];
  alreadyExported: string[];
  stillOpen: string[];
  /** Keys under the release prefix that are not review objects. They are never exported or deleted. */
  unrecognized: string[];
}

export function planExport(input: {
  release: string;
  objects: ObjectInfo[];
  markers: ObjectInfo[];
  now: Date;
}): Plan {
  const marked = new Set(
    input.markers.map((m) => m.key.slice(m.key.lastIndexOf('/') + 1)),
  );
  const byDay = new Map<string, string[]>();
  const unrecognized: string[] = [];
  for (const { key } of input.objects) {
    const day = keyDay(key, input.release);
    if (day === null) {
      unrecognized.push(key);
      continue;
    }
    byDay.set(day, [...(byDay.get(day) ?? []), key]);
  }
  const plan: Plan = {
    days: [],
    alreadyExported: [],
    stillOpen: [],
    unrecognized,
  };
  for (const day of [...byDay.keys()].sort()) {
    const keys = (byDay.get(day) ?? []).sort();
    if (marked.has(day)) plan.alreadyExported.push(day);
    else if (!dayClosed(day, input.now)) plan.stillOpen.push(day);
    else plan.days.push({ day, keys });
  }
  return plan;
}

const STRING_FIELDS = [
  'id',
  'contributor',
  'dict',
  'sense',
  'headword',
  'shown',
  'verdict',
  'server_time',
] as const;

/** Parses one stored object, or returns null when it is not a review this script understands. */
export function parseReview(text: string): StoredReview | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return null;
  const input = value as Record<string, unknown>;
  for (const name of STRING_FIELDS)
    if (typeof input[name] !== 'string') return null;
  if (input.text !== undefined && typeof input.text !== 'string') return null;
  if (Number.isNaN(Date.parse(input.server_time as string))) return null;
  const review = Object.fromEntries(
    [...STRING_FIELDS, 'text']
      .filter((name) => input[name] !== undefined)
      .map((name) => [name, input[name]]),
  );
  return review as unknown as StoredReview;
}

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const normal = (text: string | undefined) =>
  (text ?? '').normalize('NFC').trim();

/** Marks all but the latest review per contributor, sense and release as superseded. Mutates the rows. */
export function markSuperseded(rows: Row[]): void {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const id = JSON.stringify([row.contributor, row.sense, row.dict]);
    groups.set(id, [...(groups.get(id) ?? []), row]);
  }
  for (const group of groups.values()) {
    group.sort(
      (a, b) => cmp(a.server_time, b.server_time) || cmp(a.key, b.key),
    );
    const latest = group[group.length - 1] as Row;
    for (const row of group) {
      row.superseded = row !== latest;
      row.superseded_by = row === latest ? '' : latest.id;
    }
  }
}

const addFlag = (row: Row, flag: Flag) => {
  if (!row.flags.includes(flag)) row.flags.push(flag);
};

/** Consistency prompts for a person to read. Nothing is dropped or changed besides `flags`. */
export function addFlags(rows: Row[]): void {
  const byContributor = new Map<string, Row[]>();
  const bySense = new Map<string, Row[]>();
  for (const row of rows) {
    byContributor.set(row.contributor, [
      ...(byContributor.get(row.contributor) ?? []),
      row,
    ]);
    if (!row.superseded) {
      const id = JSON.stringify([row.dict, row.sense]);
      bySense.set(id, [...(bySense.get(id) ?? []), row]);
    }
    if (row.verdict === 'fix') {
      const text = normal(row.text);
      if (text.length <= SHORT_TEXT) addFlag(row, 'short-text');
      if (text === normal(row.shown)) addFlag(row, 'text-same-as-shown');
    }
  }

  for (const list of byContributor.values()) {
    list.sort((a, b) => cmp(a.server_time, b.server_time) || cmp(a.key, b.key));
    flagContributor(list);
  }

  // Contributors who disagree on one sense are listed together.
  for (const list of bySense.values()) {
    const people = new Set(list.map((row) => row.contributor));
    if (people.size < 2) continue;
    const answers = new Set(
      list.map((row) =>
        row.verdict === 'fix' ? `fix:${normal(row.text)}` : row.verdict,
      ),
    );
    if (answers.size > 1) for (const row of list) addFlag(row, 'disagreement');
  }
}

/** Flags for one contributor's rows, in the order sent. */
function flagContributor(list: Row[]): void {
  flagContradictions(list);
  flagVerdictRuns(list);
  flagSameText(list);
  flagBursts(list);
}

function flagContradictions(list: Row[]): void {
  // One contributor, one sense, different verdicts (superseded rows included).
  const senses = new Map<string, Row[]>();
  for (const row of list) {
    const id = JSON.stringify([row.dict, row.sense]);
    senses.set(id, [...(senses.get(id) ?? []), row]);
  }
  for (const same of senses.values())
    if (new Set(same.map((row) => row.verdict)).size > 1)
      for (const row of same) addFlag(row, 'contradictory-verdicts');
}

function flagVerdictRuns(list: Row[]): void {
  // A long run of the same verdict, in the order sent.
  let start = 0;
  for (let i = 1; i <= list.length; i += 1) {
    if (i < list.length && list[i]?.verdict === list[start]?.verdict) continue;
    if (i - start >= VERDICT_RUN)
      for (const row of list.slice(start, i)) addFlag(row, 'same-verdict-run');
    start = i;
  }
}

function flagSameText(list: Row[]): void {
  // The same suggested text on several senses.
  const texts = new Map<string, Row[]>();
  for (const row of list) {
    const text = normal(row.text);
    if (row.verdict !== 'fix' || text === '') continue;
    texts.set(text, [...(texts.get(text) ?? []), row]);
  }
  for (const same of texts.values())
    if (new Set(same.map((row) => row.sense)).size >= SAME_TEXT_SENSES)
      for (const row of same) addFlag(row, 'same-text-many');
}

function flagBursts(list: Row[]): void {
  // Bursts: the same second, and any sliding minute.
  const times = list.map((row) => Date.parse(row.server_time));
  const seconds = new Map<number, number>();
  for (const time of times) {
    const second = Math.floor(time / 1000);
    seconds.set(second, (seconds.get(second) ?? 0) + 1);
  }
  let low = 0;
  list.forEach((row, high) => {
    const time = times[high] as number;
    while (time - (times[low] as number) >= 60_000) low += 1;
    if (high - low + 1 >= PER_MINUTE)
      for (const member of list.slice(low, high + 1))
        addFlag(member, 'many-in-a-minute');
    if ((seconds.get(Math.floor(time / 1000)) ?? 0) >= SAME_SECOND)
      addFlag(row, 'burst-same-second');
  });
}

/** Rows in a stable order: server time, then key. */
export function sortRows(rows: Row[]): Row[] {
  return [...rows].sort(
    (a, b) => cmp(a.server_time, b.server_time) || cmp(a.key, b.key),
  );
}

export function toJsonl(rows: Row[]): string {
  return (
    rows.map((row) => JSON.stringify(row)).join('\n') +
    (rows.length ? '\n' : '')
  );
}

export const CSV_COLUMNS = [
  'server_time',
  'dict',
  'sense',
  'headword',
  'shown',
  'verdict',
  'text',
  'superseded',
  'superseded_by',
  'flags',
  'id',
  'contributor',
  'key',
] as const;

/** One CSV cell: quoted when needed, and a leading `= + - @` is defused so a spreadsheet never runs it. */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function toCsv(rows: Row[]): string {
  const lines = [CSV_COLUMNS.join(',')];
  for (const row of rows) {
    const cells = CSV_COLUMNS.map((name) => {
      if (name === 'flags') return row.flags.join(';');
      if (name === 'superseded') return row.superseded ? 'true' : 'false';
      return String(row[name as keyof Row] ?? '');
    });
    lines.push(cells.map(csvCell).join(','));
  }
  return lines.join('\n') + '\n';
}

export interface Options {
  client: ExportClient;
  output: ExportOutput;
  bucket: string;
  release: string;
  now?: () => Date;
  /** Writes the local files and the markers. Without it the run only prints its plan. */
  apply?: boolean;
  /** Deletes the exported objects that are old enough. Without it the run only prints them. */
  deleteExpired?: boolean;
  log?: (line: string) => void;
  /** Downloads in flight at once. */
  concurrency?: number;
}

export interface Summary {
  exportedDays: string[];
  alreadyExported: string[];
  stillOpen: string[];
  failedDays: string[];
  files: string[];
  rows: number;
  deletedDays: string[];
  /** Days with a marker old enough whose objects are (or would be) deleted. */
  expiredDays: string[];
  refusedDays: string[];
}

async function inBatches<T, R>(
  items: T[],
  size: number,
  work: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size)
    out.push(...(await Promise.all(items.slice(i, i + size).map(work))));
  return out;
}

export async function runExport(options: Options): Promise<Summary> {
  const { client, release } = options;
  const log = options.log ?? (() => {});
  const now = (options.now ?? (() => new Date()))();
  if (!RELEASE.test(release))
    throw new Error(`release must look like v0.1.0, got "${release}"`);
  if (!options.bucket) throw new Error('no bucket configured');
  const account = await client.accountId();
  if (account !== ACCOUNT_ID)
    throw new Error(
      `AWS account ${account} is not the Win Metta account ${ACCOUNT_ID}: stopping`,
    );
  const summary: Summary = {
    exportedDays: [],
    alreadyExported: [],
    stillOpen: [],
    failedDays: [],
    files: [],
    rows: 0,
    deletedDays: [],
    expiredDays: [],
    refusedDays: [],
  };
  log(
    `${options.apply ? 'EXPORT' : 'DRY RUN (add --apply to export)'} release ${release}, now ${now.toISOString()}`,
  );

  const markers = await client.list(`exported/${release}/`);
  const objects = await client.list(`reviews/${release}/`);
  const plan = planExport({ release, objects, markers, now });
  summary.alreadyExported = plan.alreadyExported;
  summary.stillOpen = plan.stillOpen;
  for (const key of plan.unrecognized) log(`ignoring unrecognized key ${key}`);
  for (const day of plan.stillOpen) log(`skip ${day}: the day is not over yet`);
  for (const day of plan.alreadyExported) log(`skip ${day}: already exported`);

  if (plan.days.length === 0) log('no completed days to export');
  else if (!options.apply)
    for (const { day, keys } of plan.days)
      log(`would export ${day}: ${keys.length} object(s)`);
  else await exportDays(options, plan, summary, log);

  await retention(options, markers, now, summary, log);
  return summary;
}

async function exportDays(
  options: Options,
  plan: Plan,
  summary: Summary,
  log: (line: string) => void,
): Promise<void> {
  const { client, output, release } = options;
  const rows: Row[] = [];
  const good: { day: string; count: number }[] = [];
  for (const { day, keys } of plan.days) {
    const texts = await inBatches(keys, options.concurrency ?? 8, (key) =>
      client.get(key),
    );
    const dayRows: Row[] = [];
    let bad = 0;
    texts.forEach((text, index) => {
      const key = keys[index] as string;
      const review = parseReview(text);
      if (review === null || review.dict !== release) {
        bad += 1;
        log(`problem in ${key}: not a review for ${release}`);
        return;
      }
      dayRows.push({
        ...review,
        key,
        day,
        superseded: false,
        superseded_by: '',
        flags: [],
      });
    });
    if (bad > 0) {
      // Never mark (and later delete) a day with an object that was not understood.
      summary.failedDays.push(day);
      log(`not exporting ${day}: ${bad} unreadable object(s)`);
      continue;
    }
    rows.push(...dayRows);
    good.push({ day, count: dayRows.length });
    log(`downloaded ${day}: ${dayRows.length} review(s)`);
  }
  if (good.length === 0) return;

  markSuperseded(rows);
  addFlags(rows);
  const sorted = sortRows(rows);
  const first = good[0]?.day;
  const last = good[good.length - 1]?.day;
  const stem = `${release}/${first}_${last}`;
  await output.write(`${stem}.jsonl`, toJsonl(sorted));
  await output.write(`${stem}.csv`, toCsv(sorted));
  summary.files = [`${stem}.jsonl`, `${stem}.csv`];
  summary.rows = sorted.length;
  log(`wrote ${stem}.jsonl and ${stem}.csv (${sorted.length} row(s))`);

  // Markers only now: a failed write above leaves every day to be exported again.
  for (const { day, count } of good) {
    await client.put(
      markerKey(release, day),
      JSON.stringify({ release, day, objects: count, file: stem }),
    );
    summary.exportedDays.push(day);
    log(`marked ${day} as exported`);
  }
}

/** Raw review objects go 90 days after their day's marker. Without `deleteExpired` it only prints. */
async function retention(
  options: Options,
  markers: ObjectInfo[],
  now: Date,
  summary: Summary,
  log: (line: string) => void,
): Promise<void> {
  const { client, release } = options;
  const cutoff = now.getTime() - RETENTION_DAYS * DAY_MS;
  for (const marker of [...markers].sort((a, b) => cmp(a.key, b.key))) {
    const day = marker.key.slice(marker.key.lastIndexOf('/') + 1);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
      marker.key !== markerKey(release, day)
    )
      continue;
    if (marker.lastModified.getTime() > cutoff) continue;
    // A marker older than its own day's end cannot be a real export of a finished day.
    if (marker.lastModified.getTime() < dayStart(day) + DAY_MS) {
      summary.refusedDays.push(day);
      log(`refusing ${day}: its marker is older than the day itself`);
      continue;
    }
    const keys = (await client.list(dayPrefix(release, day)))
      .map((o) => o.key)
      .filter((key) => keyDay(key, release) === day)
      .sort();
    summary.expiredDays.push(day);
    log(
      `${options.deleteExpired ? 'deleting' : 'would delete (add --delete)'} ${day}: ${keys.length} object(s) and its marker (exported ${marker.lastModified.toISOString()})`,
    );
    for (const key of keys) log(`  ${key}`);
    if (!options.deleteExpired) continue;
    // The marker goes last: if this fails half way, the day is still known as exported.
    for (let i = 0; i < keys.length; i += 1000)
      await client.delete(keys.slice(i, i + 1000));
    await client.delete([marker.key]);
    summary.deletedDays.push(day);
  }
}
