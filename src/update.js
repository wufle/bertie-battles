// Asks GitHub, once, whether there's a newer release than this one. Never holds anything up: offline, slow or odd answers all count as no.
/* global VERSION */
const HOME = 'https://github.com/wufle/bertie-battles/releases/', API = 'https://api.github.com/repos/wufle/bertie-battles/releases/latest';
const nums = v => v.split('.').map(Number);
export const later = (a, b) => { const A = nums(a), B = nums(b); for (let i = 0; i < Math.max(A.length, B.length); i++) if ((A[i] || 0) !== (B[i] || 0)) return (A[i] || 0) > (B[i] || 0); return false; };
/** { v, url } for a newer release, or null. */
export async function newer(own = VERSION) {
  try {
    if (navigator.onLine === false) return null; const stop = new AbortController(), t = setTimeout(() => stop.abort(), 6000);
    const r = await fetch(API, { signal: stop.signal, headers: { Accept: 'application/vnd.github+json' }, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) return null; const j = await r.json(); clearTimeout(t);
    const v = /^v?(\d+(?:\.\d+){1,3})$/.exec(j.tag_name || '')?.[1]; if (!v || !later(v, own)) return null; const apk = (j.assets || []).map(a => a.browser_download_url).find(u => typeof u === 'string' && u.startsWith(HOME) && u.endsWith('.apk')); return { v, url: apk || HOME + 'latest' };
  } catch { return null; }
}
/** In the app this goes to the phone's browser (see MainActivity); on the web it opens a tab. */
export const open = url => { if (location.href.startsWith('file:///android_asset')) location.href = url; else window.open(url, '_blank', 'noopener'); };
