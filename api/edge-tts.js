// POST /api/edge-tts — server-side Edge-TTS synthesis (fallback route).
// The main route is the browser WebSocket in index.html (no server time
// limit). This server route handles short texts when the browser route
// cannot reach Microsoft directly. No key needed. Unofficial Microsoft
// Read Aloud endpoint — no guarantee, may be rate-limited.
// Body: { voice, text (max 1000 chars), rate, pitch } -> audio/mpeg.
import crypto from 'node:crypto';

const TRUSTED = '6A5AA1D4EAFF4E9FB9E31F4164CA1DF';

function secMsGec() {
  const ticks = (BigInt(Date.now()) * 10000n + 621355968000000000n).toString();
  return crypto.createHash('sha256').update(ticks + TRUSTED, 'utf8').digest('hex').toUpperCase();
}
function timestamp() {
  const d = new Date();
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const p = (n) => String(n).padStart(2, '0');
  return `${days[d.getUTCDay()]} ${months[d.getUTCMonth()]} ${p(d.getUTCDate())} ${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} GMT+0000 (Coordinated Universal Time)`;
}
function escXml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { voice, text, rate = '+0%', pitch = '+0Hz' } = req.body || {};
  if (!voice || typeof voice !== 'string') return res.status(400).json({ error: 'voice is required' });
  if (!text || typeof text !== 'string' || !text.trim()) return res.status(400).json({ error: 'text is required' });
  if (text.length > 1000) return res.status(400).json({ error: 'Server route handles up to 1000 characters per call — the browser route handles longer text.' });

  const reqId = crypto.randomUUID();
  const connId = crypto.randomUUID().replace(/-/g, '').toUpperCase();
  const url = `wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=${TRUSTED}&Sec-MS-GEC=${secMsGec()}&Sec-MS-GEC-Version=1-130.0.2849.68&ConnectionId=${connId}`;
  try {
    const chunks = await new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      const parts = [];
      let finished = false;
      const timer = setTimeout(() => { try { ws.close(); } catch {} reject(new Error('Synthesis timed out (55s).')); }, 55000);
      ws.onopen = () => {
        const ts = timestamp();
        ws.send(`X-Timestamp:${ts}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}`);
        const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="http://www.w3.org/2001/mstts" xml:lang="en-US"><voice name="${escXml(voice)}"><prosody rate="${escXml(rate)}" pitch="${escXml(pitch)}">${escXml(text)}</prosody></voice></speak>`;
        ws.send(`X-RequestId:${reqId}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${ts}\r\nPath:ssml\r\n\r\n${ssml}`);
      };
      ws.onmessage = (ev) => {
        const data = ev.data;
        if (typeof data === 'string') {
          if (data.includes('Path:turn.end')) { finished = true; clearTimeout(timer); ws.close(); resolve(parts); }
          return;
        }
        const buf = Buffer.from(data);
        const idx = buf.indexOf('\r\n\r\n');
        if (idx === -1) return;
        if (buf.subarray(0, idx).toString('utf8').includes('Path:audio')) parts.push(buf.subarray(idx + 4));
      };
      ws.onerror = () => { clearTimeout(timer); if (!finished) reject(new Error('Could not reach the Microsoft voice service from this server.')); };
      ws.onclose = () => { clearTimeout(timer); if (!finished) { if (parts.length) resolve(parts); else reject(new Error('Voice service closed the connection without audio.')); } };
    });
    const audio = Buffer.concat(chunks);
    if (!audio.length) return res.status(502).json({ error: 'Voice service returned no audio.' });
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(audio);
  } catch (e) {
    return res.status(502).json({ error: e.message || 'Synthesis failed.' });
  }
}
