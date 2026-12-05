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

it.each([
  ['audio/x-mpegURL; charset=UTF-8', 200],
  ['application/octet-stream', 415],
])('handles a playlist served as %s', async (contentType, status) => {
  const originalFetch = global.fetch;
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    headers: new Map([['content-type', contentType]]),
    text: async () => playlist,
  });

  try {
    const params = new URLSearchParams({
      url: 'https://media.example.com/test.m3u8',
      source: 'test',
      adblock: 'false',
    });
    const request = {
      url: `http://localhost/api/proxy-m3u8?${params}`,
      headers: new Map(),
    } as unknown as NextRequest;
    const response = await GET(request);
    expect(response.status).toBe(status);
    if (status === 200) {
      expect(await response.text()).toContain('#EXTM3U');
    }
  } finally {
    global.fetch = originalFetch;
  }
});
