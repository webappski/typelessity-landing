// The push guard of TYL-OVERVIEW-ARTICLE (.githooks/pre-push): an article that names a video with no facts of an upload (a stub of
// src/app/pages/blog/videos.ts, or a key that is not there) must not go to the site. The folder of the articles can be given as the argument.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import matter from 'gray-matter';
import { pendingVideoRefs } from '../src/app/pages/blog/videos';

const dir = process.argv[2] ?? new URL('../src/assets/content/blog', import.meta.url).pathname;

// the English articles and, in pl/, the Polish ones: the same component shows both
const refs = ['', 'pl'].filter((sub) => existsSync(join(dir, sub))).flatMap((sub) =>
  readdirSync(join(dir, sub))
    .filter((name) => name.endsWith('.mdx'))
    .flatMap((name) => {
      const video = matter(readFileSync(join(dir, sub, name), 'utf8')).data['video'];
      return video ? [{ file: join(sub, name), video: String(video) }] : [];
    }),
);

const pending = pendingVideoRefs(refs);
for (const r of pending) console.log(`[pre-push] BLOCKED — video pending: ${r.video} in ${r.file}`);
process.exit(pending.length ? 1 : 0);
