export type UserRole = 'donor' | 'recipient' | 'admin';

export type FoodCategory =
  | 'Cooked Meals'
  | 'Packaged Food'
  | 'Fruits and Vegetables'
  | 'Bakery Products'
  | 'Dry Ration'
  | 'Other Edible Food';

export type OrganisationType =
  | 'NGO'
  | 'Orphanage'
  | 'Old-Age Home'
  | 'Homeless Shelter'
  | 'Community Kitchen'
  | 'Food Distribution Organisation'
  | 'Verified Food Recipient';

export type AvailabilityStatus = 'Available' | 'Limited Capacity' | 'Unavailable';

export type DonationStatus =
  | 'Available'
  | 'Interest Received'
  | 'Accepted'
  | 'Pickup Scheduled'
  | 'Collected'
  | 'Completed'
  | 'Cancelled';

export const FOOD_CATEGORIES: FoodCategory[] = [
  'Cooked Meals',
  'Packaged Food',
  'Fruits and Vegetables',
  'Bakery Products',
  'Dry Ration',
  'Other Edible Food',
];

export const ORGANISATION_TYPES: OrganisationType[] = [
  'NGO',
  'Orphanage',
  'Old-Age Home',
  'Homeless Shelter',
  'Community Kitchen',
  'Food Distribution Organisation',
  'Verified Food Recipient',
];

export const DONATION_STATUSES: DonationStatus[] = [
  'Available',
  'Interest Received',
  'Accepted',
  'Pickup Scheduled',
  'Collected',
  'Completed',
  'Cancelled',
];

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  organisationId: number | null;
  createdAt: string;
}

export interface Organisation {
  id: number;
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
  isDemo: boolean;
  notes: string;
  ownerUserId: number | null;
  createdAt: string;
  distanceKm?: number;
}

export interface DonationEvent {
  id: number;
  donationId: number;
  status: DonationStatus;
  actorName: string;
  actorRole: string;
  note: string;
  createdAt: string;
}

export interface Donation {
  id: number;
  donationCode: string;
  donorUserId: number | null;
  donorName: string;
  contactPerson: string;
  phone: string;
  email: string;
  foodName: string;
  foodCategory: FoodCategory;
  foodDescription: string;
  quantityKg: number;
  preparedAt: string;
  bestBefore: string;
  storageConditions: string;
  pickupAddress: string;
  city: string;
  state: string;
  pincode: string;
  pickupAvailability: string;
  latitude: number;
  longitude: number;
  status: DonationStatus;
  claimedByOrgId: number | null;
  claimedByOrgName: string | null;
  interestedOrgIds: number[];
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  events?: DonationEvent[];
}

export interface RecommendationBuckets {
  tierA_nearby: Organisation[];
  tierB_city: Organisation[];
  tierC_nearbyCities: Organisation[];
  totalSuitable: number;
  nearbyUnsuitableCount: number;
}

export interface ImpactStatsBreakdown {
  totalDonations: number;
  totalRescuedKg: number;
  totalPledgedKg: number;
  completedDonations: number;
  activeDonations: number;
  participatingOrgs: number;
  verifiedOrgs: number;
}

export interface ImpactStatsResponse {
  real: ImpactStatsBreakdown;
  demo: ImpactStatsBreakdown;
  combined: ImpactStatsBreakdown;
  byCategory: { category: FoodCategory; count: number; totalKg: number; isDemoCount: number }[];
  byCity: { city: string; count: number; totalKg: number }[];
  recentEvents: {
    id: number;
    donationCode: string;
    foodName: string;
    status: DonationStatus;
    actorName: string;
    note: string;
    isDemo: boolean;
    createdAt: string;
  }[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}
