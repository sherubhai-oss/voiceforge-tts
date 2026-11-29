// POST /api/cobalt { url, kind: "video" | "audio" }
// Tries the public Cobalt-compatible download APIs (no key).
// Cobalt's main public instance now requires a JWT API key, so this will
// usually fail — the failure is returned honestly and the page shows a
// clear "needs a backend" message instead of a fake download button.
// On success returns { status, url, filename }.
const INSTANCES = [
  'https://api.cobalt.tools',
  'https://co.api.dev',
];

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { url, kind = 'video' } = req.body || {};
  if (!url || typeof url !== 'string' || !/^https?:\/\//.test(url)) {
    return res.status(400).json({ error: 'Paste a valid video link (https://…).' });
  }
  const body = kind === 'audio'
    ? { url, aFormat: 'mp3', filenameStyle: 'basic' }
    : { url, vCodec: 'h264', vQuality: '720', aFormat: 'mp3', filenameStyle: 'basic' };
  const errors = [];
  for (const base of INSTANCES) {
    try {
      const r = await fetch(base + '/', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(25000),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data && (data.url || data.status === 'stream')) {
        return res.status(200).json({ status: data.status || 'redirect', url: data.url || data.stream, filename: data.filename || '' });
      }
      errors.push(`${base}: ${data?.error?.code || data?.error || 'HTTP ' + r.status}`);
    } catch (e) {
      errors.push(`${base}: ${e.message || 'unreachable'}`);
    }
  }
  return res.status(502).json({
    error: 'Video download is not available on this site yet.',
    detail: 'The free public download service now requires an API key, so this server cannot fetch the file. Downloads need a backend server with a key — nothing is faked here.',
    attempts: errors,
  });
}
