import { SITE_ORIGIN } from '../../lib/lang';
import type { SiteVideo } from './videos';

/** m:ss → PT#M#S */
const isoDuration = (duration: string): string => {
  const [minutes, seconds] = duration.split(':').map(Number);
  return `PT${minutes}M${seconds}S`;
};

/**
 * The one full VideoObject of the three sites, on the article of its video. Facts of the upload (the record of videos.ts).
 * `@id` is what the page of webappski.com points at (canonical without a trailing slash + /#video). No `contentUrl`: Google asks for the
 * file of the video there, not the page it is on. The chapters stand in the description on YouTube.
 */
export const videoLd = (video: SiteVideo, pageUrl: string) => ({
  '@context': 'https://schema.org',
  '@type': 'VideoObject',
  '@id': `${pageUrl.replace(/\/$/, '')}/#video`,
  name: video.name,
  description: `${video.note} ${video.lead}`,
  thumbnailUrl: [`${SITE_ORIGIN}${video.poster.w1280}`],
  uploadDate: video.uploadDate,
  duration: isoDuration(video.duration),
  embedUrl: video.embedUrl,
});
