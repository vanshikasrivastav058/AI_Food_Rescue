import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  AuthUser,
  AvailabilityStatus,
  Donation,
  DonationEvent,
  DonationStatus,
  FoodCategory,
  Organisation,
  OrganisationType,
  UserRole,
} from '../src/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'food_rescue.db');
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('donor', 'recipient', 'admin')),
    organisation_id INTEGER DEFAULT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS organisations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    org_code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    org_type TEXT NOT NULL,
    address TEXT NOT NULL,
    city TEXT NOT NULL,
    state TEXT NOT NULL,
    pincode TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    contact_person TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    accepted_categories_json TEXT NOT NULL,
    capacity_kg REAL NOT NULL,
    availability_status TEXT NOT NULL DEFAULT 'Available',
    verified INTEGER NOT NULL DEFAULT 0,
    is_demo INTEGER NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    owner_user_id INTEGER DEFAULT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS donations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    donation_code TEXT NOT NULL UNIQUE,
    donor_user_id INTEGER DEFAULT NULL,
    donor_name TEXT NOT NULL,
    contact_person TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    food_name TEXT NOT NULL,
    food_category TEXT NOT NULL,
    food_description TEXT NOT NULL,
    quantity_kg REAL NOT NULL,
    prepared_at TEXT NOT NULL,
    best_before TEXT NOT NULL,
    storage_conditions TEXT NOT NULL,
    pickup_address TEXT NOT NULL,
    city TEXT NOT NULL,
    state TEXT NOT NULL,
    pincode TEXT NOT NULL,
    pickup_availability TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'Available',
    claimed_by_org_id INTEGER DEFAULT NULL,
    interested_org_ids_json TEXT NOT NULL DEFAULT '[]',
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS donation_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    donation_id INTEGER NOT NULL,
    status TEXT NOT NULL,
    actor_name TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    FOREIGN KEY (donation_id) REFERENCES donations(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS contact_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

interface DemoOrgSeed {
  orgCode: string;
  name: string;
  orgType: OrganisationType;
  address: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number;
  longitude: number;
  contactPerson: string;
  phone: string;
  email: string;
  acceptedCategories: FoodCategory[];
  capacityKg: number;
  availabilityStatus: AvailabilityStatus;
  verified: boolean;
  notes: string;
}

const DEMO_ORGANISATIONS: DemoOrgSeed[] = [
  // Lucknow Cluster (Tier A <= 10 km from central Hazratganj 26.8467, 80.9462)
  {
    orgCode: 'ORG-DEMO-LKO1',
    name: 'Gomti Care Community Kitchen (DEMO DATA)',
    orgType: 'Community Kitchen',
    address: 'Plot 14, Sample Civic Block, Gomti Nagar',
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    pincode: '226010',
    latitude: 26.8542,
    longitude: 80.9968,
    contactPerson: 'Demo Coordinator — Ananya',
    phone: '+91-90000-00101',
    email: 'demo-gomti@example.org',
    acceptedCategories: ['Cooked Meals', 'Packaged Food', 'Bakery Products', 'Dry Ration'],
    capacityKg: 120,
    availabilityStatus: 'Available',
    verified: true,
    notes: 'Sample demo organisation for testing Lucknow Tier A (<10 km) matching.',
  },
  {
    orgCode: 'ORG-DEMO-LKO2',
    name: 'Alambagh Seva Shelter (DEMO DATA)',
    orgType: 'Homeless Shelter',
    address: 'Sector B, Sample Lane, Alambagh',
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    pincode: '226005',
    latitude: 26.8115,
    longitude: 80.9012,
    contactPerson: 'Demo Coordinator — Rajesh',
    phone: '+91-90000-00102',
    email: 'demo-alambagh@example.org',
    acceptedCategories: ['Cooked Meals', 'Fruits and Vegetables', 'Dry Ration', 'Other Edible Food'],
    capacityKg: 80,
    availabilityStatus: 'Available',
    verified: true,
    notes: 'Sample demo shelter for testing Lucknow Tier A (<10 km) matching.',
  },
  {
    orgCode: 'ORG-DEMO-LKO3',
    name: 'Indira Bal Ashram Orphanage (DEMO DATA)',
    orgType: 'Orphanage',
    address: 'Block C, Sample Enclave, Indira Nagar',
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    pincode: '226016',
    latitude: 26.8856,
    longitude: 80.9985,
    contactPerson: 'Demo Coordinator — Meera',
    phone: '+91-90000-00103',
    email: 'demo-indira@example.org',
    acceptedCategories: ['Cooked Meals', 'Packaged Food', 'Fruits and Vegetables', 'Bakery Products'],
    capacityKg: 60,
    availabilityStatus: 'Limited Capacity',
    verified: true,
    notes: 'Sample demo orphanage for testing Lucknow Tier A (<10 km) capacity checks.',
  },
  // Lucknow Outskirts / Barabanki (Tier B 10–30 km from central Lucknow)
  {
    orgCode: 'ORG-DEMO-LKO4',
    name: 'Chinhat Senior Care Home (DEMO DATA)',
    orgType: 'Old-Age Home',
    address: 'Sample Avenue, Faizabad Road, Chinhat Outskirts',
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    pincode: '226028',
    latitude: 26.8920,
    longitude: 81.0740,
    contactPerson: 'Demo Coordinator — Vikram',
    phone: '+91-90000-00104',
    email: 'demo-chinhat@example.org',
    acceptedCategories: ['Cooked Meals', 'Fruits and Vegetables', 'Dry Ration', 'Bakery Products'],
    capacityKg: 150,
    availabilityStatus: 'Available',
    verified: true,
    notes: 'Sample demo old-age home ~14 km from central Lucknow (Tier B).',
  },
  {
    orgCode: 'ORG-DEMO-BBK1',
    name: 'Barabanki Grain & Meal Trust (DEMO DATA)',
    orgType: 'Food Distribution Organisation',
    address: 'Sample Station Road, Civil Lines',
    city: 'Barabanki',
    state: 'Uttar Pradesh',
    pincode: '225001',
    latitude: 26.9267,
    longitude: 81.1890,
    contactPerson: 'Demo Coordinator — Farhan',
    phone: '+91-90000-00105',
    email: 'demo-barabanki@example.org',
    acceptedCategories: ['Cooked Meals', 'Dry Ration', 'Packaged Food', 'Fruits and Vegetables'],
    capacityKg: 250,
    availabilityStatus: 'Available',
    verified: true,
    notes: 'Sample demo org ~26 km from central Lucknow (Tier B).',
  },
  // Kanpur (Tier C > 30 km from Lucknow)
  {
    orgCode: 'ORG-DEMO-KNP1',
    name: 'Kanpur Annakshetra Foundation (DEMO DATA)',
    orgType: 'NGO',
    address: 'Sample Mall Road, Swaroop Nagar',
    city: 'Kanpur',
    state: 'Uttar Pradesh',
    pincode: '208002',
    latitude: 26.4799,
    longitude: 80.3145,
    contactPerson: 'Demo Coordinator — Shalini',
    phone: '+91-90000-00106',
    email: 'demo-kanpur@example.org',
    acceptedCategories: ['Cooked Meals', 'Packaged Food', 'Dry Ration', 'Bakery Products', 'Fruits and Vegetables', 'Other Edible Food'],
    capacityKg: 350,
    availabilityStatus: 'Available',
    verified: true,
    notes: 'Sample demo NGO ~75 km from Lucknow (Tier C Nearby Cities).',
  },

  // Chennai Cluster (Tier A <= 10 km from central T. Nagar 13.0418, 80.2341)
  {
    orgCode: 'ORG-DEMO-MAA1',
    name: 'Mylapore Annadanam Kitchen (DEMO DATA)',
    orgType: 'Community Kitchen',
    address: '12 Sample East Street, Mylapore',
    city: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600004',
    latitude: 13.0339,
    longitude: 80.2676,
    contactPerson: 'Demo Coordinator — Karthik',
    phone: '+91-90000-00201',
    email: 'demo-mylapore@example.org',
    acceptedCategories: ['Cooked Meals', 'Fruits and Vegetables', 'Dry Ration'],
    capacityKg: 180,
    availabilityStatus: 'Available',
    verified: true,
    notes: 'Sample demo kitchen ~3.8 km from T. Nagar, Chennai (Tier A).',
  },
  {
    orgCode: 'ORG-DEMO-MAA2',
    name: 'Adyar Elder Sanctuary (DEMO DATA)',
    orgType: 'Old-Age Home',
    address: '28 Sample Gandhi Nagar, Adyar',
    city: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600020',
    latitude: 13.0067,
    longitude: 80.2574,
    contactPerson: 'Demo Coordinator — Lakshmi',
    phone: '+91-90000-00202',
    email: 'demo-adyar@example.org',
    acceptedCategories: ['Cooked Meals', 'Packaged Food', 'Bakery Products', 'Fruits and Vegetables'],
    capacityKg: 90,
    availabilityStatus: 'Available',
    verified: true,
    notes: 'Sample demo old-age home ~4.6 km from T. Nagar, Chennai (Tier A).',
  },
  {
    orgCode: 'ORG-DEMO-MAA3',
    name: 'Anna Nagar Youth Shelter (DEMO DATA)',
    orgType: 'Homeless Shelter',
    address: 'Sample 2nd Avenue, Anna Nagar',
    city: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600040',
    latitude: 13.0850,
    longitude: 80.2101,
    contactPerson: 'Demo Coordinator — Senthil',
    phone: '+91-90000-00203',
    email: 'demo-annanagar@example.org',
    acceptedCategories: ['Cooked Meals', 'Packaged Food', 'Dry Ration', 'Other Edible Food'],
    capacityKg: 110,
    availabilityStatus: 'Available',
    verified: true,
    notes: 'Sample demo shelter ~5.5 km from T. Nagar, Chennai (Tier A).',
  },
  // Chennai Suburbs (Tier B 10–30 km)
  {
    orgCode: 'ORG-DEMO-MAA4',
    name: 'Tambaram Hope Orphanage (DEMO DATA)',
    orgType: 'Orphanage',
    address: 'Sample GST Road, West Tambaram',
    city: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600045',
    latitude: 12.9249,
    longitude: 80.1000,
    contactPerson: 'Demo Coordinator — Priya',
    phone: '+91-90000-00204',
    email: 'demo-tambaram@example.org',
    acceptedCategories: ['Cooked Meals', 'Packaged Food', 'Bakery Products', 'Fruits and Vegetables', 'Dry Ration'],
    capacityKg: 200,
    availabilityStatus: 'Available',
    verified: true,
    notes: 'Sample demo orphanage ~19.5 km from central Chennai (Tier B).',
  },
  // Chengalpattu (Tier C > 30 km from Chennai)
  {
    orgCode: 'ORG-DEMO-CGL1',
    name: 'Chengalpattu Food Relief Network (DEMO DATA)',
    orgType: 'NGO',
    address: 'Sample Civic Centre, Bypass Road',
    city: 'Chengalpattu',
    state: 'Tamil Nadu',
    pincode: '603001',
    latitude: 12.6921,
    longitude: 79.9760,
    contactPerson: 'Demo Coordinator — Arvind',
    phone: '+91-90000-00205',
    email: 'demo-chengalpattu@example.org',
    acceptedCategories: ['Cooked Meals', 'Packaged Food', 'Dry Ration', 'Fruits and Vegetables', 'Bakery Products'],
    capacityKg: 300,
    availabilityStatus: 'Available',
    verified: true,
    notes: 'Sample demo NGO ~48 km from central Chennai (Tier C Nearby Cities).',
  },

  // Delhi NCR Cluster (Tier A <= 10 km from Connaught Place 28.6315, 77.2167)
  {
    orgCode: 'ORG-DEMO-DEL1',
    name: 'Karol Bagh Night Shelter (DEMO DATA)',
    orgType: 'Homeless Shelter',
    address: 'Sample Ajmal Khan Road Block, Karol Bagh',
    city: 'New Delhi',
    state: 'Delhi',
    pincode: '110005',
    latitude: 28.6519,
    longitude: 77.1909,
    contactPerson: 'Demo Coordinator — Rohit',
    phone: '+91-90000-00301',
    email: 'demo-karolbagh@example.org',
    acceptedCategories: ['Cooked Meals', 'Packaged Food', 'Dry Ration', 'Other Edible Food'],
    capacityKg: 140,
    availabilityStatus: 'Available',
    verified: true,
    notes: 'Sample demo shelter ~3.4 km from Connaught Place, New Delhi (Tier A).',
  },
  {
    orgCode: 'ORG-DEMO-DEL2',
    name: 'Lajpat Nagar Community Table (DEMO DATA)',
    orgType: 'Verified Food Recipient',
    address: 'Sample Ring Road Block II, Lajpat Nagar',
    city: 'New Delhi',
    state: 'Delhi',
    pincode: '110024',
    latitude: 28.5677,
    longitude: 77.2433,
    contactPerson: 'Demo Coordinator — Neha',
    phone: '+91-90000-00302',
    email: 'demo-lajpat@example.org',
    acceptedCategories: ['Cooked Meals', 'Bakery Products', 'Fruits and Vegetables', 'Packaged Food'],
    capacityKg: 100,
    availabilityStatus: 'Available',
    verified: true,
    notes: 'Sample demo recipient ~7.5 km from Connaught Place, New Delhi (Tier A).',
  },
  // Delhi NCR (Tier B 10–30 km)
  {
    orgCode: 'ORG-DEMO-NOI1',
    name: 'Noida Sector 18 Food Bank (DEMO DATA)',
    orgType: 'Food Distribution Organisation',
    address: 'Sample Institutional Plot, Sector 18',
    city: 'Noida',
    state: 'Uttar Pradesh',
    pincode: '201301',
    latitude: 28.5708,
    longitude: 77.3261,
    contactPerson: 'Demo Coordinator — Kabir',
    phone: '+91-90000-00303',
    email: 'demo-noida@example.org',
    acceptedCategories: ['Cooked Meals', 'Packaged Food', 'Dry Ration', 'Fruits and Vegetables', 'Bakery Products'],
    capacityKg: 300,
    availabilityStatus: 'Available',
    verified: true,
    notes: 'Sample demo food bank ~12.7 km from central Delhi (Tier B).',
  },
  {
    orgCode: 'ORG-DEMO-GGN1',
    name: 'Gurugram Sunshine Orphanage (DEMO DATA)',
    orgType: 'Orphanage',
    address: 'Sample Phase II Road, DLF City',
    city: 'Gurugram',
    state: 'Haryana',
    pincode: '122002',
    latitude: 28.4817,
    longitude: 77.0873,
    contactPerson: 'Demo Coordinator — Simran',
    phone: '+91-90000-00304',
    email: 'demo-gurugram@example.org',
    acceptedCategories: ['Cooked Meals', 'Bakery Products', 'Fruits and Vegetables', 'Packaged Food'],
    capacityKg: 120,
    availabilityStatus: 'Available',
    verified: true,
    notes: 'Sample demo orphanage ~21 km from central Delhi (Tier B).',
  },
  // Faridabad / Greater NCR (Tier C > 30 km from central Delhi)
  {
    orgCode: 'ORG-DEMO-FBD1',
    name: 'Faridabad Civic Relief Kitchen (DEMO DATA)',
    orgType: 'NGO',
    address: 'Sample Sector 15 Market Road',
    city: 'Faridabad',
    state: 'Haryana',
    pincode: '121007',
    latitude: 28.3974,
    longitude: 77.3210,
    contactPerson: 'Demo Coordinator — Deepak',
    phone: '+91-90000-00305',
    email: 'demo-faridabad@example.org',
    acceptedCategories: ['Cooked Meals', 'Dry Ration', 'Packaged Food', 'Fruits and Vegetables', 'Other Edible Food'],
    capacityKg: 260,
    availabilityStatus: 'Available',
    verified: true,
    notes: 'Sample demo NGO ~28-32 km from central Delhi (Tier B/C boundary).',
  },

  // Additional Pan-India Demo Orgs (Mumbai, Bengaluru, Jaipur)
  {
    orgCode: 'ORG-DEMO-BOM1',
    name: 'Dadar Harbour Care Trust (DEMO DATA)',
    orgType: 'NGO',
    address: 'Sample Shivaji Park Road, Dadar West',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400028',
    latitude: 19.0270,
    longitude: 72.8397,
    contactPerson: 'Demo Coordinator — Pooja',
    phone: '+91-90000-00401',
    email: 'demo-mumbai@example.org',
    acceptedCategories: ['Cooked Meals', 'Packaged Food', 'Bakery Products', 'Fruits and Vegetables', 'Dry Ration'],
    capacityKg: 220,
    availabilityStatus: 'Available',
    verified: true,
    notes: 'Sample demo NGO in Mumbai for pan-India testing.',
  },
  {
    orgCode: 'ORG-DEMO-BLR1',
    name: 'Indiranagar Community Pantry (DEMO DATA)',
    orgType: 'Community Kitchen',
    address: 'Sample 100 Feet Road, Indiranagar',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560038',
    latitude: 12.9784,
    longitude: 77.6408,
    contactPerson: 'Demo Coordinator — Arjun',
    phone: '+91-90000-00501',
    email: 'demo-bengaluru@example.org',
    acceptedCategories: ['Cooked Meals', 'Packaged Food', 'Bakery Products', 'Fruits and Vegetables', 'Dry Ration'],
    capacityKg: 160,
    availabilityStatus: 'Available',
    verified: true,
    notes: 'Sample demo kitchen in Bengaluru for pan-India testing.',
  },
];

export function seedDemoData(forceRestore = false): { orgsAdded: number; donationsAdded: number } {
  const now = new Date().toISOString();
  let orgsAdded = 0;
  let donationsAdded = 0;

  const existingDemoOrgsCount = (
    db.prepare('SELECT COUNT(*) as c FROM organisations WHERE is_demo = 1').get() as { c: number }
  ).c;

  if (existingDemoOrgsCount === 0 || forceRestore) {
    const insertOrg = db.prepare(`
      INSERT OR IGNORE INTO organisations (
        org_code, name, org_type, address, city, state, pincode,
        latitude, longitude, contact_person, phone, email,
        accepted_categories_json, capacity_kg, availability_status,
        verified, is_demo, notes, owner_user_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, NULL, ?)
    `);

    for (const org of DEMO_ORGANISATIONS) {
      const res = insertOrg.run(
        org.orgCode,
        org.name,
        org.orgType,
        org.address,
        org.city,
        org.state,
        org.pincode,
        org.latitude,
        org.longitude,
        org.contactPerson,
        org.phone,
        org.email,
        JSON.stringify(org.acceptedCategories),
        org.capacityKg,
        org.availabilityStatus,
        org.verified ? 1 : 0,
        org.notes,
        now
      );
      if (res.changes > 0) orgsAdded += 1;
    }
  }

  const existingDonationsCount = (
    db.prepare('SELECT COUNT(*) as c FROM donations').get() as { c: number }
  ).c;

  if (existingDonationsCount === 0 || forceRestore) {
    const gomtiOrg = db
      .prepare('SELECT id FROM organisations WHERE org_code = ?')
      .get('ORG-DEMO-LKO1') as { id: number } | undefined;
    const mylaporeOrg = db
      .prepare('SELECT id FROM organisations WHERE org_code = ?')
      .get('ORG-DEMO-MAA1') as { id: number } | undefined;

    const twoHoursAgo = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
    const fourHoursAhead = new Date(Date.now() + 4 * 3600 * 1000).toISOString();
    const yesterday = new Date(Date.now() - 24 * 3600 * 1000).toISOString();

    const demoDonations = [
      {
        donationCode: 'AFR-DEMO-1001',
        donorName: 'Sample Heritage Banquet (DEMO DATA)',
        contactPerson: 'Demo Host — Suresh',
        phone: '+91-90000-00901',
        email: 'demo-donor-lko@example.org',
        foodName: 'Surplus Vegetarian Rice, Dal & Chapati Trays',
        foodCategory: 'Cooked Meals',
        foodDescription: 'Freshly prepared vegetarian wedding lunch surplus packed in clean steel vessels. Untouched buffet reserve.',
        quantityKg: 35,
        preparedAt: twoHoursAgo,
        bestBefore: fourHoursAhead,
        storageConditions: 'Kept hot in insulated food warmers above 60°C',
        pickupAddress: 'Sample MG Marg, Hazratganj',
        city: 'Lucknow',
        state: 'Uttar Pradesh',
        pincode: '226001',
        pickupAvailability: 'Immediate pickup until 9:00 PM',
        latitude: 26.8467,
        longitude: 80.9462,
        status: 'Available',
        claimedByOrgId: null,
        interestedOrgIds: [] as number[],
        createdAt: twoHoursAgo,
      },
      {
        donationCode: 'AFR-DEMO-1002',
        donorName: 'Sample Madras Bakery (DEMO DATA)',
        contactPerson: 'Demo Baker — Ramesh',
        phone: '+91-90000-00902',
        email: 'demo-donor-maa@example.org',
        foodName: 'Day-End Whole Wheat Bread Loaves & Buns',
        foodCategory: 'Bakery Products',
        foodDescription: 'Sealed bakery bags of whole wheat loaves and milk buns baked this morning.',
        quantityKg: 18,
        preparedAt: twoHoursAgo,
        bestBefore: new Date(Date.now() + 18 * 3600 * 1000).toISOString(),
        storageConditions: 'Sealed food-grade bags at cool room temperature',
        pickupAddress: 'Sample Usman Road, T. Nagar',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600017',
        pickupAvailability: 'Between 6:00 PM and 10:00 PM',
        latitude: 13.0418,
        longitude: 80.2341,
        status: 'Accepted',
        claimedByOrgId: mylaporeOrg?.id ?? null,
        interestedOrgIds: mylaporeOrg ? [mylaporeOrg.id] : [],
        createdAt: twoHoursAgo,
      },
      {
        donationCode: 'AFR-DEMO-1003',
        donorName: 'Sample Capital Caterers (DEMO DATA)',
        contactPerson: 'Demo Manager — Anita',
        phone: '+91-90000-00903',
        email: 'demo-donor-del@example.org',
        foodName: 'Sealed Dry Ration Rice & Lentil Packs',
        foodCategory: 'Dry Ration',
        foodDescription: 'Unopened 5 kg sacks of basmati rice and toor dal from corporate event surplus.',
        quantityKg: 50,
        preparedAt: yesterday,
        bestBefore: new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString(),
        storageConditions: 'Dry, sealed factory packaging',
        pickupAddress: 'Sample Outer Circle, Connaught Place',
        city: 'New Delhi',
        state: 'Delhi',
        pincode: '110001',
        pickupAvailability: 'Morning 9:00 AM to 5:00 PM',
        latitude: 28.6315,
        longitude: 77.2167,
        status: 'Completed',
        claimedByOrgId: gomtiOrg?.id ?? null,
        interestedOrgIds: gomtiOrg ? [gomtiOrg.id] : [],
        createdAt: yesterday,
      },
    ];

    const insertDonation = db.prepare(`
      INSERT OR IGNORE INTO donations (
        donation_code, donor_user_id, donor_name, contact_person, phone, email,
        food_name, food_category, food_description, quantity_kg,
        prepared_at, best_before, storage_conditions,
        pickup_address, city, state, pincode, pickup_availability,
        latitude, longitude, status, claimed_by_org_id, interested_org_ids_json,
        is_demo, created_at, updated_at
      ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);

    const insertEvent = db.prepare(`
      INSERT INTO donation_events (donation_id, status, actor_name, actor_role, note, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    for (const d of demoDonations) {
      const res = insertDonation.run(
        d.donationCode,
        d.donorName,
        d.contactPerson,
        d.phone,
        d.email,
        d.foodName,
        d.foodCategory,
        d.foodDescription,
        d.quantityKg,
        d.preparedAt,
        d.bestBefore,
        d.storageConditions,
        d.pickupAddress,
        d.city,
        d.state,
        d.pincode,
        d.pickupAvailability,
        d.latitude,
        d.longitude,
        d.status,
        d.claimedByOrgId,
        JSON.stringify(d.interestedOrgIds),
        d.createdAt,
        now
      );
      if (res.changes > 0) {
        donationsAdded += 1;
        const donationId = Number(res.lastInsertRowid);
        insertEvent.run(donationId, 'Available', d.donorName, 'donor', 'Sample demo donation published.', d.createdAt);
        if (d.status !== 'Available') {
          insertEvent.run(donationId, d.status, 'Demo Recipient', 'recipient', `Sample demo status set to ${d.status}.`, now);
        }
      }
    }
  }

  return { orgsAdded, donationsAdded };
}

// Seed initial demo data only on very first empty boot
const totalOrgsAtBoot = (db.prepare('SELECT COUNT(*) as c FROM organisations').get() as { c: number }).c;
if (totalOrgsAtBoot === 0) {
  seedDemoData(false);
}

export function mapOrgRow(row: Record<string, unknown>): Organisation {
  let categories: FoodCategory[] = [];
  try {
    categories = JSON.parse(String(row.accepted_categories_json || '[]'));
  } catch {
    categories = [];
  }
  return {
    id: Number(row.id),
    orgCode: String(row.org_code),
    name: String(row.name),
    orgType: String(row.org_type) as OrganisationType,
    address: String(row.address),
    city: String(row.city),
    state: String(row.state),
    pincode: String(row.pincode),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    contactPerson: String(row.contact_person),
    phone: String(row.phone),
    email: String(row.email),
    acceptedCategories: categories,
    capacityKg: Number(row.capacity_kg),
    availabilityStatus: String(row.availability_status) as AvailabilityStatus,
    verified: Number(row.verified) === 1,
    isDemo: Number(row.is_demo) === 1,
    notes: String(row.notes || ''),
    ownerUserId: row.owner_user_id !== null && row.owner_user_id !== undefined ? Number(row.owner_user_id) : null,
    createdAt: String(row.created_at),
  };
}

export function mapUserRow(row: Record<string, unknown>): AuthUser {
  return {
    id: Number(row.id),
    name: String(row.name),
    email: String(row.email),
    phone: String(row.phone || ''),
    role: String(row.role) as UserRole,
    organisationId:
      row.organisation_id !== null && row.organisation_id !== undefined
        ? Number(row.organisation_id)
        : null,
    createdAt: String(row.created_at),
  };
}

export function mapDonationRow(
  row: Record<string, unknown>,
  claimedOrgName: string | null = null,
  events?: DonationEvent[]
): Donation {
  let interestedOrgIds: number[] = [];
  try {
    interestedOrgIds = JSON.parse(String(row.interested_org_ids_json || '[]'));
  } catch {
    interestedOrgIds = [];
  }
  return {
    id: Number(row.id),
    donationCode: String(row.donation_code),
    donorUserId:
      row.donor_user_id !== null && row.donor_user_id !== undefined ? Number(row.donor_user_id) : null,
    donorName: String(row.donor_name),
    contactPerson: String(row.contact_person),
    phone: String(row.phone),
    email: String(row.email),
    foodName: String(row.food_name),
    foodCategory: String(row.food_category) as FoodCategory,
    foodDescription: String(row.food_description),
    quantityKg: Number(row.quantity_kg),
    preparedAt: String(row.prepared_at),
    bestBefore: String(row.best_before),
    storageConditions: String(row.storage_conditions),
    pickupAddress: String(row.pickup_address),
    city: String(row.city),
    state: String(row.state),
    pincode: String(row.pincode),
    pickupAvailability: String(row.pickup_availability),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    status: String(row.status) as DonationStatus,
    claimedByOrgId:
      row.claimed_by_org_id !== null && row.claimed_by_org_id !== undefined
        ? Number(row.claimed_by_org_id)
        : null,
    claimedByOrgName: claimedOrgName,
    interestedOrgIds,
    isDemo: Number(row.is_demo) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    events,
  };
}
