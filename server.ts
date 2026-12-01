import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  db,
  hashPassword,
  mapDonationRow,
  mapOrgRow,
  mapUserRow,
  seedDemoData,
  verifyPassword,
} from './server/db.ts';
import {
  DONATION_STATUSES,
  FOOD_CATEGORIES,
  ORGANISATION_TYPES,
  type AvailabilityStatus,
  type DonationEvent,
  type DonationStatus,
  type FoodCategory,
  type ImpactStatsBreakdown,
  type Organisation,
  type OrganisationType,
  type UserRole,
} from './src/types.ts';
import {
  lookupFallbackIndianCity,
  recommendOrganisations,
} from './src/utils/geo.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const VALID_FOOD_CATEGORIES = new Set<string>(FOOD_CATEGORIES);
const VALID_ORG_TYPES = new Set<string>(ORGANISATION_TYPES);
const VALID_STATUSES = new Set<string>(DONATION_STATUSES);
const VALID_AVAILABILITIES = new Set<string>(['Available', 'Limited Capacity', 'Unavailable']);

interface TokenPayload {
  uid: number;
  role: UserRole;
  exp: number;
}

function signToken(userId: number, role: UserRole): string {
  const payload: TokenPayload = {
    uid: userId,
    role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.uid || !parsed.role || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  authUser?: ReturnType<typeof mapUserRow>;
}

function extractAuthUser(req: AuthedRequest): ReturnType<typeof mapUserRow> | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload) return null;
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.uid) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  return mapUserRow(row);
}

function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  req.authUser = extractAuthUser(req) || undefined;
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const user = extractAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.authUser = user;
  next();
}

function requireRole(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.authUser.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}

function cleanStr(val: unknown, maxLen = 300): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/[\s\-+()]/g, '');
  return digits.length >= 10 && digits.length <= 15 && /^\d+$/.test(digits);
}

function isValidPincode(pin: string): boolean {
  return /^\d{6}$/.test(pin.trim());
}

function generateUniqueDonationCode(): string {
  const year = new Date().getFullYear();
  for (let i = 0; i < 8; i++) {
    const rand = crypto.randomInt(1000, 9999);
    const code = `AFR-${year}-${rand}`;
    const existing = db.prepare('SELECT id FROM donations WHERE donation_code = ?').get(code);
    if (!existing) return code;
  }
  return `AFR-${year}-${Date.now().toString().slice(-5)}`;
}

function generateUniqueOrgCode(): string {
  for (let i = 0; i < 8; i++) {
    const rand = crypto.randomInt(1000, 9999);
    const code = `ORG-${rand}`;
    const existing = db.prepare('SELECT id FROM organisations WHERE org_code = ?').get(code);
    if (!existing) return code;
  }
  return `ORG-${Date.now().toString().slice(-5)}`;
}

async function geocodeIndianLocation(params: {
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
}): Promise<{ latitude: number; longitude: number; source: 'nominatim' | 'fallback'; displayName?: string } | null> {
  const parts = [params.address, params.city, params.state, params.pincode, 'India']
    .map((p) => (p || '').trim())
    .filter(Boolean);
  const query = parts.join(', ');

  if (query && query !== 'India') {
    try {
      const url = new URL('https://nominatim.openstreetmap.org/search');
      url.searchParams.set('q', query);
      url.searchParams.set('format', 'jsonv2');
      url.searchParams.set('limit', '1');
      url.searchParams.set('countrycodes', 'in');

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const resp = await fetch(url.toString(), {
        headers: {
          'User-Agent': 'AIFoodRescue/1.0 (civic-sustainability-app)',
          'Accept-Language': 'en',
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (resp.ok) {
        const data = (await resp.json()) as Array<{ lat: string; lon: string; display_name?: string }>;
        if (Array.isArray(data) && data.length > 0) {
          const lat = Number(data[0].lat);
          const lon = Number(data[0].lon);
          if (Number.isFinite(lat) && Number.isFinite(lon)) {
            return {
              latitude: Math.round(lat * 10000) / 10000,
              longitude: Math.round(lon * 10000) / 10000,
              source: 'nominatim',
              displayName: data[0].display_name,
            };
          }
        }
      }
    } catch {
      // Fall through to deterministic Indian city / PIN directory
    }
  }

  const fallback = lookupFallbackIndianCity(params.city, params.pincode);
  if (fallback) {
    return {
      latitude: fallback.latitude,
      longitude: fallback.longitude,
      source: 'fallback',
      displayName: `${fallback.city}, ${fallback.state}, India`,
    };
  }
  return null;
}

function getAllOrganisations(): Organisation[] {
  const rows = db.prepare('SELECT * FROM organisations ORDER BY id ASC').all() as Record<
    string,
    unknown
  >[];
  return rows.map(mapOrgRow);
}

function sanitizeDonationForViewer(
  donation: ReturnType<typeof mapDonationRow>,
  viewer?: ReturnType<typeof mapUserRow>
) {
  const isPrivileged =
    viewer &&
    (viewer.role === 'admin' ||
      viewer.role === 'recipient' ||
      (viewer.role === 'donor' && viewer.id === donation.donorUserId));

  if (isPrivileged) {
    return donation;
  }

  return {
    ...donation,
    phone: 'Sign in as a verified Recipient Organisation to view direct phone',
    email: 'Sign in as a verified Recipient Organisation to view direct email',
  };
}

function computeImpactBreakdown(rows: Record<string, unknown>[], orgRows: Record<string, unknown>[]): ImpactStatsBreakdown {
  let totalRescuedKg = 0;
  let totalPledgedKg = 0;
  let completedDonations = 0;
  let activeDonations = 0;

  for (const r of rows) {
    const qty = Number(r.quantity_kg || 0);
    const status = String(r.status);
    totalPledgedKg += qty;
    if (status === 'Completed' || status === 'Collected') {
      totalRescuedKg += qty;
    }
    if (status === 'Completed') {
      completedDonations += 1;
    }
    if (
      status === 'Available' ||
      status === 'Interest Received' ||
      status === 'Accepted' ||
      status === 'Pickup Scheduled' ||
      status === 'Collected'
    ) {
      activeDonations += 1;
    }
  }

  const verifiedOrgs = orgRows.filter((o) => Number(o.verified) === 1).length;
  return {
    totalDonations: rows.length,
    totalRescuedKg: Math.round(totalRescuedKg * 10) / 10,
    totalPledgedKg: Math.round(totalPledgedKg * 10) / 10,
    completedDonations,
    activeDonations,
    participatingOrgs: orgRows.length,
    verifiedOrgs,
  };
}

const app = express();
app.use(express.json({ limit: '1mb' }));

// --- Health ---
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', database: 'sqlite', timestamp: new Date().toISOString() });
});

// --- Auth & Admin Bootstrap ---
app.get('/api/auth/admin-status', (_req, res) => {
  const adminCount = (
    db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number }
  ).c;
  const envPasscodeConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  res.json({
    hasAdmin: adminCount > 0,
    envPasscodeConfigured,
  });
});

app.post('/api/auth/claim-admin', (req, res) => {
  const adminCount = (
    db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number }
  ).c;
  if (adminCount > 0) {
    res.status(403).json({ error: 'An administrator account already exists. Please sign in.' });
    return;
  }

  const name = cleanStr(req.body?.name, 100);
  const email = cleanStr(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const phone = cleanStr(req.body?.phone, 24);

  if (!name || !isValidEmail(email) || password.length < 8) {
    res.status(400).json({
      error: 'Provide a valid name, email address, and a password of at least 8 characters.',
    });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const now = new Date().toISOString();
  const hash = hashPassword(password);
  const result = db
    .prepare(
      'INSERT INTO users (name, email, phone, password_hash, role, organisation_id, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?)'
    )
    .run(name, email, phone, hash, 'admin', now);

  const userRow = db
    .prepare('SELECT * FROM users WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as Record<string, unknown>;
  const user = mapUserRow(userRow);
  const token = signToken(user.id, user.role);
  res.status(201).json({ token, user });
});

app.post('/api/auth/register', async (req, res) => {
  const role = req.body?.role as UserRole;
  if (role !== 'donor' && role !== 'recipient') {
    res.status(400).json({ error: 'Registration role must be donor or recipient.' });
    return;
  }

  const name = cleanStr(req.body?.name, 120);
  const email = cleanStr(req.body?.email, 160).toLowerCase();
  const phone = cleanStr(req.body?.phone, 24);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!name || !isValidEmail(email) || !isValidPhone(phone) || password.length < 6) {
    res.status(400).json({
      error: 'Please enter a valid name, email, 10+ digit phone number, and password (min 6 characters).',
    });
    return;
  }

  const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existingUser) {
    res.status(409).json({ error: 'An account with this email is already registered.' });
    return;
  }

  const now = new Date().toISOString();
  const passwordHash = hashPassword(password);

  if (role === 'donor') {
    const resInsert = db
      .prepare(
        'INSERT INTO users (name, email, phone, password_hash, role, organisation_id, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?)'
      )
      .run(name, email, phone, passwordHash, 'donor', now);
    const userRow = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(Number(resInsert.lastInsertRowid)) as Record<string, unknown>;
    const user = mapUserRow(userRow);
    const token = signToken(user.id, user.role);
    res.status(201).json({ token, user, organisation: null });
    return;
  }

  // Recipient Organisation registration
  const orgName = cleanStr(req.body?.orgName, 160);
  const orgType = cleanStr(req.body?.orgType, 80) as OrganisationType;
  const address = cleanStr(req.body?.address, 260);
  const city = cleanStr(req.body?.city, 80);
  const state = cleanStr(req.body?.state, 80);
  const pincode = cleanStr(req.body?.pincode, 12);
  const capacityKg = Number(req.body?.capacityKg);
  const acceptedCategoriesRaw = Array.isArray(req.body?.acceptedCategories)
    ? req.body.acceptedCategories
    : [];
  const acceptedCategories = acceptedCategoriesRaw.filter(
    (c: unknown): c is FoodCategory => typeof c === 'string' && VALID_FOOD_CATEGORIES.has(c)
  );
  const notes = cleanStr(req.body?.notes, 400);

  if (
    !orgName ||
    !VALID_ORG_TYPES.has(orgType) ||
    !address ||
    !city ||
    !state ||
    !isValidPincode(pincode) ||
    !Number.isFinite(capacityKg) ||
    capacityKg <= 0 ||
    acceptedCategories.length === 0
  ) {
    res.status(400).json({
      error:
        'Please complete all organisation details, a valid 6-digit PIN code, positive capacity (kg), and at least one accepted food category.',
    });
    return;
  }

  let lat = Number(req.body?.latitude);
  let lng = Number(req.body?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat === 0 || lng === 0) {
    const geo = await geocodeIndianLocation({ address, city, state, pincode });
    if (!geo) {
      res.status(400).json({
        error: 'Could not resolve coordinates for that city/PIN code. Please provide latitude and longitude.',
      });
      return;
    }
    lat = geo.latitude;
    lng = geo.longitude;
  }

  const userRes = db
    .prepare(
      'INSERT INTO users (name, email, phone, password_hash, role, organisation_id, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?)'
    )
    .run(name, email, phone, passwordHash, 'recipient', now);
  const userId = Number(userRes.lastInsertRowid);

  const orgCode = generateUniqueOrgCode();
  const orgRes = db
    .prepare(`
      INSERT INTO organisations (
        org_code, name, org_type, address, city, state, pincode,
        latitude, longitude, contact_person, phone, email,
        accepted_categories_json, capacity_kg, availability_status,
        verified, is_demo, notes, owner_user_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Available', 0, 0, ?, ?, ?)
    `)
    .run(
      orgCode,
      orgName,
      orgType,
      address,
      city,
      state,
      pincode,
      lat,
      lng,
      name,
      phone,
      email,
      JSON.stringify(acceptedCategories),
      capacityKg,
      notes,
      userId,
      now
    );

  const orgId = Number(orgRes.lastInsertRowid);
  db.prepare('UPDATE users SET organisation_id = ? WHERE id = ?').run(orgId, userId);

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<
    string,
    unknown
  >;
  const orgRow = db.prepare('SELECT * FROM organisations WHERE id = ?').get(orgId) as Record<
    string,
    unknown
  >;

  const user = mapUserRow(userRow);
  const token = signToken(user.id, user.role);
  res.status(201).json({
    token,
    user,
    organisation: mapOrgRow(orgRow),
  });
});

app.post('/api/auth/login', (req, res) => {
  const email = cleanStr(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const passcode = typeof req.body?.adminPasscode === 'string' ? req.body.adminPasscode : '';

  // Optional environment-configured admin passcode login
  if (passcode && process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.length > 0) {
    const envBuf = Buffer.from(process.env.ADMIN_PASSCODE);
    const inputBuf = Buffer.from(passcode);
    if (envBuf.length === inputBuf.length && crypto.timingSafeEqual(envBuf, inputBuf)) {
      let adminRow = db.prepare("SELECT * FROM users WHERE role = 'admin' LIMIT 1").get() as
        | Record<string, unknown>
        | undefined;
      if (!adminRow) {
        const now = new Date().toISOString();
        const ins = db
          .prepare(
            'INSERT INTO users (name, email, phone, password_hash, role, organisation_id, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?)'
          )
          .run('Platform Administrator', 'admin@aifoodrescue.local', '', hashPassword(passcode), 'admin', now);
        adminRow = db
          .prepare('SELECT * FROM users WHERE id = ?')
          .get(Number(ins.lastInsertRowid)) as Record<string, unknown>;
      }
      const user = mapUserRow(adminRow);
      const token = signToken(user.id, user.role);
      res.json({ token, user, organisation: null });
      return;
    }
    res.status(401).json({ error: 'Invalid administrator passcode.' });
    return;
  }

  if (!isValidEmail(email) || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as
    | Record<string, unknown>
    | undefined;
  if (!userRow || !verifyPassword(password, String(userRow.password_hash))) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const user = mapUserRow(userRow);
  const token = signToken(user.id, user.role);
  let organisation: Organisation | null = null;
  if (user.organisationId) {
    const orgRow = db
      .prepare('SELECT * FROM organisations WHERE id = ?')
      .get(user.organisationId) as Record<string, unknown> | undefined;
    if (orgRow) organisation = mapOrgRow(orgRow);
  }
  res.json({ token, user, organisation });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  let organisation: Organisation | null = null;
  if (user.organisationId) {
    const orgRow = db
      .prepare('SELECT * FROM organisations WHERE id = ?')
      .get(user.organisationId) as Record<string, unknown> | undefined;
    if (orgRow) organisation = mapOrgRow(orgRow);
  }
  res.json({ user, organisation });
});

// --- Geocoding ---
app.get('/api/geocode/search', async (req, res) => {
  const address = cleanStr(req.query.q, 240);
  const city = cleanStr(req.query.city, 80);
  const state = cleanStr(req.query.state, 80);
  const pincode = cleanStr(req.query.pincode, 12);

  const result = await geocodeIndianLocation({ address, city, state, pincode });
  if (!result) {
    res.status(404).json({
      error: 'Could not locate that address automatically. Please choose a city preset or enter coordinates manually.',
    });
    return;
  }
  res.json(result);
});

app.get('/api/geocode/reverse', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    res.status(400).json({ error: 'Valid lat and lng query parameters are required.' });
    return;
  }

  try {
    const url = new URL('https://nominatim.openstreetmap.org/reverse');
    url.searchParams.set('lat', String(lat));
    url.searchParams.set('lon', String(lng));
    url.searchParams.set('format', 'jsonv2');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'AIFoodRescue/1.0 (civic-sustainability-app)',
        'Accept-Language': 'en',
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (resp.ok) {
      const data = (await resp.json()) as {
        display_name?: string;
        address?: Record<string, string>;
      };
      const addr = data.address || {};
      res.json({
        latitude: Math.round(lat * 10000) / 10000,
        longitude: Math.round(lng * 10000) / 10000,
        address: [addr.road, addr.suburb || addr.neighbourhood].filter(Boolean).join(', ') || data.display_name || '',
        city: addr.city || addr.town || addr.village || addr.state_district || '',
        state: addr.state || '',
        pincode: addr.postcode || '',
        source: 'nominatim',
      });
      return;
    }
  } catch {
    // Fallback below
  }

  res.json({
    latitude: Math.round(lat * 10000) / 10000,
    longitude: Math.round(lng * 10000) / 10000,
    address: '',
    city: '',
    state: '',
    pincode: '',
    source: 'coordinates-only',
  });
});

// --- Organisations & Smart Matching ---
app.get('/api/organisations', (req, res) => {
  const city = cleanStr(req.query.city, 80).toLowerCase();
  const orgType = cleanStr(req.query.type, 80);
  const category = cleanStr(req.query.category, 80);
  const search = cleanStr(req.query.search, 120).toLowerCase();
  const verifiedOnly = req.query.verified === 'true';
  const excludeDemo = req.query.includeDemo === 'false';

  let orgs = getAllOrganisations();
  if (city) {
    orgs = orgs.filter((o) => o.city.toLowerCase().includes(city));
  }
  if (orgType && VALID_ORG_TYPES.has(orgType)) {
    orgs = orgs.filter((o) => o.orgType === orgType);
  }
  if (category && VALID_FOOD_CATEGORIES.has(category)) {
    orgs = orgs.filter((o) => o.acceptedCategories.includes(category as FoodCategory));
  }
  if (verifiedOnly) {
    orgs = orgs.filter((o) => o.verified);
  }
  if (excludeDemo) {
    orgs = orgs.filter((o) => !o.isDemo);
  }
  if (search) {
    orgs = orgs.filter(
      (o) =>
        o.name.toLowerCase().includes(search) ||
        o.city.toLowerCase().includes(search) ||
        o.state.toLowerCase().includes(search) ||
        o.address.toLowerCase().includes(search) ||
        o.pincode.includes(search)
    );
  }

  res.json({ organisations: orgs });
});

app.get('/api/organisations/match', (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const category = cleanStr(req.query.category, 80) as FoodCategory | '';
  const quantityKg = Number(req.query.quantityKg || 0);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    res.status(400).json({ error: 'Valid latitude (lat) and longitude (lng) are required.' });
    return;
  }
  if (category && !VALID_FOOD_CATEGORIES.has(category)) {
    res.status(400).json({ error: 'Invalid food category filter.' });
    return;
  }

  const orgs = getAllOrganisations();
  const buckets = recommendOrganisations(orgs, lat, lng, category, quantityKg);
  res.json(buckets);
});

app.post('/api/organisations', requireAuth, async (req: AuthedRequest, res) => {
  const user = req.authUser!;
  if (user.role !== 'admin' && user.role !== 'recipient') {
    res.status(403).json({ error: 'Only administrators or recipient organisations can add organisation records.' });
    return;
  }

  const name = cleanStr(req.body?.name, 160);
  const orgType = cleanStr(req.body?.orgType, 80) as OrganisationType;
  const address = cleanStr(req.body?.address, 260);
  const city = cleanStr(req.body?.city, 80);
  const state = cleanStr(req.body?.state, 80);
  const pincode = cleanStr(req.body?.pincode, 12);
  const contactPerson = cleanStr(req.body?.contactPerson, 120);
  const phone = cleanStr(req.body?.phone, 24);
  const email = cleanStr(req.body?.email, 160).toLowerCase();
  const capacityKg = Number(req.body?.capacityKg);
  const availabilityStatus = (cleanStr(req.body?.availabilityStatus, 40) || 'Available') as AvailabilityStatus;
  const acceptedCategories = (Array.isArray(req.body?.acceptedCategories) ? req.body.acceptedCategories : []).filter(
    (c: unknown): c is FoodCategory => typeof c === 'string' && VALID_FOOD_CATEGORIES.has(c)
  );
  const notes = cleanStr(req.body?.notes, 400);

  if (
    !name ||
    !VALID_ORG_TYPES.has(orgType) ||
    !address ||
    !city ||
    !state ||
    !isValidPincode(pincode) ||
    !contactPerson ||
    !isValidPhone(phone) ||
    !isValidEmail(email) ||
    !Number.isFinite(capacityKg) ||
    capacityKg <= 0 ||
    !VALID_AVAILABILITIES.has(availabilityStatus) ||
    acceptedCategories.length === 0
  ) {
    res.status(400).json({ error: 'Please complete all required organisation fields with valid values.' });
    return;
  }

  let lat = Number(req.body?.latitude);
  let lng = Number(req.body?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat === 0 || lng === 0) {
    const geo = await geocodeIndianLocation({ address, city, state, pincode });
    if (!geo) {
      res.status(400).json({ error: 'Unable to resolve coordinates. Please provide latitude and longitude.' });
      return;
    }
    lat = geo.latitude;
    lng = geo.longitude;
  }

  const verified = user.role === 'admin' && req.body?.verified !== false ? 1 : 0;
  const orgCode = generateUniqueOrgCode();
  const now = new Date().toISOString();

  const ins = db
    .prepare(`
      INSERT INTO organisations (
        org_code, name, org_type, address, city, state, pincode,
        latitude, longitude, contact_person, phone, email,
        accepted_categories_json, capacity_kg, availability_status,
        verified, is_demo, notes, owner_user_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
    `)
    .run(
      orgCode,
      name,
      orgType,
      address,
      city,
      state,
      pincode,
      lat,
      lng,
      contactPerson,
      phone,
      email,
      JSON.stringify(acceptedCategories),
      capacityKg,
      availabilityStatus,
      verified,
      notes,
      user.role === 'recipient' ? user.id : null,
      now
    );

  const createdId = Number(ins.lastInsertRowid);
  if (user.role === 'recipient' && !user.organisationId) {
    db.prepare('UPDATE users SET organisation_id = ? WHERE id = ?').run(createdId, user.id);
  }

  const row = db.prepare('SELECT * FROM organisations WHERE id = ?').get(createdId) as Record<string, unknown>;
  res.status(201).json({ organisation: mapOrgRow(row) });
});

app.patch('/api/organisations/:id', requireAuth, (req: AuthedRequest, res) => {
  const orgId = Number(req.params.id);
  const existingRow = db.prepare('SELECT * FROM organisations WHERE id = ?').get(orgId) as
    | Record<string, unknown>
    | undefined;
  if (!existingRow) {
    res.status(404).json({ error: 'Organisation not found.' });
    return;
  }

  const user = req.authUser!;
  const isOwner = user.role === 'recipient' && user.organisationId === orgId;
  if (user.role !== 'admin' && !isOwner) {
    res.status(403).json({ error: 'You do not have permission to edit this organisation.' });
    return;
  }

  const current = mapOrgRow(existingRow);
  const name = req.body?.name !== undefined ? cleanStr(req.body.name, 160) : current.name;
  const orgType =
    req.body?.orgType !== undefined && VALID_ORG_TYPES.has(String(req.body.orgType))
      ? (req.body.orgType as OrganisationType)
      : current.orgType;
  const address = req.body?.address !== undefined ? cleanStr(req.body.address, 260) : current.address;
  const city = req.body?.city !== undefined ? cleanStr(req.body.city, 80) : current.city;
  const state = req.body?.state !== undefined ? cleanStr(req.body.state, 80) : current.state;
  const pincode =
    req.body?.pincode !== undefined && isValidPincode(String(req.body.pincode))
      ? cleanStr(req.body.pincode, 12)
      : current.pincode;
  const latitude =
    req.body?.latitude !== undefined && Number.isFinite(Number(req.body.latitude))
      ? Number(req.body.latitude)
      : current.latitude;
  const longitude =
    req.body?.longitude !== undefined && Number.isFinite(Number(req.body.longitude))
      ? Number(req.body.longitude)
      : current.longitude;
  const contactPerson =
    req.body?.contactPerson !== undefined ? cleanStr(req.body.contactPerson, 120) : current.contactPerson;
  const phone =
    req.body?.phone !== undefined && isValidPhone(String(req.body.phone))
      ? cleanStr(req.body.phone, 24)
      : current.phone;
  const email =
    req.body?.email !== undefined && isValidEmail(String(req.body.email))
      ? cleanStr(req.body.email, 160).toLowerCase()
      : current.email;
  const capacityKg =
    req.body?.capacityKg !== undefined && Number(req.body.capacityKg) > 0
      ? Number(req.body.capacityKg)
      : current.capacityKg;
  const availabilityStatus =
    req.body?.availabilityStatus !== undefined && VALID_AVAILABILITIES.has(String(req.body.availabilityStatus))
      ? (req.body.availabilityStatus as AvailabilityStatus)
      : current.availabilityStatus;
  const acceptedCategories = Array.isArray(req.body?.acceptedCategories)
    ? req.body.acceptedCategories.filter(
        (c: unknown): c is FoodCategory => typeof c === 'string' && VALID_FOOD_CATEGORIES.has(c)
      )
    : current.acceptedCategories;
  const notes = req.body?.notes !== undefined ? cleanStr(req.body.notes, 400) : current.notes;

  // Only admins can toggle verification
  const verified =
    user.role === 'admin' && typeof req.body?.verified === 'boolean'
      ? req.body.verified
        ? 1
        : 0
      : current.verified
        ? 1
        : 0;

  db.prepare(`
    UPDATE organisations SET
      name = ?, org_type = ?, address = ?, city = ?, state = ?, pincode = ?,
      latitude = ?, longitude = ?, contact_person = ?, phone = ?, email = ?,
      accepted_categories_json = ?, capacity_kg = ?, availability_status = ?,
      verified = ?, notes = ?
    WHERE id = ?
  `).run(
    name,
    orgType,
    address,
    city,
    state,
    pincode,
    latitude,
    longitude,
    contactPerson,
    phone,
    email,
    JSON.stringify(acceptedCategories.length > 0 ? acceptedCategories : current.acceptedCategories),
    capacityKg,
    availabilityStatus,
    verified,
    notes,
    orgId
  );

  const updatedRow = db.prepare('SELECT * FROM organisations WHERE id = ?').get(orgId) as Record<
    string,
    unknown
  >;
  res.json({ organisation: mapOrgRow(updatedRow) });
});

app.delete('/api/organisations/:id', requireAuth, requireRole('admin'), (req, res) => {
  const orgId = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM organisations WHERE id = ?').get(orgId);
  if (!existing) {
    res.status(404).json({ error: 'Organisation not found.' });
    return;
  }
  db.prepare('UPDATE users SET organisation_id = NULL WHERE organisation_id = ?').run(orgId);
  db.prepare('UPDATE donations SET claimed_by_org_id = NULL WHERE claimed_by_org_id = ?').run(orgId);
  db.prepare('DELETE FROM organisations WHERE id = ?').run(orgId);
  res.json({ deleted: true, id: orgId });
});

// --- Donations & Status Tracking ---
app.get('/api/donations', optionalAuth, (req: AuthedRequest, res) => {
  const status = cleanStr(req.query.status, 40);
  const category = cleanStr(req.query.category, 80);
  const city = cleanStr(req.query.city, 80).toLowerCase();
  const minQty = Number(req.query.minQty || 0);
  const maxQty = Number(req.query.maxQty || 0);
  const search = cleanStr(req.query.search, 120).toLowerCase();
  const mineOnly = req.query.mine === 'true';

  const rows = db
    .prepare(`
      SELECT d.*, o.name as claimed_org_name
      FROM donations d
      LEFT JOIN organisations o ON d.claimed_by_org_id = o.id
      ORDER BY d.id DESC
    `)
    .all() as Record<string, unknown>[];

  let donations = rows.map((r) =>
    mapDonationRow(r, r.claimed_org_name ? String(r.claimed_org_name) : null)
  );

  if (mineOnly && req.authUser) {
    if (req.authUser.role === 'donor') {
      donations = donations.filter((d) => d.donorUserId === req.authUser!.id);
    } else if (req.authUser.role === 'recipient' && req.authUser.organisationId) {
      const orgId = req.authUser.organisationId;
      donations = donations.filter(
        (d) => d.claimedByOrgId === orgId || d.interestedOrgIds.includes(orgId)
      );
    }
  }

  if (status && VALID_STATUSES.has(status)) {
    donations = donations.filter((d) => d.status === status);
  }
  if (category && VALID_FOOD_CATEGORIES.has(category)) {
    donations = donations.filter((d) => d.foodCategory === category);
  }
  if (city) {
    donations = donations.filter(
      (d) => d.city.toLowerCase().includes(city) || d.state.toLowerCase().includes(city)
    );
  }
  if (minQty > 0) {
    donations = donations.filter((d) => d.quantityKg >= minQty);
  }
  if (maxQty > 0) {
    donations = donations.filter((d) => d.quantityKg <= maxQty);
  }
  if (search) {
    donations = donations.filter(
      (d) =>
        d.donationCode.toLowerCase().includes(search) ||
        d.foodName.toLowerCase().includes(search) ||
        d.donorName.toLowerCase().includes(search) ||
        d.city.toLowerCase().includes(search) ||
        d.pickupAddress.toLowerCase().includes(search) ||
        d.pincode.includes(search)
    );
  }

  res.json({
    donations: donations.map((d) => sanitizeDonationForViewer(d, req.authUser)),
  });
});

app.get('/api/donations/:idOrCode', optionalAuth, (req: AuthedRequest, res) => {
  const param = cleanStr(req.params.idOrCode, 60);
  const isNumeric = /^\d+$/.test(param);

  const row = db
    .prepare(`
      SELECT d.*, o.name as claimed_org_name
      FROM donations d
      LEFT JOIN organisations o ON d.claimed_by_org_id = o.id
      WHERE ${isNumeric ? 'd.id = ?' : 'UPPER(d.donation_code) = UPPER(?)'}
    `)
    .get(isNumeric ? Number(param) : param) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Donation record not found. Check the Donation ID.' });
    return;
  }

  const eventRows = db
    .prepare('SELECT * FROM donation_events WHERE donation_id = ? ORDER BY id ASC')
    .all(Number(row.id)) as Record<string, unknown>[];

  const events: DonationEvent[] = eventRows.map((ev) => ({
    id: Number(ev.id),
    donationId: Number(ev.donation_id),
    status: String(ev.status) as DonationStatus,
    actorName: String(ev.actor_name),
    actorRole: String(ev.actor_role),
    note: String(ev.note || ''),
    createdAt: String(ev.created_at),
  }));

  const donation = mapDonationRow(
    row,
    row.claimed_org_name ? String(row.claimed_org_name) : null,
    events
  );
  const recommendations = recommendOrganisations(
    getAllOrganisations(),
    donation.latitude,
    donation.longitude,
    donation.foodCategory,
    donation.quantityKg
  );

  res.json({
    donation: sanitizeDonationForViewer(donation, req.authUser),
    recommendations,
  });
});

app.post('/api/donations', optionalAuth, async (req: AuthedRequest, res) => {
  const donorName = cleanStr(req.body?.donorName, 160);
  const contactPerson = cleanStr(req.body?.contactPerson, 120);
  const phone = cleanStr(req.body?.phone, 24);
  const email = cleanStr(req.body?.email, 160).toLowerCase();
  const foodName = cleanStr(req.body?.foodName, 160);
  const foodCategory = cleanStr(req.body?.foodCategory, 80) as FoodCategory;
  const foodDescription = cleanStr(req.body?.foodDescription, 600);
  const quantityKg = Number(req.body?.quantityKg);
  const preparedAt = cleanStr(req.body?.preparedAt, 60);
  const bestBefore = cleanStr(req.body?.bestBefore, 60);
  const storageConditions = cleanStr(req.body?.storageConditions, 240);
  const pickupAddress = cleanStr(req.body?.pickupAddress, 280);
  const city = cleanStr(req.body?.city, 80);
  const state = cleanStr(req.body?.state, 80);
  const pincode = cleanStr(req.body?.pincode, 12);
  const pickupAvailability = cleanStr(req.body?.pickupAvailability, 160);

  if (
    !donorName ||
    !contactPerson ||
    !isValidPhone(phone) ||
    !isValidEmail(email) ||
    !foodName ||
    !VALID_FOOD_CATEGORIES.has(foodCategory) ||
    !foodDescription ||
    !Number.isFinite(quantityKg) ||
    quantityKg <= 0 ||
    quantityKg > 25000 ||
    !preparedAt ||
    !bestBefore ||
    !storageConditions ||
    !pickupAddress ||
    !city ||
    !state ||
    !isValidPincode(pincode) ||
    !pickupAvailability
  ) {
    res.status(400).json({
      error:
        'Please fill in all mandatory fields with valid contact details, a positive quantity in kg, and a 6-digit PIN code.',
    });
    return;
  }

  const prepDate = new Date(preparedAt);
  const bestBeforeDate = new Date(bestBefore);
  if (Number.isNaN(prepDate.getTime()) || Number.isNaN(bestBeforeDate.getTime())) {
    res.status(400).json({ error: 'Invalid preparation or best-before date and time.' });
    return;
  }
  if (bestBeforeDate.getTime() <= prepDate.getTime()) {
    res.status(400).json({ error: 'Best-before deadline must be later than the preparation time.' });
    return;
  }

  let lat = Number(req.body?.latitude);
  let lng = Number(req.body?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat === 0 || lng === 0) {
    const geo = await geocodeIndianLocation({ address: pickupAddress, city, state, pincode });
    if (!geo) {
      res.status(400).json({
        error:
          'Unable to detect coordinates for the pickup address. Please select a city preset, allow location detection, or enter coordinates.',
      });
      return;
    }
    lat = geo.latitude;
    lng = geo.longitude;
  }

  const donationCode = generateUniqueDonationCode();
  const now = new Date().toISOString();
  const donorUserId = req.authUser?.id ?? null;

  const ins = db
    .prepare(`
      INSERT INTO donations (
        donation_code, donor_user_id, donor_name, contact_person, phone, email,
        food_name, food_category, food_description, quantity_kg,
        prepared_at, best_before, storage_conditions,
        pickup_address, city, state, pincode, pickup_availability,
        latitude, longitude, status, claimed_by_org_id, interested_org_ids_json,
        is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Available', NULL, '[]', 0, ?, ?)
    `)
    .run(
      donationCode,
      donorUserId,
      donorName,
      contactPerson,
      phone,
      email,
      foodName,
      foodCategory,
      foodDescription,
      quantityKg,
      preparedAt,
      bestBefore,
      storageConditions,
      pickupAddress,
      city,
      state,
      pincode,
      pickupAvailability,
      lat,
      lng,
      now,
      now
    );

  const donationId = Number(ins.lastInsertRowid);
  db.prepare(
    'INSERT INTO donation_events (donation_id, status, actor_name, actor_role, note, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(donationId, 'Available', contactPerson, req.authUser?.role || 'donor', 'Donation submitted and listed.', now);

  const createdRow = db.prepare('SELECT * FROM donations WHERE id = ?').get(donationId) as Record<
    string,
    unknown
  >;
  const donation = mapDonationRow(createdRow, null);
  const recommendations = recommendOrganisations(
    getAllOrganisations(),
    lat,
    lng,
    foodCategory,
    quantityKg
  );

  res.status(201).json({ donation, recommendations });
});

app.post(
  '/api/donations/:id/interest',
  requireAuth,
  requireRole('recipient', 'admin'),
  (req: AuthedRequest, res) => {
    const donationId = Number(req.params.id);
    const user = req.authUser!;
    const orgId =
      user.role === 'admin' && req.body?.organisationId
        ? Number(req.body.organisationId)
        : user.organisationId;

    if (!orgId) {
      res.status(400).json({ error: 'No recipient organisation is linked to this account.' });
      return;
    }

    const orgRow = db.prepare('SELECT * FROM organisations WHERE id = ?').get(orgId) as
      | Record<string, unknown>
      | undefined;
    if (!orgRow) {
      res.status(404).json({ error: 'Recipient organisation not found.' });
      return;
    }

    const donationRow = db.prepare('SELECT * FROM donations WHERE id = ?').get(donationId) as
      | Record<string, unknown>
      | undefined;
    if (!donationRow) {
      res.status(404).json({ error: 'Donation not found.' });
      return;
    }

    const currentStatus = String(donationRow.status) as DonationStatus;
    if (currentStatus === 'Completed' || currentStatus === 'Cancelled' || currentStatus === 'Collected') {
      res.status(409).json({ error: `Donation is already ${currentStatus} and cannot receive new interest.` });
      return;
    }

    let interestedIds: number[] = [];
    try {
      interestedIds = JSON.parse(String(donationRow.interested_org_ids_json || '[]'));
    } catch {
      interestedIds = [];
    }

    if (!interestedIds.includes(orgId)) {
      interestedIds.push(orgId);
    }

    const nextStatus: DonationStatus =
      currentStatus === 'Available' ? 'Interest Received' : currentStatus;
    const now = new Date().toISOString();
    const note = cleanStr(req.body?.note, 260) || `${String(orgRow.name)} expressed interest in picking up this food.`;

    db.prepare(
      'UPDATE donations SET interested_org_ids_json = ?, status = ?, updated_at = ? WHERE id = ?'
    ).run(JSON.stringify(interestedIds), nextStatus, now, donationId);

    db.prepare(
      'INSERT INTO donation_events (donation_id, status, actor_name, actor_role, note, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(donationId, nextStatus, String(orgRow.name), user.role, note, now);

    const updated = db
      .prepare(`
        SELECT d.*, o.name as claimed_org_name
        FROM donations d
        LEFT JOIN organisations o ON d.claimed_by_org_id = o.id
        WHERE d.id = ?
      `)
      .get(donationId) as Record<string, unknown>;

    res.json({
      donation: mapDonationRow(
        updated,
        updated.claimed_org_name ? String(updated.claimed_org_name) : null
      ),
    });
  }
);

app.patch('/api/donations/:id/status', requireAuth, (req: AuthedRequest, res) => {
  const donationId = Number(req.params.id);
  const nextStatus = cleanStr(req.body?.status, 40) as DonationStatus;
  const note = cleanStr(req.body?.note, 280);

  if (!VALID_STATUSES.has(nextStatus)) {
    res.status(400).json({ error: 'Invalid donation status.' });
    return;
  }

  const donationRow = db.prepare('SELECT * FROM donations WHERE id = ?').get(donationId) as
    | Record<string, unknown>
    | undefined;
  if (!donationRow) {
    res.status(404).json({ error: 'Donation not found.' });
    return;
  }

  const user = req.authUser!;
  const current = mapDonationRow(donationRow, null);

  let actingOrgId = current.claimedByOrgId;
  let actorName = user.name;

  if (user.role === 'recipient') {
    if (!user.organisationId) {
      res.status(403).json({ error: 'Recipient account has no linked organisation.' });
      return;
    }
    const orgRow = db
      .prepare('SELECT * FROM organisations WHERE id = ?')
      .get(user.organisationId) as Record<string, unknown> | undefined;
    if (!orgRow) {
      res.status(404).json({ error: 'Linked organisation not found.' });
      return;
    }
    actorName = String(orgRow.name);

    // Accepting a donation requires either verified status or admin override
    if (nextStatus === 'Accepted') {
      if (current.claimedByOrgId && current.claimedByOrgId !== user.organisationId) {
        res.status(409).json({ error: 'This donation has already been accepted by another organisation.' });
        return;
      }
      if (Number(orgRow.verified) !== 1) {
        res.status(403).json({
          error:
            'Only verified recipient organisations can formally accept donations. You may Express Interest while awaiting admin verification.',
        });
        return;
      }
      actingOrgId = user.organisationId;
    } else if (
      nextStatus === 'Pickup Scheduled' ||
      nextStatus === 'Collected' ||
      nextStatus === 'Completed'
    ) {
      if (current.claimedByOrgId !== user.organisationId) {
        res.status(403).json({ error: 'Only the accepting organisation or an administrator can advance this pickup.' });
        return;
      }
    } else {
      res.status(403).json({ error: 'Recipient organisations cannot set this status directly.' });
      return;
    }
  } else if (user.role === 'donor') {
    if (current.donorUserId !== user.id) {
      res.status(403).json({ error: 'You can only update donations that you submitted.' });
      return;
    }
    if (nextStatus !== 'Cancelled' && nextStatus !== 'Collected' && nextStatus !== 'Completed') {
      res.status(403).json({ error: 'Donors can cancel a listing or confirm collection/completion.' });
      return;
    }
  } else if (user.role === 'admin') {
    if (req.body?.organisationId) {
      actingOrgId = Number(req.body.organisationId);
    }
  }

  // Prevent changing completed/cancelled unless admin
  if (
    user.role !== 'admin' &&
    (current.status === 'Completed' || current.status === 'Cancelled')
  ) {
    res.status(409).json({ error: `Donation is already ${current.status}.` });
    return;
  }

  const now = new Date().toISOString();
  let interested = [...current.interestedOrgIds];
  if (actingOrgId && !interested.includes(actingOrgId)) {
    interested.push(actingOrgId);
  }

  db.prepare(
    'UPDATE donations SET status = ?, claimed_by_org_id = ?, interested_org_ids_json = ?, updated_at = ? WHERE id = ?'
  ).run(nextStatus, actingOrgId, JSON.stringify(interested), now, donationId);

  db.prepare(
    'INSERT INTO donation_events (donation_id, status, actor_name, actor_role, note, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    donationId,
    nextStatus,
    actorName,
    user.role,
    note || `Status updated to ${nextStatus}.`,
    now
  );

  const updated = db
    .prepare(`
      SELECT d.*, o.name as claimed_org_name
      FROM donations d
      LEFT JOIN organisations o ON d.claimed_by_org_id = o.id
      WHERE d.id = ?
    `)
    .get(donationId) as Record<string, unknown>;

  res.json({
    donation: mapDonationRow(
      updated,
      updated.claimed_org_name ? String(updated.claimed_org_name) : null
    ),
  });
});

app.delete('/api/donations/:id', requireAuth, requireRole('admin'), (req, res) => {
  const donationId = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM donations WHERE id = ?').get(donationId);
  if (!existing) {
    res.status(404).json({ error: 'Donation not found.' });
    return;
  }
  db.prepare('DELETE FROM donations WHERE id = ?').run(donationId);
  res.json({ deleted: true, id: donationId });
});

// --- Impact Dashboard Statistics ---
app.get('/api/stats/impact', (_req, res) => {
  const allDonations = db.prepare('SELECT * FROM donations').all() as Record<string, unknown>[];
  const allOrgs = db.prepare('SELECT * FROM organisations').all() as Record<string, unknown>[];

  const realDonations = allDonations.filter((d) => Number(d.is_demo) === 0);
  const demoDonations = allDonations.filter((d) => Number(d.is_demo) === 1);
  const realOrgs = allOrgs.filter((o) => Number(o.is_demo) === 0);
  const demoOrgs = allOrgs.filter((o) => Number(o.is_demo) === 1);

  const byCategory = FOOD_CATEGORIES.map((category) => {
    const matching = allDonations.filter((d) => String(d.food_category) === category);
    const totalKg = matching.reduce((acc, d) => acc + Number(d.quantity_kg || 0), 0);
    const isDemoCount = matching.filter((d) => Number(d.is_demo) === 1).length;
    return {
      category,
      count: matching.length,
      totalKg: Math.round(totalKg * 10) / 10,
      isDemoCount,
    };
  });

  const cityMap = new Map<string, { count: number; totalKg: number }>();
  for (const d of allDonations) {
    const city = String(d.city || 'Unknown');
    const prev = cityMap.get(city) || { count: 0, totalKg: 0 };
    prev.count += 1;
    prev.totalKg += Number(d.quantity_kg || 0);
    cityMap.set(city, prev);
  }
  const byCity = Array.from(cityMap.entries())
    .map(([city, val]) => ({
      city,
      count: val.count,
      totalKg: Math.round(val.totalKg * 10) / 10,
    }))
    .sort((a, b) => b.totalKg - a.totalKg)
    .slice(0, 8);

  const recentEventRows = db
    .prepare(`
      SELECT e.id, e.status, e.actor_name, e.note, e.created_at,
             d.donation_code, d.food_name, d.is_demo
      FROM donation_events e
      JOIN donations d ON e.donation_id = d.id
      ORDER BY e.id DESC
      LIMIT 10
    `)
    .all() as Record<string, unknown>[];

  res.json({
    real: computeImpactBreakdown(realDonations, realOrgs),
    demo: computeImpactBreakdown(demoDonations, demoOrgs),
    combined: computeImpactBreakdown(allDonations, allOrgs),
    byCategory,
    byCity,
    recentEvents: recentEventRows.map((r) => ({
      id: Number(r.id),
      donationCode: String(r.donation_code),
      foodName: String(r.food_name),
      status: String(r.status) as DonationStatus,
      actorName: String(r.actor_name),
      note: String(r.note || ''),
      isDemo: Number(r.is_demo) === 1,
      createdAt: String(r.created_at),
    })),
  });
});

// --- Admin Management ---
app.get('/api/admin/users', requireAuth, requireRole('admin'), (_req, res) => {
  const rows = db
    .prepare(
      'SELECT id, name, email, phone, role, organisation_id, created_at FROM users ORDER BY id DESC'
    )
    .all() as Record<string, unknown>[];
  res.json({ users: rows.map(mapUserRow) });
});

app.get('/api/admin/contacts', requireAuth, requireRole('admin'), (_req, res) => {
  const rows = db.prepare('SELECT * FROM contact_messages ORDER BY id DESC').all() as Record<
    string,
    unknown
  >[];
  res.json({
    messages: rows.map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      email: String(r.email),
      subject: String(r.subject),
      message: String(r.message),
      createdAt: String(r.created_at),
    })),
  });
});

app.post('/api/admin/demo/clear', requireAuth, requireRole('admin'), (_req, res) => {
  const delDonations = db.prepare('DELETE FROM donations WHERE is_demo = 1').run();
  const delOrgs = db.prepare('DELETE FROM organisations WHERE is_demo = 1').run();
  res.json({
    clearedDonations: Number(delDonations.changes),
    clearedOrganisations: Number(delOrgs.changes),
  });
});

app.post('/api/admin/demo/restore', requireAuth, requireRole('admin'), (_req, res) => {
  const result = seedDemoData(true);
  res.json(result);
});

// --- Contact Us ---
app.post('/api/contact', (req, res) => {
  const name = cleanStr(req.body?.name, 120);
  const email = cleanStr(req.body?.email, 160).toLowerCase();
  const subject = cleanStr(req.body?.subject, 180);
  const message = cleanStr(req.body?.message, 1500);

  if (!name || !isValidEmail(email) || !subject || message.length < 10) {
    res.status(400).json({
      error: 'Please enter your name, a valid email address, a subject, and a message (at least 10 characters).',
    });
    return;
  }

  const now = new Date().toISOString();
  const ins = db
    .prepare(
      'INSERT INTO contact_messages (name, email, subject, message, created_at) VALUES (?, ?, ?, ?, ?)'
    )
    .run(name, email, subject, message, now);

  res.status(201).json({
    id: Number(ins.lastInsertRowid),
    message: 'Thank you for contacting AI Food Rescue. Your inquiry has been recorded.',
  });
});

// --- AI Food Assistant (Gemini API, Server-Side Only) ---
app.post('/api/ai/assistant', async (req, res) => {
  const userMessage = cleanStr(req.body?.message, 1500);
  const history = Array.isArray(req.body?.history) ? req.body.history.slice(-10) : [];

  if (!userMessage) {
    res.status(400).json({ error: 'Please enter a question for the AI Food Assistant.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      error:
        'Gemini API key is not configured on the server yet. Please configure GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  try {
    const orgStats = db
      .prepare('SELECT COUNT(*) as total, SUM(verified) as verified FROM organisations')
      .get() as { total: number; verified: number | null };
    const donationCount = (db.prepare('SELECT COUNT(*) as total FROM donations').get() as { total: number })
      .total;

    const systemInstruction = [
      'You are the AI Food Assistant for "AI Food Rescue" (tagline: "Saving Food, Serving Humanity"), a sustainability platform across India connecting food donors (restaurants, hotels, wedding caterers, event organisers, households) with nearby NGOs, orphanages, old-age homes, homeless shelters, and community kitchens.',
      `Current live database snapshot: ${orgStats.total} registered organisations (${orgStats.verified || 0} verified, including clearly labeled DEMO DATA entries) and ${donationCount} logged donation records.`,
      'Supported food categories on the platform: Cooked Meals, Packaged Food, Fruits and Vegetables, Bakery Products, Dry Ration, Other Edible Food.',
      'Donation lifecycle statuses: Available -> Interest Received -> Accepted -> Pickup Scheduled -> Collected -> Completed (or Cancelled).',
      'Core navigation pages users can visit: Home, Donate Food, Find Food, Nearby Organisations, AI Food Assistant, Impact Dashboard, About Us, Contact Us, Login & Registration, and Admin Dashboard.',
      'STRICT SAFETY AND HONESTY RULES:',
      '1. NEVER invent or hallucinate specific NGO names, street addresses, phone numbers, emails, or claim that any organisation has accepted a donation. Direct users to the "Nearby Organisations" or "Donate Food" page to view real database listings.',
      '2. NEVER declare any food as safe to eat based solely on text descriptions or images. Always clearly advise performing practical human food-safety checks (smell, appearance, preparation timestamp, temperature holding, clean sealed food-grade containers, and following FSSAI surplus food handling guidelines).',
      '3. Keep answers warm, structured, beginner-friendly, concise, and practical. Use simple bullet points when listing steps or storage tips.',
    ].join('\n');

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const contents = [
      ...(history as unknown[])
        .filter(
          (item: unknown): item is { role: 'user' | 'assistant'; text: string } =>
            Boolean(
              item &&
                typeof item === 'object' &&
                'role' in item &&
                'text' in item &&
                typeof (item as { text: unknown }).text === 'string'
            )
        )
        .map((item: { role: 'user' | 'assistant'; text: string }) => ({
          role: item.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: item.text.slice(0, 1500) }],
        })),
      { role: 'user', parts: [{ text: userMessage }] },
    ];

    let response;
    let lastErr: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction,
          },
        });
        break;
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : '';
        if (attempt === 0 && (msg.includes('503') || msg.includes('UNAVAILABLE'))) {
          await new Promise((r) => setTimeout(r, 900));
          continue;
        }
        throw err;
      }
    }
    if (!response) throw lastErr;

    const reply = response.text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'Received an empty response from the AI assistant. Please try again.' });
      return;
    }

    res.json({ reply });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error calling Gemini API.';
    console.error('Gemini API error:', message);
    res.status(500).json({
      error: `AI assistant error: ${message}`,
    });
  }
});

// --- Frontend Serving (Vite Dev Middleware or Production Dist) ---
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Food Rescue server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
