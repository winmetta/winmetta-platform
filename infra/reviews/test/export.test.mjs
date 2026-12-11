import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCOUNT_ID,
  addFlags,
  csvCell,
  dayClosed,
  keyDay,
  markSuperseded,
  parseReview,
  planExport,
  runExport,
  toCsv,
  toJsonl,
} from '../src/export.ts';
import { objectKey } from '../src/handler.ts';

const REL = 'v0.1.0';
const NOW = new Date('2026-12-12T12:00:00.000Z');
let counter = 0;
const uuid = () =>
  `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`;
const OLD_ID = '00000000-0000-4000-8000-0000000000aa';
const NEW_ID = '00000000-0000-4000-8000-0000000000bb';
const A = '3d1f0576-d62a-4d08-b55b-9ac3e2fe1939';
const B = '4d1f0576-d62a-4d08-b55b-9ac3e2fe1939';

function review(over = {}) {
  return {
    id: uuid(),
    contributor: A,
    dict: REL,
    sense: '626164-0',
    headword: 'bad',
    shown: 'ဆိုးသော',
    verdict: 'good',
    server_time: '2026-12-10T08:00:00.000Z',
    ...over,
  };
}

/** The key the Lambda would write, so the tests follow the real layout. */
const keyOf = (r) => objectKey(r, new Date(r.server_time));

/** An in-memory bucket. Calls are recorded so tests can assert on writes and deletes. */
function fake(account = ACCOUNT_ID) {
  const store = new Map();
  const calls = [];
  const client = {
    async accountId() {
      return account;
    },
    async list(prefix) {
      return [...store]
        .filter(([key]) => key.startsWith(prefix))
        .map(([key, v]) => ({ key, lastModified: v.at }));
    },
    async get(key) {
      calls.push(['get', key]);
      return store.get(key).body;
    },
    async put(key, body) {
      calls.push(['put', key]);
      store.set(key, { body, at: NOW });
    },
    async delete(keys) {
      calls.push(['delete', ...keys]);
      for (const key of keys) store.delete(key);
    },
  };
  const add = (r) =>
    store.set(keyOf(r), {
      body: JSON.stringify(r),
      at: new Date(r.server_time),
    });
  const mark = (day, at) =>
    store.set(`exported/${REL}/${day}`, { body: '{}', at: new Date(at) });
  return { client, store, calls, add, mark };
}

function run(f, options = {}) {
  const files = new Map();
  const lines = [];
  const promise = runExport({
    client: f.client,
    output: {
      async write(path, content) {
        f.calls.push(['write', path]);
        files.set(path, content);
      },
    },
    bucket: 'bucket',
    release: REL,
    now: () => NOW,
    log: (l) => lines.push(l),
    ...options,
  });
  return { promise, files, lines };
}

test('keyDay reads the Lambda layout and nothing else', () => {
  const r = review();
  assert.equal(keyDay(keyOf(r), REL), '2026-12-10');
  assert.equal(keyDay(keyOf(r), 'v0.2.0'), null);
  assert.equal(keyDay(`reviews/${REL}/2026/12/10/notes.txt`, REL), null);
});

test('a day closes 15 minutes after midnight UTC; the current day never does', () => {
  assert.equal(
    dayClosed('2026-12-11', new Date('2026-12-12T00:14:59.999Z')),
    false,
  );
  assert.equal(
    dayClosed('2026-12-11', new Date('2026-12-12T00:15:00.000Z')),
    true,
  );
  assert.equal(dayClosed('2026-12-12', NOW), false);
  assert.equal(
    dayClosed('2026-12-12', new Date('2026-12-12T23:59:59Z')),
    false,
  );
});

test('planExport skips marked and open days', () => {
  const f = fake();
  f.add(review({ server_time: '2026-12-09T08:00:00.000Z' }));
  f.add(review({ server_time: '2026-12-10T08:00:00.000Z' }));
  f.add(review({ server_time: '2026-12-12T08:00:00.000Z' }));
  f.mark('2026-12-09', NOW);
  const objects = [...f.store]
    .filter(([k]) => k.startsWith('reviews/'))
    .map(([key, v]) => ({ key, lastModified: v.at }));
  const markers = [...f.store]
    .filter(([k]) => k.startsWith('exported/'))
    .map(([key, v]) => ({ key, lastModified: v.at }));
  const plan = planExport({ release: REL, objects, markers, now: NOW });
  assert.deepEqual(
    plan.days.map((d) => d.day),
    ['2026-12-10'],
  );
  assert.deepEqual(plan.alreadyExported, ['2026-12-09']);
  assert.deepEqual(plan.stillOpen, ['2026-12-12']);
});

test('parseReview rejects anything that is not a review', () => {
  assert.equal(parseReview('nope'), null);
  assert.equal(parseReview('[]'), null);
  assert.equal(
    parseReview(JSON.stringify({ ...review(), server_time: 'x' })),
    null,
  );
  assert.equal(parseReview(JSON.stringify({ ...review(), verdict: 3 })), null);
  const parsed = parseReview(JSON.stringify({ ...review(), extra: 1 }));
  assert.equal(parsed.extra, undefined);
  assert.equal(parsed.verdict, 'good');
});

function rows(list) {
  return list.map((r, i) => ({
    ...r,
    key: `k${String(i).padStart(3, '0')}`,
    day: r.server_time.slice(0, 10),
    superseded: false,
    superseded_by: '',
    flags: [],
  }));
}

test('the latest review per contributor, sense and release is current', () => {
  const list = rows([
    review({ id: 'one', server_time: '2026-12-10T08:00:00.000Z' }),
    review({
      id: 'two',
      verdict: 'fix',
      text: 'မကောင်းသော',
      server_time: '2026-12-10T09:00:00.000Z',
    }),
    review({
      id: 'other',
      contributor: B,
      server_time: '2026-12-10T07:00:00.000Z',
    }),
    review({
      id: 'sense2',
      sense: '626164-1',
      server_time: '2026-12-10T07:00:00.000Z',
    }),
  ]);
  markSuperseded(list);
  const by = Object.fromEntries(list.map((r) => [r.id, r]));
  assert.equal(by.one.superseded, true);
  assert.equal(by.one.superseded_by, 'two');
  assert.equal(by.two.superseded, false);
  assert.equal(by.other.superseded, false);
  assert.equal(by.sense2.superseded, false);
});

test('a retry with a second object is deduped by server time', () => {
  const list = rows([
    review({ id: 'same', server_time: '2026-12-10T08:00:00.100Z' }),
    review({ id: 'same', server_time: '2026-12-10T08:00:02.100Z' }),
  ]);
  markSuperseded(list);
  assert.deepEqual(
    list.map((r) => r.superseded),
    [true, false],
  );
});

test('one contributor with contradictory verdicts is flagged on every row', () => {
  const list = rows([
    review({
      id: 'a',
      verdict: 'good',
      server_time: '2026-12-10T08:00:00.000Z',
    }),
    review({
      id: 'b',
      verdict: 'fix',
      text: 'မကောင်းသော',
      server_time: '2026-12-10T09:00:00.000Z',
    }),
  ]);
  markSuperseded(list);
  addFlags(list);
  assert.ok(list.every((r) => r.flags.includes('contradictory-verdicts')));
});

test('contributors who disagree on one sense are flagged; agreement is not', () => {
  const disagree = rows([
    review({ id: 'a' }),
    review({ id: 'b', contributor: B, verdict: 'fix', text: 'မကောင်းသော' }),
  ]);
  markSuperseded(disagree);
  addFlags(disagree);
  assert.ok(disagree.every((r) => r.flags.includes('disagreement')));
  const agree = rows([
    review({ id: 'a' }),
    review({ id: 'b', contributor: B }),
  ]);
  markSuperseded(agree);
  addFlags(agree);
  assert.ok(agree.every((r) => !r.flags.includes('disagreement')));
});

test('a long run of one verdict, the same text on many senses, bursts and short text', () => {
  const long = rows(
    Array.from({ length: 20 }, (_, i) =>
      review({
        id: `r${i}`,
        sense: `626164-${i}`,
        server_time: new Date(
          Date.parse('2026-12-10T08:00:00.000Z') + i * 4000,
        ).toISOString(),
      }),
    ),
  );
  markSuperseded(long);
  addFlags(long);
  assert.ok(long.every((r) => r.flags.includes('same-verdict-run')));
  assert.ok(long.every((r) => !r.flags.includes('burst-same-second')));
  assert.ok(
    long.slice(0, 19).every((r) => !r.flags.includes('many-in-a-minute')),
  );

  const text = rows(
    [0, 1, 2].map((i) =>
      review({
        id: `t${i}`,
        sense: `626164-${i}`,
        verdict: 'fix',
        text: 'မကောင်း',
        server_time: `2026-12-10T08:0${i}:00.000Z`,
      }),
    ),
  );
  markSuperseded(text);
  addFlags(text);
  assert.ok(text.every((r) => r.flags.includes('same-text-many')));

  const burst = rows(
    [0, 1, 2].map((i) =>
      review({
        id: `b${i}`,
        sense: `626164-${i}`,
        server_time: `2026-12-10T08:00:00.${i}00Z`,
      }),
    ),
  );
  markSuperseded(burst);
  addFlags(burst);
  assert.ok(burst.every((r) => r.flags.includes('burst-same-second')));

  const minute = rows(
    Array.from({ length: 20 }, (_, i) =>
      review({
        id: `m${i}`,
        sense: `626164-${i}`,
        verdict: i % 2 ? 'good' : 'fix_unsure',
        server_time: `2026-12-10T08:00:${String(i).padStart(2, '0')}.000Z`,
      }),
    ),
  );
  markSuperseded(minute);
  addFlags(minute);
  assert.ok(minute.every((r) => r.flags.includes('many-in-a-minute')));

  const short = rows([review({ verdict: 'fix', text: 'က' })]);
  markSuperseded(short);
  addFlags(short);
  assert.deepEqual(short[0].flags, ['short-text']);
});

test('csv cells are quoted and spreadsheet formulas are defused', () => {
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "x"'), '"say ""x"""');
  assert.equal(csvCell('=1+1'), "'=1+1");
  const list = rows([review()]);
  assert.match(toCsv(list), /^server_time,dict,/);
  assert.equal(toJsonl(list).trim().split('\n').length, 1);
  assert.equal(toJsonl([]), '');
});

test('dry run downloads, writes and marks nothing', async () => {
  const f = fake();
  f.add(review({ server_time: '2026-12-10T08:00:00.000Z' }));
  const { promise, lines } = run(f);
  const summary = await promise;
  assert.deepEqual(f.calls, []);
  assert.deepEqual(summary.exportedDays, []);
  assert.ok(lines.some((l) => l.includes('would export 2026-12-10')));
});

test('apply exports completed days, never the current day, writes files before markers', async () => {
  const f = fake();
  f.add(review({ id: OLD_ID, server_time: '2026-12-10T08:00:00.000Z' }));
  f.add(
    review({
      id: NEW_ID,
      verdict: 'fix',
      text: 'မကောင်းသော',
      server_time: '2026-12-11T08:00:00.000Z',
    }),
  );
  f.add(
    review({
      id: uuid(),
      sense: '626164-1',
      server_time: '2026-12-12T08:00:00.000Z',
    }),
  );
  const { promise, files } = run(f, { apply: true });
  const summary = await promise;
  assert.deepEqual(summary.exportedDays, ['2026-12-10', '2026-12-11']);
  assert.deepEqual(summary.stillOpen, ['2026-12-12']);
  const names = f.calls.filter((c) => c[0] !== 'get').map((c) => c.join(' '));
  assert.deepEqual(names, [
    `write ${REL}/2026-12-10_2026-12-11.jsonl`,
    `write ${REL}/2026-12-10_2026-12-11.csv`,
    `put exported/${REL}/2026-12-10`,
    `put exported/${REL}/2026-12-11`,
  ]);
  const out = [...files.values()][0]
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l));
  assert.deepEqual(
    out.map((r) => [r.id, r.superseded]),
    [
      [OLD_ID, true],
      [NEW_ID, false],
    ],
  );
  assert.ok(!out.some((r) => r.sense === '626164-1'));
  // A second run has nothing left to do.
  const again = await run(f, { apply: true }).promise;
  assert.deepEqual(again.exportedDays, []);
  assert.deepEqual(again.alreadyExported, ['2026-12-10', '2026-12-11']);
});

test('no marker is written when the local write fails', async () => {
  const f = fake();
  f.add(review({ server_time: '2026-12-10T08:00:00.000Z' }));
  await assert.rejects(
    runExport({
      client: f.client,
      output: {
        write: async () => {
          throw new Error('disk full');
        },
      },
      bucket: 'b',
      release: REL,
      now: () => NOW,
      apply: true,
    }),
    /disk full/,
  );
  assert.ok(!f.calls.some((c) => c[0] === 'put'));
});

test('a day with an unreadable object is not marked', async () => {
  const f = fake();
  const good = review({ server_time: '2026-12-10T08:00:00.000Z' });
  f.add(good);
  f.store.set(keyOf(review({ server_time: '2026-12-10T09:00:00.000Z' })), {
    body: 'not json',
    at: NOW,
  });
  f.add(review({ server_time: '2026-12-11T08:00:00.000Z' }));
  const summary = await run(f, { apply: true }).promise;
  assert.deepEqual(summary.failedDays, ['2026-12-10']);
  assert.deepEqual(summary.exportedDays, ['2026-12-11']);
  assert.ok(!f.store.has(`exported/${REL}/2026-12-10`));
});

test('another AWS account stops everything before any S3 call', async () => {
  const f = fake('111111111111');
  f.add(review({ server_time: '2026-12-10T08:00:00.000Z' }));
  await assert.rejects(
    run(f, { apply: true, deleteExpired: true }).promise,
    /not the Win Metta account/,
  );
  assert.deepEqual(f.calls, []);
});

test('configuration is checked: release and bucket', async () => {
  const f = fake();
  await assert.rejects(
    run(f, { release: 'latest' }).promise,
    /release must look like/,
  );
  await assert.rejects(run(f, { bucket: '' }).promise, /no bucket/);
});

const OLD_EXPORT = '2026-09-01T00:00:00.000Z'; // 102 days before NOW
function seedOld(f) {
  const r = review({ server_time: '2026-08-30T08:00:00.000Z' });
  f.add(r);
  f.mark('2026-08-30', OLD_EXPORT);
  return r;
}

test('retention prints but never deletes without the flag', async () => {
  const f = fake();
  const r = seedOld(f);
  const { promise, lines } = run(f);
  const summary = await promise;
  assert.deepEqual(summary.expiredDays, ['2026-08-30']);
  assert.deepEqual(summary.deletedDays, []);
  assert.ok(lines.some((l) => l.includes(keyOf(r))));
  assert.ok(!f.calls.some((c) => c[0] === 'delete'));
  assert.ok(f.store.has(keyOf(r)));
});

test('retention deletes the day and its marker with the flag, markers last', async () => {
  const f = fake();
  const r = seedOld(f);
  const summary = await run(f, { deleteExpired: true }).promise;
  assert.deepEqual(summary.deletedDays, ['2026-08-30']);
  assert.deepEqual(
    f.calls.filter((c) => c[0] === 'delete'),
    [
      ['delete', keyOf(r)],
      ['delete', `exported/${REL}/2026-08-30`],
    ],
  );
  assert.equal(f.store.size, 0);
});

test('a marker younger than 90 days keeps its objects, and a day without a marker is never deleted', async () => {
  const f = fake();
  const young = review({ server_time: '2026-10-01T08:00:00.000Z' });
  f.add(young);
  f.mark('2026-10-01', '2026-10-02T00:00:00.000Z'); // 71 days old
  const unmarked = review({ server_time: '2026-08-01T08:00:00.000Z' }); // old, never exported
  f.add(unmarked);
  const summary = await run(f, { deleteExpired: true }).promise;
  assert.deepEqual(summary.expiredDays, []);
  assert.ok(f.store.has(keyOf(young)));
  assert.ok(f.store.has(keyOf(unmarked)));
  assert.ok(!f.calls.some((c) => c[0] === 'delete'));
});

test('exactly 90 days old is old enough; a marker older than its day is refused', async () => {
  const f = fake();
  const edge = review({ server_time: '2026-09-10T08:00:00.000Z' });
  f.add(edge);
  f.mark('2026-09-10', '2026-09-13T12:00:00.000Z'); // exactly 90 days before NOW
  const odd = review({ server_time: '2026-08-20T08:00:00.000Z' });
  f.add(odd);
  f.mark('2026-08-20', '2026-08-19T00:00:00.000Z'); // before its own day ended
  const summary = await run(f, { deleteExpired: true }).promise;
  assert.deepEqual(summary.deletedDays, ['2026-09-10']);
  assert.deepEqual(summary.refusedDays, ['2026-08-20']);
  assert.ok(f.store.has(keyOf(odd)));
});

test('unrecognized keys are ignored and never deleted', async () => {
  const f = fake();
  seedOld(f);
  const stray = `reviews/${REL}/2026/08/30/notes.txt`;
  f.store.set(stray, { body: 'x', at: new Date(OLD_EXPORT) });
  await run(f, { deleteExpired: true }).promise;
  assert.ok(f.store.has(stray));
});
