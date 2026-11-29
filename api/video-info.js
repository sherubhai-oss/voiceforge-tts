// GET /api/video-info?url=<youtube url>
// Returns public video facts: title, channel, views, likes, comments,
// published date, tags (when available). Route: yt.lemnoslife.com
// (free, no key) with YouTube oEmbed as fallback (title + author only).
// Earnings are NOT returned here — the page shows a clearly-labelled
// rough estimate from views, never presented as real earnings.
function videoIdFrom(input) {
  if (!input) return null;
  const s = String(input).trim();
  const m = s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([A-Za-z0-9_-]{11})/);
  if (m) return m[1];
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  return null;
}

export default async function handler(req, res) {
  const videoId = videoIdFrom(req.query.url || req.query.v || '');
  if (!videoId) return res.status(400).json({ error: 'Paste a valid YouTube video link or ID.' });
  const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36' };

  try {
    const r = await fetch(`https://yt.lemnoslife.com/videos?part=snippet,statistics&id=${videoId}`, {
      headers, signal: AbortSignal.timeout(12000),
    });
    if (r.ok) {
      const d = await r.json();
      const item = d?.items?.[0];
      if (item) {
        const sn = item.snippet || {}, st = item.statistics || {};
        return res.status(200).json({
          source: 'lemnoslife', videoId,
          title: sn.title || '', channel: sn.channelTitle || '', channelId: sn.channelId || '',
          description: sn.description || '', tags: sn.tags || [],
          publishedAt: sn.publishedAt || '', thumbnail: `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
          views: Number(st.viewCount || 0), likes: Number(st.likeCount || 0),
          comments: Number(st.commentCount || 0),
        });
      }
    }
  } catch (e) { /* fall through to oEmbed */ }

  try {
    const r = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent('https://www.youtube.com/watch?v=' + videoId)}&format=json`, {
      headers, signal: AbortSignal.timeout(10000),
    });
    if (r.ok) {
      const d = await r.json();
      return res.status(200).json({
        source: 'oembed-limited', videoId,
        title: d.title || '', channel: d.author_name || '', channelId: '',
        description: '', tags: [], publishedAt: '',
        thumbnail: `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
        views: null, likes: null, comments: null,
        note: 'Views, likes and tags were unavailable from this server — only the title and channel could be read.',
      });
    }
  } catch (e) { /* fall through */ }
  return res.status(502).json({ error: 'Could not read this video from YouTube right now. Check the link and try again.' });
}
