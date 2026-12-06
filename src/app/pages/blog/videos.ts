import { HOME } from '../home/home.content';
import { HOME_VIDEO } from '../home/home-video';

/** One video an article is about: the facts of the upload and the words around its player. */
export interface SiteVideo {
  /** The YouTube id. */
  readonly id: string;
  readonly name: string;
  /** ISO date and time with an offset. */
  readonly uploadDate: string;
  /** m:ss */
  readonly duration: string;
  /** The second part of the description of the VideoObject, after `note`. */
  readonly lead: string;
  /** The line under the player. */
  readonly note: string;
  readonly watchUrl: string;
  readonly embedUrl: string;
  readonly poster: { readonly w720: string; readonly w1280: string };
}

// TYL-OVERVIEW-ARTICLE, the overview video (K2, 06.12): the facts of its upload. The name is the content of the title.txt of the upload, word for word.
// A record that loses one of the five becomes pending again: the article has no player and no VideoObject, and tools/check-video-pending.ts stops the push.
const overview = {
  id: 'lSZV6MR1mSM',
  name: 'AI booking widget for a small business website: what Typelessity does, step by step (2026)',
  uploadDate: '2026-12-05T00:51:00+01:00',
  // 7:58 / PT7M58S is what the YouTube page gives (itemprop duration); the file is 477.44 s; the values of webappka are the same.
  duration: '7:58',
  lead: "A walkthrough of one booking with Typelessity, an AI booking chat for your website: voice, choices, review, delivery. The business is a made-up car workshop and the customer's voice is synthetic.",
};

/** The key is the value of `video:` in the front matter of an article. */
export const VIDEOS: Readonly<Record<string, SiteVideo>> = {
  [HOME_VIDEO.id]: {
    id: HOME_VIDEO.id,
    name: HOME_VIDEO.name,
    uploadDate: '2026-12-03T07:09:02+01:00',
    duration: HOME_VIDEO.duration,
    lead: HOME.video.lead,
    note: HOME.video.note,
    watchUrl: HOME_VIDEO.watchUrl,
    embedUrl: HOME_VIDEO.embedUrl,
    poster: HOME_VIDEO.poster,
  },
  'typelessity-overview': {
    ...overview,
    note: 'Promotional video by Typelessity (made by Webappski).',
    watchUrl: `https://www.youtube.com/watch?v=${overview.id}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${overview.id}`,
    poster: { w720: '/video/overview-poster-720.webp', w1280: '/video/overview-poster-1280.webp' },
  },
};

/** A record with all the facts of an upload. Only such a record gets a player and a VideoObject. */
export const isLive = (v: SiteVideo): boolean =>
  /^[\w-]{11}$/.test(v.id) &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/.test(v.uploadDate) &&
  !Number.isNaN(Date.parse(v.uploadDate)) &&
  /^\d+:[0-5]\d$/.test(v.duration) &&
  v.name.trim() !== '' &&
  v.lead.trim() !== '';

const liveByKey = (key: string, videos: Readonly<Record<string, SiteVideo>> = VIDEOS): SiteVideo | undefined =>
  Object.hasOwn(videos, key) && isLive(videos[key]) ? videos[key] : undefined;

/** The video of an article, or nothing while there is none to show. */
export const videoFor = (post: { readonly video?: string } | undefined): SiteVideo | undefined =>
  post?.video ? liveByKey(post.video) : undefined;

/** The references that name no live record (an unknown key counts): what the push guard blocks. */
export const pendingVideoRefs = <T extends { readonly video: string }>(refs: readonly T[]): T[] => refs.filter((r) => !liveByKey(r.video));
