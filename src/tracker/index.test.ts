import { afterEach, expect, test, vi } from 'vitest';

afterEach(() => {
  delete (window as Window & { umami?: unknown }).umami;
  delete (document as Document & { currentScript?: HTMLScriptElement }).currentScript;
  delete (document as Document & { readyState?: DocumentReadyState }).readyState;
  vi.unstubAllGlobals();
  vi.resetModules();
});

test('identifies data-distinct-id before the initial page view', async () => {
  const script = document.createElement('script');
  script.src = 'https://analytics.example.com/script.js';
  script.dataset.websiteId = 'website-id';
  script.dataset.distinctId = 'visitor-id';

  Object.defineProperties(document, {
    currentScript: { configurable: true, value: script },
    readyState: { configurable: true, value: 'complete' },
  });

  const fetchMock = vi.fn().mockResolvedValue({ json: vi.fn().mockResolvedValue({}) });
  vi.stubGlobal('fetch', fetchMock);

  await import('./index');

  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  const requests = fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body));

  expect(requests[0]).toMatchObject({
    type: 'identify',
    payload: { id: 'visitor-id', website: 'website-id' },
  });
  expect(requests[1]).toMatchObject({
    type: 'event',
    payload: { id: 'visitor-id', website: 'website-id' },
  });
});

async function loadTracker(dataset: Record<string, string>, response: Record<string, unknown>) {
  const script = document.createElement('script');
  script.src = 'https://analytics.example.com/script.js';
  script.dataset.websiteId = 'website-id';
  Object.assign(script.dataset, dataset);

  Object.defineProperties(document, {
    currentScript: { configurable: true, value: script },
    readyState: { configurable: true, value: 'complete' },
  });

  const fetchMock = vi.fn().mockResolvedValue({ json: vi.fn().mockResolvedValue(response) });
  vi.stubGlobal('fetch', fetchMock);

  await import('./index');
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  await vi.waitFor(() => expect(window.umami.getSession().cache).toBe(response.cache));

  return fetchMock;
}

test('data-session-storage="tab" stores the token and sends it after a reload', async () => {
  window.sessionStorage.clear();
  await loadTracker({ sessionStorage: 'tab' }, { cache: 'token-1' });

  expect(window.sessionStorage.getItem('umami.cache.website-id')).toBe('token-1');

  // Simulate a reload: fresh tracker instance, same tab storage.
  delete (window as Window & { umami?: unknown }).umami;
  vi.resetModules();
  const fetchMock = await loadTracker({ sessionStorage: 'tab' }, { cache: 'token-2' });

  expect(fetchMock.mock.calls[0][1].headers['x-umami-cache']).toBe('token-1');
  window.sessionStorage.clear();
});

test('without data-session-storage the token is not stored', async () => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  const fetchMock = await loadTracker({}, { cache: 'token-1' });

  expect(fetchMock.mock.calls[0][1].headers['x-umami-cache']).toBeUndefined();
  expect(window.sessionStorage.length).toBe(0);
  expect(window.localStorage.length).toBe(0);
});
