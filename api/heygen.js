// Vercel Edge proxy for HeyGen API — optional voice cloning / HeyGen TTS.
// Same pattern as heygen-voice-studio. The API key is forwarded, never
// stored here. Only HeyGen voice endpoints + key check, never an open proxy.
export const config = { runtime: 'edge' };

export default async function handler(req) {
  try {
    const url = new URL(req.url);
    const path = url.searchParams.get('path') || '';
    if (!path.startsWith('/v3/models/audio/') && path !== '/v3/api_keys/self') {
      return new Response(JSON.stringify({ error: { message: 'Path not allowed' } }), {
        status: 400, headers: { 'Content-Type': 'application/json' },
      });
    }
    const apiKey = req.headers.get('x-api-key');
    if (!apiKey) {
      return new Response(JSON.stringify({ error: { message: 'API key missing' } }), {
        status: 401, headers: { 'Content-Type': 'application/json' },
      });
    }
    if (req.method !== 'GET' && req.method !== 'POST') {
      return new Response(JSON.stringify({ error: { message: 'Method not allowed' } }), {
        status: 405, headers: { 'Content-Type': 'application/json' },
      });
    }
    const upstream = await fetch('https://api.heygen.com' + path, {
      method: req.method,
      headers: {
        Accept: 'application/json',
        'Content-Type': req.headers.get('content-type') || 'application/json',
        'X-Api-Key': apiKey,
      },
      // Forward the raw body (JSON for TTS, multipart FormData for cloning).
      body: req.method === 'POST' ? await req.arrayBuffer() : undefined,
    });
    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  } catch (e) {
    return new Response(
      JSON.stringify({ error: { message: 'Proxy error: ' + (e && e.message ? e.message : 'upstream failed') } }),
      { status: 502, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
