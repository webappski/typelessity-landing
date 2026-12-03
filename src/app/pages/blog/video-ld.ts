import { HOME } from '../home/home.content';
import { HOME_VIDEO } from '../home/home-video';
import { SITE_ORIGIN } from '../../lib/lang';

/** The one full VideoObject of the three sites (TYL-VIDEO-ARTICLE, founder 03.12): the comparison video, on its article only. Facts of the upload. */
export const videoLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'VideoObject',
  name: HOME_VIDEO.name,
  description: `${HOME.video.note} ${HOME.video.lead}`,
  thumbnailUrl: [`${SITE_ORIGIN}${HOME_VIDEO.poster.w1280}`],
  uploadDate: '2026-12-03T07:09:02+01:00',
  duration: 'PT6M26S',
  contentUrl: HOME_VIDEO.watchUrl,
  embedUrl: HOME_VIDEO.embedUrl,
});
