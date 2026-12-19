// Futsal Finder API + static file server (no external dependencies).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { AREAS } = require('./areas');
const { load, save } = require('./db');

const PORT = Number(process.env.PORT) || 3000;
const DIST = path.resolve(__dirname, '..', 'dist');
const SKILL_LEVELS = ['Any', 'Beginner', 'Intermediate', 'Advanced'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const db = load();

// ---------- helpers ----------

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 64 * 1024) {
        reject(new HttpError(413, 'Request is too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        resolve(data && typeof data === 'object' ? data : {});
      } catch {
        reject(new HttpError(400, 'Invalid JSON body.'));
      }
    });
    req.on('error', () => reject(new HttpError(400, 'Could not read request body.')));
  });
}

function newId(prefix) {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function haversineKm(aLat, aLng, bLat, bLng) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function str(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function isPast(listing) {
  const end = new Date(`${listing.date}T${listing.endTime}:00`);
  return !Number.isNaN(end.getTime()) && end.getTime() < Date.now();
}

function sortByTime(a, b) {
  return `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`);
}

function acceptedCount(listingId) {
  return db.requests.filter((r) => r.listingId === listingId && r.status === 'accepted').length;
}

function pendingCount(listingId) {
  return db.requests.filter((r) => r.listingId === listingId && r.status === 'pending').length;
}

function spotsLeft(listing) {
  return Math.max(0, listing.playersNeeded - acceptedCount(listing.id));
}

function latestRequest(listingId, userId) {
  const rows = db.requests.filter((r) => r.listingId === listingId && r.userId === userId);
  rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return rows[0] || null;
}

function requestsForListing(listingId) {
  return db.requests
    .filter((r) => r.listingId === listingId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// Listing as shown in lists. Never includes the host phone number.
function summarize(listing, { lat, lng, userId } = {}) {
  const { hostPhone, ...rest } = listing;
  const acc = acceptedCount(listing.id);
  return {
    ...rest,
    distanceKm:
      typeof lat === 'number' && typeof lng === 'number'
        ? round1(haversineKm(lat, lng, listing.lat, listing.lng))
        : null,
    acceptedCount: acc,
    pendingCount: pendingCount(listing.id),
    spotsLeft: Math.max(0, listing.playersNeeded - acc),
    myRequest: userId ? latestRequest(listing.id, userId) : null,
    isPast: isPast(listing),
  };
}

// Full listing with requests. The host phone number is visible only to the host
// and to players whose request was accepted.
function detailFor(listing, userId) {
  const isHost = !!userId && userId === listing.hostId;
  const acc = acceptedCount(listing.id);
  const mine = userId ? latestRequest(listing.id, userId) : null;
  const canSeePhone = isHost || (mine && mine.status === 'accepted');
  const { hostPhone, ...rest } = listing;
  return {
    listing: {
      ...rest,
      ...(canSeePhone ? { hostPhone } : {}),
      isPast: isPast(listing),
      isHost,
    },
    requests: isHost
      ? requestsForListing(listing.id)
      : mine
        ? [mine]
        : [],
    acceptedCount: acc,
    spotsLeft: Math.max(0, listing.playersNeeded - acc),
    myRequest: mine,
  };
}

function findListing(id) {
  const listing = db.listings.find((l) => l.id === id);
  if (!listing) throw new HttpError(404, 'This game was not found.');
  return listing;
}

// ---------- route handlers ----------

function getAreas() {
  return { areas: AREAS };
}

function getListings(query) {
  const lat = query.lat !== undefined && query.lat !== '' ? Number(query.lat) : NaN;
  const lng = query.lng !== undefined && query.lng !== '' ? Number(query.lng) : NaN;
  const hasPoint = Number.isFinite(lat) && Number.isFinite(lng);
  const radiusRaw = query.radiusKm !== undefined && query.radiusKm !== '' ? Number(query.radiusKm) : NaN;
  const radiusKm = Number.isFinite(radiusRaw) && radiusRaw > 0 ? radiusRaw : null;
  const q = typeof query.q === 'string' ? query.q.trim().toLowerCase() : '';
  const userId = typeof query.userId === 'string' && query.userId ? query.userId : null;
  const includePast = query.includePast === '1' || query.includePast === 'true';

  let rows = db.listings
    .filter((l) => l.status === 'open' && (includePast || !isPast(l)))
    .map((l) => summarize(l, { lat: hasPoint ? lat : undefined, lng: hasPoint ? lng : undefined, userId }));

  if (q) {
    rows = rows.filter((l) =>
      [l.title, l.venue, l.areaName, l.notes, l.skillLevel].join(' ').toLowerCase().includes(q),
    );
  }
  if (radiusKm !== null && hasPoint) {
    rows = rows.filter((l) => l.distanceKm !== null && l.distanceKm <= radiusKm);
  }
  rows.sort((a, b) => {
    if (hasPoint && a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
    return sortByTime(a, b);
  });
  return { listings: rows };
}

function createListing(body) {
  const hostId = str(body.hostId, 80);
  const hostName = str(body.hostName, 60);
  const title = str(body.title, 80);
  const venue = str(body.venue, 80);
  const area = AREAS.find((a) => a.id === body.areaId);
  const date = str(body.date, 10);
  const startTime = str(body.startTime, 5);
  const endTime = str(body.endTime, 5);
  const notes = str(body.notes, 300);
  const hostPhone = str(body.hostPhone, 30);
  const playersNeeded = Number(body.playersNeeded);
  const feePerPlayer = body.feePerPlayer === '' || body.feePerPlayer === undefined ? 0 : Number(body.feePerPlayer);
  const skillLevel = SKILL_LEVELS.includes(body.skillLevel) ? body.skillLevel : 'Any';

  if (!hostId) throw new HttpError(400, 'Missing host. Create your profile first.');
  if (!hostName) throw new HttpError(400, 'Missing host name.');
  if (title.length < 3) throw new HttpError(400, 'Title must be at least 3 characters.');
  if (venue.length < 2) throw new HttpError(400, 'Enter the futsal venue name.');
  if (!area) throw new HttpError(400, 'Choose an area.');
  if (!DATE_RE.test(date) || Number.isNaN(new Date(`${date}T00:00:00`).getTime())) {
    throw new HttpError(400, 'Choose a valid date.');
  }
  if (!TIME_RE.test(startTime) || !TIME_RE.test(endTime)) {
    throw new HttpError(400, 'Choose a valid start time and end time.');
  }
  if (endTime <= startTime) throw new HttpError(400, 'End time must be after start time.');
  if (!Number.isInteger(playersNeeded) || playersNeeded < 1 || playersNeeded > 30) {
    throw new HttpError(400, 'Players needed must be a whole number from 1 to 30.');
  }
  if (!Number.isFinite(feePerPlayer) || feePerPlayer < 0 || feePerPlayer > 100000) {
    throw new HttpError(400, 'Fee must be a number from 0 to 100000.');
  }
  if (new Date(`${date}T${endTime}:00`).getTime() < Date.now()) {
    throw new HttpError(400, 'Choose a date and time in the future.');
  }

  const listing = {
    id: newId('lst'),
    hostId,
    hostName,
    hostPhone,
    title,
    venue,
    areaId: area.id,
    areaName: area.name,
    lat: area.lat,
    lng: area.lng,
    date,
    startTime,
    endTime,
    playersNeeded,
    skillLevel,
    feePerPlayer: Math.round(feePerPlayer),
    notes,
    status: 'open',
    createdAt: new Date().toISOString(),
  };
  db.listings.unshift(listing);
  save(db);
  return { status: 201, body: { listing: summarize(listing, { lat: area.lat, lng: area.lng, userId: hostId }) } };
}

function getListing(id, query) {
  const listing = findListing(id);
  const userId = typeof query.userId === 'string' && query.userId ? query.userId : null;
  const body = detailFor(listing, userId);
  const lat = Number(query.lat);
  const lng = Number(query.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    body.listing.distanceKm = round1(haversineKm(lat, lng, listing.lat, listing.lng));
  } else {
    body.listing.distanceKm = null;
  }
  return { listing: body.listing, requests: body.requests, acceptedCount: body.acceptedCount, spotsLeft: body.spotsLeft, myRequest: body.myRequest };
}

function createRequest(listingId, body) {
  const listing = findListing(listingId);
  const userId = str(body.userId, 80);
  const name = str(body.name, 60);
  const phone = str(body.phone, 30);
  const message = str(body.message, 200);

  if (!userId || !name) throw new HttpError(400, 'Create your profile first.');
  if (userId === listing.hostId) throw new HttpError(400, 'You cannot join your own game.');
  if (listing.status !== 'open') throw new HttpError(409, 'This listing is closed.');
  if (isPast(listing)) throw new HttpError(409, 'This game has already started or ended.');

  const mine = latestRequest(listing.id, userId);
  if (mine && mine.status === 'pending') throw new HttpError(409, 'You already sent a request for this game.');
  if (mine && mine.status === 'accepted') throw new HttpError(409, 'You are already in this game.');
  if (spotsLeft(listing) <= 0) throw new HttpError(409, 'This game is already full.');

  const now = new Date().toISOString();
  const request = {
    id: newId('req'),
    listingId: listing.id,
    userId,
    name,
    phone,
    message,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  };
  db.requests.push(request);
  save(db);
  return { status: 201, body: { request, acceptedCount: acceptedCount(listing.id), spotsLeft: spotsLeft(listing) } };
}

function updateRequest(id, body) {
  const request = db.requests.find((r) => r.id === id);
  if (!request) throw new HttpError(404, 'This request was not found.');
  const listing = findListing(request.listingId);
  const userId = str(body.userId, 80);
  const action = body.action;

  if (action === 'cancel') {
    if (userId !== request.userId) throw new HttpError(403, 'Only the player can cancel this request.');
    if (request.status !== 'pending') throw new HttpError(409, 'Only pending requests can be cancelled.');
    request.status = 'cancelled';
  } else if (action === 'accept' || action === 'decline') {
    if (userId !== listing.hostId) throw new HttpError(403, 'Only the host can answer this request.');
    if (request.status !== 'pending') throw new HttpError(409, 'This request was already answered.');
    if (action === 'accept') {
      if (listing.status !== 'open') throw new HttpError(409, 'This listing is closed.');
      if (spotsLeft(listing) <= 0) throw new HttpError(409, 'This game is already full.');
      request.status = 'accepted';
    } else {
      request.status = 'declined';
    }
  } else {
    throw new HttpError(400, 'Unknown action.');
  }

  request.updatedAt = new Date().toISOString();
  save(db);
  return {
    request,
    acceptedCount: acceptedCount(listing.id),
    spotsLeft: spotsLeft(listing),
  };
}

function updateListing(id, body) {
  const listing = findListing(id);
  const userId = str(body.userId, 80);
  if (userId !== listing.hostId) throw new HttpError(403, 'Only the host can change this listing.');
  if (body.action === 'close') {
    listing.status = 'closed';
  } else if (body.action === 'reopen') {
    if (isPast(listing)) throw new HttpError(409, 'This game is in the past. It cannot be reopened.');
    listing.status = 'open';
  } else {
    throw new HttpError(400, 'Unknown action.');
  }
  save(db);
  return getListing(listing.id, { userId });
}

function getUserListings(userId) {
  const rows = db.listings
    .filter((l) => l.hostId === userId)
    .sort((a, b) => {
      const aPast = isPast(a);
      const bPast = isPast(b);
      if (aPast !== bPast) return aPast ? 1 : -1;
      return sortByTime(a, b);
    })
    .map((l) => ({ ...summarize(l, { userId }), requests: requestsForListing(l.id) }));
  return { listings: rows };
}

function getUserRequests(userId) {
  const rows = db.requests
    .filter((r) => r.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((request) => {
      const listing = db.listings.find((l) => l.id === request.listingId);
      if (!listing) return null;
      const isAccepted = request.status === 'accepted';
      const acc = acceptedCount(listing.id);
      return {
        request,
        listing: {
          id: listing.id,
          title: listing.title,
          venue: listing.venue,
          areaName: listing.areaName,
          date: listing.date,
          startTime: listing.startTime,
          endTime: listing.endTime,
          hostId: listing.hostId,
          hostName: listing.hostName,
          ...(isAccepted ? { hostPhone: listing.hostPhone } : {}),
          status: listing.status,
          feePerPlayer: listing.feePerPlayer,
          isPast: isPast(listing),
          acceptedCount: acc,
          spotsLeft: Math.max(0, listing.playersNeeded - acc),
        },
      };
    })
    .filter(Boolean);
  return { requests: rows };
}

// ---------- static files ----------

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  if (rel === '/') rel = '/index.html';
  let file = path.resolve(DIST, '.' + rel);
  if (file !== DIST && !file.startsWith(DIST + path.sep)) return false;
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    if (path.extname(rel)) return false;
    file = path.join(DIST, 'index.html');
    if (!fs.existsSync(file)) return false;
  }
  const ext = path.extname(file).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
  });
  if (req.method === 'HEAD') {
    res.end();
  } else {
    fs.createReadStream(file).pipe(res);
  }
  return true;
}

// ---------- HTTP server ----------

async function handle(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname;
  const query = Object.fromEntries(url.searchParams.entries());
  const method = req.method;

  if (pathname.startsWith('/api/')) {
    let match;
    if (method === 'GET' && pathname === '/api/health') return sendJson(res, 200, { ok: true });
    if (method === 'GET' && pathname === '/api/areas') return sendJson(res, 200, getAreas());
    if (method === 'GET' && pathname === '/api/listings') return sendJson(res, 200, getListings(query));
    if (method === 'POST' && pathname === '/api/listings') {
      const result = createListing(await readJson(req));
      return sendJson(res, result.status, result.body);
    }
    if ((match = pathname.match(/^\/api\/listings\/([^/]+)$/))) {
      const id = decodeURIComponent(match[1]);
      if (method === 'GET') return sendJson(res, 200, getListing(id, query));
      if (method === 'PATCH') return sendJson(res, 200, updateListing(id, await readJson(req)));
    }
    if ((match = pathname.match(/^\/api\/listings\/([^/]+)\/requests$/)) && method === 'POST') {
      const result = createRequest(decodeURIComponent(match[1]), await readJson(req));
      return sendJson(res, result.status, result.body);
    }
    if ((match = pathname.match(/^\/api\/requests\/([^/]+)$/)) && method === 'PATCH') {
      return sendJson(res, 200, updateRequest(decodeURIComponent(match[1]), await readJson(req)));
    }
    if ((match = pathname.match(/^\/api\/users\/([^/]+)\/listings$/)) && method === 'GET') {
      return sendJson(res, 200, getUserListings(decodeURIComponent(match[1])));
    }
    if ((match = pathname.match(/^\/api\/users\/([^/]+)\/requests$/)) && method === 'GET') {
      return sendJson(res, 200, getUserRequests(decodeURIComponent(match[1])));
    }
    return sendJson(res, 404, { error: 'Not found.' });
  }

  if (serveStatic(req, res, pathname)) return;
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found. Run "npm run build:web" to build the web app, or use the Expo dev server.');
}

const server = http.createServer((req, res) => {
  handle(req, res).catch((err) => {
    if (res.headersSent) {
      res.end();
      return;
    }
    if (err instanceof HttpError) {
      sendJson(res, err.status, { error: err.message });
    } else {
      console.error('Unexpected error:', err);
      sendJson(res, 500, { error: 'Something went wrong on the server.' });
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Futsal Finder server running at http://localhost:${PORT}`);
  console.log(`Data file: ${require('./db').DATA_FILE}`);
  console.log(fs.existsSync(path.join(DIST, 'index.html')) ? 'Web app: serving dist/' : 'Web app: dist/ not built yet (run "npm run build:web").');
});
