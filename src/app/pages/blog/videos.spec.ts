import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import matter from 'gray-matter';
import { HOME_VIDEO } from '../home/home-video';
import { PRIVACY } from '../privacy/privacy.content';
import { VIDEOS, isLive, pendingVideoRefs, videoFor, type SiteVideo } from './videos';
import { videoLd } from './video-ld';

// TYL-OVERVIEW-ARTICLE: the register of the videos of the articles, the VideoObject made from a record, and the push guard that keeps an
// article off the site while the video it names has no facts of an upload.

const ROOT = new URL('../../../..', import.meta.url).pathname;

/** A live record whose every value differs from the comparison video's: a value read from HOME_VIDEO instead of the record is seen. */
const OTHER: SiteVideo = {
  id: 'abcDEF12_-3',
  name: 'Another video',
  uploadDate: '2026-12-05T00:51:00+01:00',
  duration: '12:05',
  lead: 'The lead of the other one.',
  note: 'The note of the other one.',
  watchUrl: 'https://www.youtube.com/watch?v=abcDEF12_-3',
  embedUrl: 'https://www.youtube-nocookie.com/embed/abcDEF12_-3',
  poster: { w720: '/video/other-720.webp', w1280: '/video/other-1280.webp' },
};

test('a record is live only with all five facts of the upload, each in its own shape', () => {
  assert.equal(isLive(OTHER), true);
  const bad: ReadonlyArray<Partial<SiteVideo>> = [
    { id: 'abcDEF12_-' }, { id: 'abcDEF12_-34' }, { id: 'abcDEF12 -3' }, { id: '' },
    { uploadDate: '2026-12-05' }, { uploadDate: '2026-12-05T10:00:00' }, { uploadDate: '2026-13-40T10:00:00+01:00' }, { uploadDate: '' },
    { duration: '6:6' }, { duration: '6:60' }, { duration: 'PT6M26S' }, { duration: '' },
    { name: '' }, { name: ' ' }, { lead: '' }, { lead: ' ' },
  ];
  assert.deepEqual(bad.filter((b) => isLive({ ...OTHER, ...b })), []);
  for (const ok of [{ uploadDate: '2026-12-05T10:00:00Z' }, { duration: '6:26' }]) assert.equal(isLive({ ...OTHER, ...ok }), true, JSON.stringify(ok));
});

/** The facts of the overview upload (youtube.com/watch?v=lSZV6MR1mSM, published 2026-12-05 00:51 +01:00), written here as the upload has them: the name is the content of its title.txt. */
const OVERVIEW: SiteVideo = {
  id: 'lSZV6MR1mSM',
  name: 'AI booking widget for a small business website: what Typelessity does, step by step (2026)',
  uploadDate: '2026-12-05T00:51:00+01:00',
  duration: '7:57',
  lead: "A walkthrough of one booking with Typelessity, an AI booking chat for your website: voice, choices, review, delivery. The business is a made-up car workshop and the customer's voice is synthetic.",
  note: 'Promotional video by Typelessity (made by Webappski).',
  watchUrl: 'https://www.youtube.com/watch?v=lSZV6MR1mSM',
  embedUrl: 'https://www.youtube-nocookie.com/embed/lSZV6MR1mSM',
  poster: { w720: '/video/overview-poster-720.webp', w1280: '/video/overview-poster-1280.webp' },
};

test('both videos are live, each with its own facts (the second commit of the card turned the overview over)', () => {
  assert.equal(isLive(VIDEOS[HOME_VIDEO.id]), true);
  assert.equal(isLive(VIDEOS['typelessity-overview']), true);
  assert.deepEqual(VIDEOS['typelessity-overview'], OVERVIEW);
  assert.equal(videoFor({ video: HOME_VIDEO.id }), VIDEOS[HOME_VIDEO.id]);
  assert.equal(videoFor({ video: 'typelessity-overview' }), VIDEOS['typelessity-overview']);
  // nothing of the comparison video is read into the overview: every fact differs
  for (const fact of ['id', 'name', 'uploadDate', 'duration', 'lead', 'watchUrl', 'embedUrl'] as const) {
    assert.notEqual(VIDEOS['typelessity-overview'][fact], VIDEOS[HOME_VIDEO.id][fact], fact);
  }
  for (const post of [{ video: 'no-such-video' }, { video: 'toString' }, {}, undefined]) {
    assert.equal(videoFor(post), undefined, JSON.stringify(post));
  }
});

test('every record asks the player of youtube-nocookie and keeps its still on this site, in two files that exist', () => {
  for (const [key, v] of Object.entries(VIDEOS)) {
    assert.equal(new URL(v.embedUrl).origin, 'https://www.youtube-nocookie.com', key);
    for (const still of [v.poster.w720, v.poster.w1280]) {
      assert.match(still, /^\/video\/[\w-]+\.webp$/, key);
      assert.ok(existsSync(join(ROOT, 'public', still)), `${key}: ${still} is not a file of this site`);
    }
  }
});

test('the notice names the pages that show a player: every English article that names a live video, by its link (the home page is named in words)', () => {
  const dir = join(ROOT, 'src', 'assets', 'content', 'blog');
  const videoOf = (file: string): string | undefined => {
    const key = matter(readFileSync(file, 'utf8')).data['video'];
    return key ? String(key) : undefined;
  };
  const shown = readdirSync(dir)
    .filter((name) => name.endsWith('.mdx') && videoFor({ video: videoOf(join(dir, name)) }))
    .map((name) => `/blog/${name.replace(/\.mdx$/, '')}`);
  // the Polish articles are drawn by the same component: one with a video would need a line in the notice, which has none for them
  assert.deepEqual(readdirSync(join(dir, 'pl')).filter((name) => name.endsWith('.mdx') && videoOf(join(dir, 'pl', name))), []);
  const paragraph = PRIVACY.body.split('\n').find((line) => line.startsWith('**The video on this site.**')) ?? '';
  assert.ok(paragraph.startsWith('**The video on this site.** The home page and '), 'the paragraph names the home page first');
  const named = [...paragraph.slice(0, paragraph.indexOf('Until you press play')).matchAll(/\]\((\/blog\/[^)]+)\)/g)].map((m) => m[1]);
  assert.deepEqual(named.sort(), shown.sort());
  assert.equal(shown.length, 2);
});

test('the VideoObject says what its record says: @id of the page, no contentUrl, no hasPart', () => {
  assert.deepEqual(videoLd(OTHER, 'https://typelessity.com/blog/some-article'), {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    '@id': 'https://typelessity.com/blog/some-article/#video',
    name: 'Another video',
    description: 'The note of the other one. The lead of the other one.',
    thumbnailUrl: ['https://typelessity.com/video/other-1280.webp'],
    uploadDate: '2026-12-05T00:51:00+01:00',
    duration: 'PT12M5S',
    embedUrl: 'https://www.youtube-nocookie.com/embed/abcDEF12_-3',
  });
  // the @id follows the page, with one slash before the fragment: the page of webappski.com builds it the same way
  assert.equal(videoLd(OTHER, 'https://typelessity.com/blog/another/')['@id'], 'https://typelessity.com/blog/another/#video');
});

test('the references that block a push are exactly the ones with no live record', () => {
  const refs = [
    { file: 'a.mdx', video: HOME_VIDEO.id },
    { file: 'b.mdx', video: 'typelessity-overview' },
    { file: 'c.mdx', video: 'no-such-video' },
  ];
  assert.deepEqual(pendingVideoRefs(refs), [refs[2]]);
  // a stub of the overview (the five facts empty, as K1 left it) is not live: the push is stopped for it
  assert.equal(isLive({ ...VIDEOS['typelessity-overview'], id: '', name: '', uploadDate: '', duration: '', lead: '' }), false);
});

/** The guard as the hook runs it, over a folder of articles written for one case. */
function guard(files: Record<string, string>): { status: number | null; out: string } {
  const dir = mkdtempSync(join(tmpdir(), 'tyl-video-guard-'));
  try {
    for (const [name, video] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, name)), { recursive: true });
      writeFileSync(join(dir, name), `---\ntitle: "x"\n${video ? `video: "${video}"\n` : ''}---\ntext\n`);
    }
    const r = spawnSync(process.execPath, ['--import', 'tsx', join(ROOT, 'tools', 'check-video-pending.ts'), dir], { cwd: ROOT, encoding: 'utf8' });
    return { status: r.status, out: r.stdout };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('the push guard: blocks an unknown key, in the Polish folder too, and names nothing that is live', () => {
  assert.deepEqual(guard({ 'a.mdx': 'no-such-video', 'live.mdx': HOME_VIDEO.id }), {
    status: 1,
    out: '[pre-push] BLOCKED — video pending: no-such-video in a.mdx\n',
  });
  assert.deepEqual(guard({ 'live.mdx': HOME_VIDEO.id, 'pl/b.mdx': 'no-such-video' }), {
    status: 1,
    out: '[pre-push] BLOCKED — video pending: no-such-video in pl/b.mdx\n',
  });
  assert.deepEqual(guard({ 'live.mdx': HOME_VIDEO.id }), { status: 0, out: '' });
  // the overview is live now: an article that names it is let through
  assert.deepEqual(guard({ 'overview.mdx': 'typelessity-overview', 'live.mdx': HOME_VIDEO.id }), { status: 0, out: '' });
  assert.deepEqual(guard({ 'plain.mdx': '' }), { status: 0, out: '' });
});

test('the push guard stands in the hook after the checks of what is pushed and before the first run of tests', () => {
  const lines = readFileSync(join(ROOT, '.githooks', 'pre-push'), 'utf8').split('\n');
  const at = (re: RegExp) => lines.findIndex((l) => re.test(l));
  const guardAt = at(/^run_step video-pending npx tsx tools\/check-video-pending\.ts$/);
  assert.ok(guardAt >= 0, 'the hook has the line of the guard, outside any block');
  assert.ok(guardAt > at(/^if ! git diff --quiet HEAD; then$/), 'after the check that tracked files equal HEAD');
  assert.ok(guardAt < at(/^run_step unit npm test$/), 'before the unit tests and the machine lock');
});
