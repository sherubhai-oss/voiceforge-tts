// GET /api/voices — Edge-TTS (Microsoft Read Aloud) voice catalogue.
// Tries the live Microsoft list first; falls back to a curated list of
// well-known voices when Microsoft refuses the request (it 401s some
// networks). No key needed. Response: {source, count, voices[]}.
const TRUSTED = '6A5AA1D4EAFF4E9FB9E31F4164CA1DF';

// Curated fallback — real Microsoft Edge voice names (ShortName, Locale, Gender).
const FALLBACK = [
  ['en-US-AriaNeural', 'en-US', 'Female'], ['en-US-GuyNeural', 'en-US', 'Male'],
  ['en-US-JennyNeural', 'en-US', 'Female'], ['en-US-ChristopherNeural', 'en-US', 'Male'],
  ['en-US-EricNeural', 'en-US', 'Male'], ['en-US-MichelleNeural', 'en-US', 'Female'],
  ['en-US-RogerNeural', 'en-US', 'Male'], ['en-US-SaraNeural', 'en-US', 'Female'],
  ['en-US-TonyNeural', 'en-US', 'Male'], ['en-US-DavisNeural', 'en-US', 'Male'],
  ['en-US-AmberNeural', 'en-US', 'Female'], ['en-US-BrandonNeural', 'en-US', 'Male'],
  ['en-GB-SoniaNeural', 'en-GB', 'Female'], ['en-GB-RyanNeural', 'en-GB', 'Male'],
  ['en-GB-LibbyNeural', 'en-GB', 'Female'], ['en-GB-MaisieNeural', 'en-GB', 'Female'],
  ['en-GB-ThomasNeural', 'en-GB', 'Male'], ['en-GB-AbiNeural', 'en-GB', 'Female'],
  ['en-GB-AlfieNeural', 'en-GB', 'Male'],
  ['en-IN-NeerjaNeural', 'en-IN', 'Female'], ['en-IN-PrabhatNeural', 'en-IN', 'Male'],
  ['en-AU-NatashaNeural', 'en-AU', 'Female'], ['en-AU-WilliamNeural', 'en-AU', 'Male'],
  ['en-NG-EzinneNeural', 'en-NG', 'Female'], ['en-NG-AbeoNeural', 'en-NG', 'Male'],
  ['en-KE-AsiliaNeural', 'en-KE', 'Female'], ['en-KE-ChilembaNeural', 'en-KE', 'Male'],
  ['ur-PK-AsadNeural', 'ur-PK', 'Male'], ['ur-PK-UzmaNeural', 'ur-PK', 'Female'],
  ['hi-IN-SwaraNeural', 'hi-IN', 'Female'], ['hi-IN-MadhurNeural', 'hi-IN', 'Male'],
  ['ar-SA-ZariyahNeural', 'ar-SA', 'Female'], ['ar-SA-HamedNeural', 'ar-SA', 'Male'],
  ['ar-EG-SalmaNeural', 'ar-EG', 'Female'], ['ar-EG-ShakirNeural', 'ar-EG', 'Male'],
  ['es-ES-ElviraNeural', 'es-ES', 'Female'], ['es-ES-AlvaroNeural', 'es-ES', 'Male'],
  ['es-MX-DaliaNeural', 'es-MX', 'Female'], ['es-MX-JorgeNeural', 'es-MX', 'Male'],
  ['fr-FR-DeniseNeural', 'fr-FR', 'Female'], ['fr-FR-HenriNeural', 'fr-FR', 'Male'],
  ['de-DE-KatjaNeural', 'de-DE', 'Female'], ['de-DE-ConradNeural', 'de-DE', 'Male'],
  ['tr-TR-EmelNeural', 'tr-TR', 'Female'], ['tr-TR-AhmetNeural', 'tr-TR', 'Male'],
  ['bn-IN-TanishaaNeural', 'bn-IN', 'Female'],
  ['id-ID-GadisNeural', 'id-ID', 'Female'], ['id-ID-ArdiNeural', 'id-ID', 'Male'],
  ['ms-MY-YasminNeural', 'ms-MY', 'Female'], ['ms-MY-OsmanNeural', 'ms-MY', 'Male'],
  ['pt-BR-FranciscaNeural', 'pt-BR', 'Female'], ['pt-BR-AntonioNeural', 'pt-BR', 'Male'],
  ['it-IT-ElsaNeural', 'it-IT', 'Female'], ['it-IT-DiegoNeural', 'it-IT', 'Male'],
  ['nl-NL-FennaNeural', 'nl-NL', 'Female'], ['nl-NL-MaartenNeural', 'nl-NL', 'Male'],
  ['ru-RU-SvetlanaNeural', 'ru-RU', 'Female'], ['ru-RU-DmitryNeural', 'ru-RU', 'Male'],
  ['uk-UA-PolinaNeural', 'uk-UA', 'Female'], ['uk-UA-OstapNeural', 'uk-UA', 'Male'],
  ['vi-VN-HoaiMyNeural', 'vi-VN', 'Female'], ['vi-VN-NamMinhNeural', 'vi-VN', 'Male'],
  ['th-TH-PremwadeeNeural', 'th-TH', 'Female'], ['th-TH-NiwatNeural', 'th-TH', 'Male'],
  ['ja-JP-NanamiNeural', 'ja-JP', 'Female'], ['ja-JP-KeitaNeural', 'ja-JP', 'Male'],
  ['ko-KR-SunHiNeural', 'ko-KR', 'Female'], ['ko-KR-InJoonNeural', 'ko-KR', 'Male'],
  ['zh-CN-XiaoxiaoNeural', 'zh-CN', 'Female'], ['zh-CN-YunyangNeural', 'zh-CN', 'Male'],
  ['zh-TW-HsiaoChenNeural', 'zh-TW', 'Female'], ['zh-TW-YunJheNeural', 'zh-TW', 'Male'],
  ['af-ZA-AdriNeural', 'af-ZA', 'Female'], ['af-ZA-WillemNeural', 'af-ZA', 'Male'],
  ['sw-KE-ZuriNeural', 'sw-KE', 'Female'], ['sw-KE-RafikiNeural', 'sw-KE', 'Male'],
  ['am-ET-MekdesNeural', 'am-ET', 'Female'], ['am-ET-AmehaNeural', 'am-ET', 'Male'],
  ['fa-IR-DilaraNeural', 'fa-IR', 'Female'], ['fa-IR-FaridNeural', 'fa-IR', 'Male'],
  ['fil-PH-AngeloNeural', 'fil-PH', 'Male'], ['fil-PH-BlessicaNeural', 'fil-PH', 'Female'],
].map(([ShortName, Locale, Gender]) => ({
  ShortName,
  DisplayName: ShortName.replace('Neural', '').replace(/([a-z])([A-Z])/g, '$1 $2'),
  Locale, LocaleName: Locale, Gender, VoiceType: 'Standard',
}));

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.setHeader('Content-Type', 'application/json');
  try {
    const r = await fetch(
      'https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/voices/list?trustedclienttoken=' + TRUSTED,
      {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0' },
        signal: AbortSignal.timeout(9000),
      }
    );
    if (r.ok) {
      const list = await r.json();
      if (Array.isArray(list) && list.length > 50) {
        const voices = list.map((v) => ({
          ShortName: v.ShortName, DisplayName: v.DisplayName || v.ShortName,
          Locale: v.Locale, LocaleName: v.LocaleName || v.Locale,
          Gender: v.Gender, VoiceType: v.VoiceType || 'Standard',
        }));
        return res.status(200).json({ source: 'live', count: voices.length, voices });
      }
    }
  } catch (e) { /* fall through to curated list */ }
  return res.status(200).json({
    source: 'curated-fallback',
    count: FALLBACK.length,
    note: 'Live Microsoft voice list was unavailable from this server, so a curated list of popular Edge voices is shown. The full Edge catalogue holds 300+ voices.',
    voices: FALLBACK,
  });
}
