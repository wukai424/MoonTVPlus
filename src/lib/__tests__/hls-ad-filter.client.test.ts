import { filterAdsFromM3U8 } from '../hls-ad-filter.client';

it('removes advertising segments while preserving a normal HLS transition', () => {
  const before = [
    '#EXTM3U',
    '#EXTINF:9.7,',
    'first.ts',
    '#EXT-X-DISCONTINUITY',
    '#EXTINF:5.0,',
    'second.ts',
  ];
  const playlist = [...before, '#EXTINF:8.0,', '/ads/preroll.ts'].join('\n');
  expect(filterAdsFromM3U8('demo', playlist)).toBe(before.join('\n'));
});
