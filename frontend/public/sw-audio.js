/* Audio-only Service Worker for Padikkalam 12.
 * Strictly intercepts GET /audio/*.mp3 requests with Cache-First persistence
 * (including HTTP Range / 206 support required by iOS Safari <audio>).
 * Never caches HTML, JS, CSS, or API responses.
 */

const CACHE_NAME = 'padikkalam-audio-v1';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('padikkalam-audio-') && k !== CACHE_NAME)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function buildRangeResponse(fullResponse, rangeHeader) {
  return fullResponse.arrayBuffer().then((buffer) => {
    const total = buffer.byteLength;
    const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader || '');
    if (!match) return new Response(buffer, { status: 200, headers: fullResponse.headers });

    const start = Math.min(Number(match[1]), Math.max(0, total - 1));
    const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
    if (start > end || Number.isNaN(start) || Number.isNaN(end)) {
      return new Response(null, {
        status: 416,
        headers: { 'Content-Range': `bytes */${total}` },
      });
    }

    const slice = buffer.slice(start, end + 1);
    const headers = new Headers(fullResponse.headers);
    headers.set('Content-Type', headers.get('Content-Type') || 'audio/mpeg');
    headers.set('Accept-Ranges', 'bytes');
    headers.set('Content-Length', String(slice.byteLength));
    headers.set('Content-Range', `bytes ${start}-${end}/${total}`);
    return new Response(slice, { status: 206, statusText: 'Partial Content', headers });
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  // Strictly same-origin /audio/*.mp3 ONLY
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith('/audio/') || !url.pathname.endsWith('.mp3')) return;

  const rangeHeader = req.headers.get('range');
  const cacheKey = new Request(url.href, { method: 'GET' });

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(cacheKey);
      if (cached) {
        return rangeHeader ? buildRangeResponse(cached, rangeHeader) : cached;
      }

      // Network fetch (full file without Range so Cache API stores a complete 200 response)
      const networkRes = await fetch(cacheKey);
      if (networkRes && networkRes.ok && networkRes.status === 200) {
        cache.put(cacheKey, networkRes.clone()).catch(() => {});
        return rangeHeader ? buildRangeResponse(networkRes, rangeHeader) : networkRes;
      }
      return networkRes;
    }),
  );
});
