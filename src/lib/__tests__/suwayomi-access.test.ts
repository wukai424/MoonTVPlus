import { suwayomiAccessFetch } from '../suwayomi-access';

describe('Suwayomi Cloudflare Access', () => {
  const originalEnv = process.env;
  const originalFetch = global.fetch;
  let mockFetch: jest.Mock;
  beforeEach(() => {
    process.env = { ...originalEnv,
      SUWAYOMI_ACCESS_ORIGIN: 'https://manga.example.com',
      SUWAYOMI_ACCESS_CLIENT_ID: 'test-id',
      SUWAYOMI_ACCESS_CLIENT_SECRET: 'test-secret',
    };
    mockFetch = jest.fn().mockResolvedValue({ ok: true });
    global.fetch = mockFetch;
  });
  afterEach(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
  });

  it('adds credentials for configured HTTPS origin without redirect forwarding', async () => {
    await suwayomiAccessFetch('https://manga.example.com/api/graphql', {
      headers: { Authorization: 'Basic abc' },
    });
    const init = mockFetch.mock.calls[0][1];
    expect(init.headers.get('CF-Access-Client-Id')).toBe('test-id');
    expect(init.headers.get('CF-Access-Client-Secret')).toBe('test-secret');
    expect(init.headers.get('Authorization')).toBe('Basic abc');
    expect(init.redirect).toBe('manual');
  });
  it('does not send credentials to other origins', async () => {
    await suwayomiAccessFetch('https://manga.example.com.evil.test/x');
    expect(mockFetch.mock.calls[0][1].headers).toBeUndefined();
  });
  it('preserves the original request when integration is disabled', async () => {
    delete process.env.SUWAYOMI_ACCESS_ORIGIN;
    const init = { method: 'POST' };
    await suwayomiAccessFetch('https://manga.example.com/x', init);
    expect(mockFetch).toHaveBeenCalledWith('https://manga.example.com/x', init);
  });
  it('fails closed for missing credentials', async () => {
    delete process.env.SUWAYOMI_ACCESS_CLIENT_SECRET;
    await expect(suwayomiAccessFetch('https://manga.example.com/x')).rejects.toThrow();
    expect(mockFetch).not.toHaveBeenCalled();
  });
  it('rejects insecure configured origins', async () => {
    process.env.SUWAYOMI_ACCESS_ORIGIN = 'http://manga.example.com';
    await expect(suwayomiAccessFetch('http://manga.example.com/x')).rejects.toThrow();
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
