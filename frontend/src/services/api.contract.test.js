import { api } from './api';

describe('API client AI contract', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('sends only message for aiChat and period for aiInsights', async () => {
    const calls = [];
    global.fetch = jest.fn(async (url, opts) => {
      calls.push({ url, opts });
      return {
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => ({ success: true, message: 'ok', insights: '1. Tip' })
      };
    });

    await api.aiChat('How is my spending?');
    await api.aiInsights('year');

    expect(calls[0].url).toMatch(/\/ai\/chat$/);
    expect(JSON.parse(calls[0].opts.body)).toEqual({ message: 'How is my spending?' });
    expect(calls[1].url).toMatch(/\/ai\/insights$/);
    expect(JSON.parse(calls[1].opts.body)).toEqual({ period: 'year' });
  });

  it('suppresses console.error only for expected 401 on api.me while logging 500 and login 401', async () => {
    const errSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    global.fetch = jest.fn(async () => ({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      headers: { get: () => 'application/json' },
      json: async () => ({ message: 'Unauthorized: Missing session cookie' })
    }));
    await expect(api.me()).rejects.toThrow('Unauthorized: Missing session cookie');
    expect(errSpy).not.toHaveBeenCalled();

    await expect(api.login('a@b.com', 'wrong')).rejects.toThrow('Unauthorized: Missing session cookie');
    expect(errSpy).toHaveBeenCalledTimes(1);

    global.fetch = jest.fn(async () => ({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
      headers: { get: () => 'application/json' },
      json: async () => ({ message: 'Database down' })
    }));
    await expect(api.me()).rejects.toThrow('Database down');
    expect(errSpy).toHaveBeenCalledTimes(2);

    errSpy.mockRestore();
  });
});

