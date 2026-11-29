// GET /api/transcript?url=<youtube url>&lang=en
// Returns { videoId, lang, segments:[{start,dur,text}], text, srt }.
// Route: YouTube Innertube player -> captionTracks -> timedtext (json3).
// Falls back to the direct timedtext endpoint. No key needed.
// If a video has no captions, returns an honest 404 — never invented text.
const INNERTUBE_KEY = 'AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8';

function videoIdFrom(input) {
  if (!input) return null;
  const s = String(input).trim();
  const m = s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([A-Za-z0-9_-]{11})/);
  if (m) return m[1];
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  return null;
}
function fmtTime(sec) {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  const p = (n, l = 2) => String(n).padStart(l, '0');
  return `${p(h)}:${p(m)}:${p(Math.floor(s))},${p(Math.round((s % 1) * 1000), 3)}`;
}
function toSrt(segments) {
  return segments.map((sg, i) => `${i + 1}\n${fmtTime(sg.start)} --> ${fmtTime(sg.start + sg.dur)}\n${sg.text}\n`).join('\n');
}
function decodeEntities(s) {
  return s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}
function parseJson3(j) {
  const events = (j && j.events) || [];
  const segs = [];
  for (const ev of events) {
    if (!ev.segs) continue;
    const text = ev.segs.map((x) => x.utf8 || '').join('').replace(/\n/g, ' ').trim();
    if (!text) continue;
    segs.push({ start: (ev.tStartMs || 0) / 1000, dur: ((ev.dDurationMs || 0) / 1000) || 2, text: decodeEntities(text) });
  }
  return segs;
}
function parseXml(xml) {
  const segs = [];
  const re = /<text start="([\d.]+)" dur="([\d.]+)"[^>]*>([\s\S]*?)<\/text>/g;
  let m;
  while ((m = re.exec(xml))) {
    const text = decodeEntities(m[3].replace(/<[^>]+>/g, '')).trim();
    if (text) segs.push({ start: parseFloat(m[1]), dur: parseFloat(m[2]) || 2, text });
  }
  return segs;
}

export default async function handler(req, res) {
  const videoId = videoIdFrom(req.query.url || req.query.v || '');
  const wantLang = (req.query.lang || 'en').toLowerCase();
  if (!videoId) return res.status(400).json({ error: 'Paste a valid YouTube video link or ID.' });
  const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36', 'Accept-Language': 'en-US,en;q=0.9' };

  // 1) Innertube player -> captionTracks
  try {
    const r = await fetch(`https://www.youtube.com/youtubei/v1/player?key=${INNERTUBE_KEY}&prettyPrint=false`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoId, context: { client: { clientName: 'WEB', clientVersion: '2.20240111.09.00' } } }),
      signal: AbortSignal.timeout(12000),
    });
    if (r.ok) {
      const data = await r.json();
      const tracks = data?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
      const pick = tracks.find((t) => (t.languageCode || '').toLowerCase() === wantLang)
        || tracks.find((t) => (t.languageCode || '').toLowerCase().startsWith(wantLang.split('-')[0]))
        || tracks.find((t) => (t.languageCode || '').toLowerCase() === 'en')
        || tracks[0];
      if (pick && pick.baseUrl) {
        const tr = await fetch(pick.baseUrl + '&fmt=json3', { headers, signal: AbortSignal.timeout(12000) });
        if (tr.ok) {
          const segs = parseJson3(await tr.json());
          if (segs.length) {
            return res.status(200).json({
              videoId, lang: pick.languageCode, title: data?.videoDetails?.title || '',
              segments: segs, text: segs.map((s) => s.text).join(' '), srt: toSrt(segs),
            });
          }
        }
      }
    }
  } catch (e) { /* fall through */ }

  // 2) Direct timedtext (manual captions, then auto captions)
  for (const u of [
    `https://video.google.com/timedtext?lang=${encodeURIComponent(wantLang)}&v=${videoId}`,
    `https://video.google.com/timedtext?lang=${encodeURIComponent(wantLang)}&kind=asr&v=${videoId}`,
    `https://www.youtube.com/api/timedtext?v=${videoId}&lang=${encodeURIComponent(wantLang)}&fmt=json3`,
  ]) {
    try {
      const r = await fetch(u, { headers, signal: AbortSignal.timeout(12000) });
      if (!r.ok) continue;
      const body = await r.text();
      if (!body || body.length < 10) continue;
      let segs = [];
      if (body.trim().startsWith('{')) segs = parseJson3(JSON.parse(body));
      else segs = parseXml(body);
      if (segs.length) {
        return res.status(200).json({ videoId, lang: wantLang, title: '', segments: segs, text: segs.map((s) => s.text).join(' '), srt: toSrt(segs) });
      }
    } catch (e) { /* try next */ }
  }
  return res.status(404).json({ error: 'No captions were found for this video. Many videos have no subtitles, or YouTube blocked the request from this server — try another video.' });
}
