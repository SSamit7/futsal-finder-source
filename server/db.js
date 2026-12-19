const fs = require('node:fs');
const path = require('node:path');
const { AREAS } = require('./areas');

const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data', 'db.json');

function pad(n) {
  return String(n).padStart(2, '0');
}

// Local date string (YYYY-MM-DD) some days from today.
function dateAfter(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function isoAfter(hours) {
  return new Date(Date.now() + hours * 3600 * 1000).toISOString();
}

function seed() {
  const b = AREAS.find((a) => a.id === 'baneshwor');
  const k = AREAS.find((a) => a.id === 'koteshwor');
  const l = AREAS.find((a) => a.id === 'lalitpur');
  const t = AREAS.find((a) => a.id === 'thamel');
  const s = AREAS.find((a) => a.id === 'satdobato');
  const bh = AREAS.find((a) => a.id === 'bhaktapur');

  const listings = [
    {
      id: 'seed-listing-1',
      hostId: 'seed-host-1',
      hostName: 'Sujan Shrestha',
      hostPhone: '+977 9800000001',
      title: 'Need 2 players for 5-a-side',
      venue: 'Kick Off Futsal',
      areaId: b.id,
      areaName: b.name,
      lat: 27.6902,
      lng: 85.3431,
      date: dateAfter(1),
      startTime: '18:00',
      endTime: '19:00',
      playersNeeded: 2,
      skillLevel: 'Intermediate',
      feePerPlayer: 300,
      notes: 'Bibs and water are provided. Please bring futsal shoes.',
      status: 'open',
      createdAt: isoAfter(-8),
    },
    {
      id: 'seed-listing-2',
      hostId: 'seed-host-2',
      hostName: 'Rabin Maharjan',
      hostPhone: '+977 9800000002',
      title: 'Friendly 5-a-side, all levels welcome',
      venue: "Striker's Futsal",
      areaId: k.id,
      areaName: k.name,
      lat: 27.6798,
      lng: 85.3505,
      date: dateAfter(1),
      startTime: '19:30',
      endTime: '20:30',
      playersNeeded: 4,
      skillLevel: 'Any',
      feePerPlayer: 250,
      notes: 'Casual game. We split the court cost equally.',
      status: 'open',
      createdAt: isoAfter(-7),
    },
    {
      id: 'seed-listing-3',
      hostId: 'seed-host-3',
      hostName: 'Anisha Gurung',
      hostPhone: '+977 9800000003',
      title: 'Morning game before work',
      venue: 'The Pitch Futsal',
      areaId: l.id,
      areaName: l.name,
      lat: 27.6685,
      lng: 85.3255,
      date: dateAfter(2),
      startTime: '07:00',
      endTime: '08:00',
      playersNeeded: 3,
      skillLevel: 'Beginner',
      feePerPlayer: 200,
      notes: 'Girls and beginners are welcome. We play for fun.',
      status: 'open',
      createdAt: isoAfter(-6),
    },
    {
      id: 'seed-listing-4',
      hostId: 'seed-host-4',
      hostName: 'Bikash Tamang',
      hostPhone: '+977 9800000004',
      title: 'Fast 6-a-side at Golazo Arena',
      venue: 'Golazo Arena',
      areaId: t.id,
      areaName: t.name,
      lat: 27.7162,
      lng: 85.3135,
      date: dateAfter(2),
      startTime: '20:00',
      endTime: '21:00',
      playersNeeded: 2,
      skillLevel: 'Advanced',
      feePerPlayer: 350,
      notes: 'High tempo game. We play every Saturday night.',
      status: 'open',
      createdAt: isoAfter(-5),
    },
    {
      id: 'seed-listing-5',
      hostId: 'seed-host-5',
      hostName: 'Sneha Rai',
      hostPhone: '+977 9800000005',
      title: 'Free community game',
      venue: 'Nepal Futsal Park',
      areaId: s.id,
      areaName: s.name,
      lat: 27.6582,
      lng: 85.3225,
      date: dateAfter(3),
      startTime: '17:00',
      endTime: '18:00',
      playersNeeded: 6,
      skillLevel: 'Any',
      feePerPlayer: 0,
      notes: 'Free game. Just come in sports shoes.',
      status: 'open',
      createdAt: isoAfter(-4),
    },
    {
      id: 'seed-listing-6',
      hostId: 'seed-host-6',
      hostName: 'Kiran Thapa',
      hostPhone: '+977 9800000006',
      title: 'Weekend game in Bhaktapur',
      venue: 'Bhaktapur Sports Center',
      areaId: bh.id,
      areaName: bh.name,
      lat: 27.6722,
      lng: 85.428,
      date: dateAfter(4),
      startTime: '16:00',
      endTime: '17:00',
      playersNeeded: 3,
      skillLevel: 'Intermediate',
      feePerPlayer: 150,
      notes: 'Parking is available at the venue.',
      status: 'open',
      createdAt: isoAfter(-3),
    },
  ];

  const requests = [
    {
      id: 'seed-req-1',
      listingId: 'seed-listing-1',
      userId: 'seed-player-1',
      name: 'Nirajan K.C.',
      phone: '+977 9800000011',
      message: 'I play defense. See you there!',
      status: 'accepted',
      createdAt: isoAfter(-5),
      updatedAt: isoAfter(-4),
    },
    {
      id: 'seed-req-2',
      listingId: 'seed-listing-3',
      userId: 'seed-player-2',
      name: 'Prakriti Joshi',
      phone: '+977 9800000012',
      message: 'Beginner here. Happy to join.',
      status: 'accepted',
      createdAt: isoAfter(-4),
      updatedAt: isoAfter(-3),
    },
    {
      id: 'seed-req-3',
      listingId: 'seed-listing-5',
      userId: 'seed-player-3',
      name: 'Dipesh Lama',
      phone: '+977 9800000013',
      message: 'Count me in.',
      status: 'accepted',
      createdAt: isoAfter(-3),
      updatedAt: isoAfter(-2),
    },
    {
      id: 'seed-req-4',
      listingId: 'seed-listing-5',
      userId: 'seed-player-4',
      name: 'Samir Bhandari',
      phone: '+977 9800000014',
      message: 'I can bring a friend next time.',
      status: 'accepted',
      createdAt: isoAfter(-2),
      updatedAt: isoAfter(-1),
    },
  ];

  return { listings, requests };
}

function save(db) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}

function load() {
  try {
    const db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (Array.isArray(db.listings) && Array.isArray(db.requests)) {
      return db;
    }
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.warn('Could not read data file, creating a new one:', err.message);
    }
  }
  const db = seed();
  save(db);
  return db;
}

module.exports = { load, save, DATA_FILE };
