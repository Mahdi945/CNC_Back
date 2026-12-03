// Customer location: Google Maps links, GPS points, and the links the workshop uses to drive there.

const NUM = '(-?\\d{1,3}(?:\\.\\d+)?)';
/** Ways a Google Maps URL carries a point, most precise first. */
const POINT_PATTERNS = [
    new RegExp(`!3d${NUM}!4d${NUM}`), // the place's own pin
    new RegExp(`[?&](?:q|query|ll|sll|destination|daddr|center)=(?:loc:)?${NUM}\\s*,\\s*${NUM}`),
    new RegExp(`/(?:search|place|dir)/${NUM}\\s*,\\s*\\+?${NUM}`),
    new RegExp(`@${NUM},${NUM}`), // centre of the map view
];
const PLAIN_COORDS = new RegExp(`^${NUM}\\s*[,;\\s]\\s*${NUM}$`);
const GOOGLE_HOST = /^(www\.|maps\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$/;

const valid = (lat, lng) =>
    Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
const round = (n) => Math.round(n * 1e6) / 1e6;

function parseUrl(text) {
    try {
        const url = new URL(String(text).trim());
        return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
    } catch {
        return null;
    }
}

/** True for a Google Maps link (long or short form). */
function isMapsUrl(text) {
    const url = parseUrl(text);
    if (!url) return false;
    const host = url.hostname.toLowerCase();
    if (host === 'maps.app.goo.gl') return true;
    if (host === 'goo.gl') return url.pathname.startsWith('/maps');
    if (!GOOGLE_HOST.test(host)) return false;
    return host.startsWith('maps.') || url.pathname.startsWith('/maps');
}

/** Short links (maps.app.goo.gl/…) hide the point: it is only known after following them. */
const isShortMapsUrl = (text) => {
    const url = parseUrl(text);
    return !!url && (url.hostname === 'maps.app.goo.gl' || url.hostname === 'goo.gl');
};

/** What the customer may type in the "Google Maps link" field: a Google Maps link or "lat, lng". */
const isLocationText = (text) => (parseUrl(text) ? isMapsUrl(text) : !!parsePoint(text));

/** Reads a point from a Google Maps URL or from "36.7, 10.3". Returns { lat, lng } or null. */
function parsePoint(text) {
    const s = String(text || '').trim();
    if (!s) return null;
    const plain = s.match(PLAIN_COORDS);
    if (plain) {
        const [lat, lng] = [Number(plain[1]), Number(plain[2])];
        return valid(lat, lng) ? { lat: round(lat), lng: round(lng) } : null;
    }
    if (!parseUrl(s)) return null;
    let decoded = s;
    try {
        decoded = decodeURIComponent(s);
    } catch {
        /* keep as is */
    }
    for (const rx of POINT_PATTERNS) {
        const m = decoded.match(rx);
        if (m) {
            const [lat, lng] = [Number(m[1]), Number(m[2])];
            if (valid(lat, lng)) return { lat: round(lat), lng: round(lng) };
        }
    }
    return null;
}

/**
 * Finds the point behind a Google Maps link, following short links (maps.app.goo.gl) to Google only.
 * Never throws: resolves to { lat, lng } or null.
 */
async function pointFromLink(link, { timeoutMs = 3500 } = {}) {
    const direct = parsePoint(link);
    if (direct || !isShortMapsUrl(link)) return direct;
    const deadline = AbortSignal.timeout(timeoutMs);
    let current = String(link).trim();
    try {
        for (let hop = 0; hop < 3; hop++) {
            const res = await fetch(current, { method: 'GET', redirect: 'manual', signal: deadline, headers: { 'user-agent': 'Mozilla/5.0' } });
            res.body?.cancel().catch(() => {});
            const location = res.headers.get('location');
            if (!location || res.status < 300 || res.status >= 400) return null;
            const next = new URL(location, current);
            // Google's cookie page (EU) carries the real address in "continue"
            const target = next.hostname === 'consent.google.com' ? next.searchParams.get('continue') || '' : next.href;
            const point = parsePoint(target);
            if (point) return point;
            if (!isMapsUrl(target)) return null; // only ever follow Google Maps
            current = target;
        }
    } catch {
        /* timeout, network: the link itself stays usable */
    }
    return null;
}

/** Rough box around Tunisia: a confirmed place outside it is a mistake. */
const inTunisia = (lat, lng) => lat >= 30.2 && lat <= 37.6 && lng >= 7.4 && lng <= 11.7;

/** How the customer found the point they confirmed on the map. */
const PLACE_SOURCES = ['gps', 'link', 'search', 'pin'];
const SOURCE_LABEL = {
    gps: 'position GPS du téléphone',
    link: 'lien Google Maps',
    search: 'adresse trouvée sur la carte',
    pin: 'repère placé à la main',
};

/**
 * Where to send the technician: the point the customer confirmed on the map; for older requests
 * a Google Maps link, then the typed address.
 * Returns { kind: 'confirmed' | 'link' | 'address', point?, query?, source?, accuracy? } or null.
 */
function bestPlace(request) {
    const p = request.place;
    if (p?.lat != null) return { kind: 'confirmed', point: { lat: p.lat, lng: p.lng }, source: p.source, accuracy: p.accuracy };
    const linkPoint = parsePoint(request.mapsLink);
    if (linkPoint) return { kind: 'link', point: linkPoint };
    const query = [request.address, request.city].map((s) => String(s || '').trim()).filter(Boolean).join(', ');
    if (query) return { kind: 'address', query: `${query}, Tunisie` };
    return null;
}

/** One line for the workshop: how sure the place is. */
function placeNote(place) {
    if (!place) return '';
    if (place.kind === 'confirmed') {
        const acc = place.source === 'gps' && place.accuracy ? ` ± ${place.accuracy} m` : '';
        return `Lieu confirmé par le client sur la carte (${SOURCE_LABEL[place.source] || place.source}${acc})`;
    }
    return place.kind === 'link' ? 'Lien Google Maps envoyé par le client' : 'D’après l’adresse tapée — à confirmer avec le client';
}

const target = (place) => (place.point ? `${place.point.lat},${place.point.lng}` : place.query);
/** Opens the place in Google Maps (app on phones). */
const mapsUrl = (place) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(target(place))}`;
/** Starts the route to the place in Google Maps. */
const directionsUrl = (place) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(target(place))}`;

module.exports = {
    isMapsUrl, isShortMapsUrl, isLocationText, parsePoint, pointFromLink, inTunisia, PLACE_SOURCES, bestPlace, placeNote, mapsUrl, directionsUrl,
};
