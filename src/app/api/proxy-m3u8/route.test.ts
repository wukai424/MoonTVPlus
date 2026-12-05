/** @jest-environment node */

import type { NextRequest } from 'next/server';

import { GET } from './route';

jest.mock('next/server', () => ({
  NextResponse: class {
    readonly status: number;

    constructor(private body: string, init?: { status?: number }) {
      this.status = init?.status ?? 200;
    }

    static json(body: unknown, init?: { status?: number }) {
      return new this(JSON.stringify(body), init);
    }

    async text() {
      return this.body;
    }
  },
}));
jest.mock('@/lib/config', () => ({ getConfig: jest.fn() }));
jest.mock('@/lib/server/ssrf', () => ({
  validateProxyUrlServerSide: jest.fn().mockResolvedValue(true),
}));

const playlist = '#EXTM3U\n#EXTINF:2,\nsegment.ts\n';

async function requestPlaylist(contentType: string, body = playlist) {
  const originalFetch = global.fetch;
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    headers: new Map([['content-type', contentType]]),
    text: async () => body,
  });

  try {
    const params = new URLSearchParams({
      url: 'https://media.example.com/media/test.m3u8',
      source: 'test',
      adblock: 'false',
    });
    return await GET({
      url: `http://localhost/api/proxy-m3u8?${params}`,
      headers: new Map(),
    } as unknown as NextRequest);
  } finally {
    global.fetch = originalFetch;
  }
}

it.each([
  ['audio/x-mpegURL; charset=UTF-8', 200],
  ['application/octet-stream', 415],
])('handles a playlist served as %s', async (contentType, status) => {
  const response = await requestPlaylist(contentType);
  expect(response.status).toBe(status);
  if (status === 200) {
    expect(await response.text()).toContain('#EXTM3U');
  }
});

it('resolves alternate audio playlists and fragmented MP4 initialization URLs', async () => {
  const type = 'application/vnd.apple.mpegurl';
  const master = await requestPlaylist(
    type,
    '#EXTM3U\n#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="en",URI="audio/index.m3u8"\n'
  );
  const audioUri = (await master.text()).match(/URI="([^"]+)"/)?.[1] || '';
  const proxy = new URL(audioUri);
  expect(proxy.pathname).toBe('/api/proxy-m3u8');
  expect(proxy.searchParams.get('url')).toBe('https://media.example.com/media/audio/index.m3u8');
  expect(proxy.searchParams.get('adblock')).toBe('false');

  const variant = await requestPlaylist(
    type,
    '#EXTM3U\n#EXT-X-MAP:URI="init.mp4"\n#EXTINF:2,\nsegment.m4s\n'
  );
  expect(await variant.text()).toContain('URI="https://media.example.com/media/init.mp4"');
});
