import type { FoodCategory, Organisation, RecommendationBuckets } from '../types';

const EARTH_RADIUS_KM = 6371;

export function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Great-circle distance between two coordinates using the Haversine formula.
 * Returns distance in kilometres rounded to 1 decimal place.
 */
export function calculateHaversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 10) / 10;
}

export function recommendOrganisations(
  organisations: Organisation[],
  pickupLat: number,
  pickupLng: number,
  category?: FoodCategory | '',
  quantityKg?: number
): RecommendationBuckets {
  const seenIds = new Set<number>();
  const tierA_nearby: Organisation[] = [];
  const tierB_city: Organisation[] = [];
  const tierC_nearbyCities: Organisation[] = [];
  let nearbyUnsuitableCount = 0;

  const withDistances = organisations
    .filter((org) => {
      if (seenIds.has(org.id)) return false;
      seenIds.add(org.id);
      return true;
    })
    .map((org) => ({
      ...org,
      distanceKm: calculateHaversineKm(pickupLat, pickupLng, org.latitude, org.longitude),
    }))
    .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));

  for (const org of withDistances) {
    const dist = org.distanceKm ?? 9999;
    const isAvailable = org.availabilityStatus !== 'Unavailable';
    const matchesCategory = !category || org.acceptedCategories.includes(category);
    const matchesCapacity = !quantityKg || quantityKg <= 0 || org.capacityKg >= quantityKg;

    if (!isAvailable || !matchesCategory || !matchesCapacity) {
      if (dist <= 10) {
        nearbyUnsuitableCount += 1;
      }
      continue;
    }

    if (dist <= 10) {
      tierA_nearby.push(org);
    } else if (dist <= 30) {
      tierB_city.push(org);
    } else {
      tierC_nearbyCities.push(org);
    }
  }

  // Sort verified organisations slightly ahead only when distance is virtually equal (< 0.5 km), otherwise strictly nearest first
  const sortByPriority = (a: Organisation, b: Organisation) => {
    const diff = (a.distanceKm ?? 0) - (b.distanceKm ?? 0);
    if (Math.abs(diff) < 0.3 && a.verified !== b.verified) {
      return a.verified ? -1 : 1;
    }
    return diff;
  };

  tierA_nearby.sort(sortByPriority);
  tierB_city.sort(sortByPriority);
  tierC_nearbyCities.sort(sortByPriority);

  return {
    tierA_nearby,
    tierB_city,
    tierC_nearbyCities: tierC_nearbyCities.slice(0, 15),
    totalSuitable: tierA_nearby.length + tierB_city.length + Math.min(tierC_nearbyCities.length, 15),
    nearbyUnsuitableCount,
  };
}

export interface CityPreset {
  city: string;
  state: string;
  pincodePrefix: string;
  samplePincode: string;
  latitude: number;
  longitude: number;
}

/**
 * Fallback coordinate directory across India when live Nominatim geocoding is
 * offline or rate-limited, or for quick test presets.
 */
export const INDIA_CITY_PRESETS: CityPreset[] = [
  { city: 'Lucknow', state: 'Uttar Pradesh', pincodePrefix: '226', samplePincode: '226001', latitude: 26.8467, longitude: 80.9462 },
  { city: 'Chennai', state: 'Tamil Nadu', pincodePrefix: '600', samplePincode: '600017', latitude: 13.0418, longitude: 80.2341 },
  { city: 'New Delhi', state: 'Delhi', pincodePrefix: '110', samplePincode: '110001', latitude: 28.6315, longitude: 77.2167 },
  { city: 'Delhi', state: 'Delhi', pincodePrefix: '110', samplePincode: '110001', latitude: 28.6315, longitude: 77.2167 },
  { city: 'Noida', state: 'Uttar Pradesh', pincodePrefix: '201', samplePincode: '201301', latitude: 28.5355, longitude: 77.3910 },
  { city: 'Gurugram', state: 'Haryana', pincodePrefix: '122', samplePincode: '122002', latitude: 28.4595, longitude: 77.0266 },
  { city: 'Faridabad', state: 'Haryana', pincodePrefix: '121', samplePincode: '121001', latitude: 28.4089, longitude: 77.3178 },
  { city: 'Kanpur', state: 'Uttar Pradesh', pincodePrefix: '208', samplePincode: '208001', latitude: 26.4499, longitude: 80.3319 },
  { city: 'Barabanki', state: 'Uttar Pradesh', pincodePrefix: '225', samplePincode: '225001', latitude: 26.9267, longitude: 81.1890 },
  { city: 'Unnao', state: 'Uttar Pradesh', pincodePrefix: '209', samplePincode: '209801', latitude: 26.5393, longitude: 80.4878 },
  { city: 'Tambaram', state: 'Tamil Nadu', pincodePrefix: '600', samplePincode: '600045', latitude: 12.9249, longitude: 80.1000 },
  { city: 'Chengalpattu', state: 'Tamil Nadu', pincodePrefix: '603', samplePincode: '603001', latitude: 12.6921, longitude: 79.9760 },
  { city: 'Kanchipuram', state: 'Tamil Nadu', pincodePrefix: '631', samplePincode: '631501', latitude: 12.8342, longitude: 79.7036 },
  { city: 'Bengaluru', state: 'Karnataka', pincodePrefix: '560', samplePincode: '560001', latitude: 12.9716, longitude: 77.5946 },
  { city: 'Mumbai', state: 'Maharashtra', pincodePrefix: '400', samplePincode: '400001', latitude: 19.0760, longitude: 72.8777 },
  { city: 'Pune', state: 'Maharashtra', pincodePrefix: '411', samplePincode: '411001', latitude: 18.5204, longitude: 73.8567 },
  { city: 'Hyderabad', state: 'Telangana', pincodePrefix: '500', samplePincode: '500001', latitude: 17.3850, longitude: 78.4867 },
  { city: 'Kolkata', state: 'West Bengal', pincodePrefix: '700', samplePincode: '700001', latitude: 22.5726, longitude: 88.3639 },
  { city: 'Jaipur', state: 'Rajasthan', pincodePrefix: '302', samplePincode: '302001', latitude: 26.9124, longitude: 75.7873 },
  { city: 'Ahmedabad', state: 'Gujarat', pincodePrefix: '380', samplePincode: '380001', latitude: 23.0225, longitude: 72.5714 },
  { city: 'Chandigarh', state: 'Chandigarh', pincodePrefix: '160', samplePincode: '160001', latitude: 30.7333, longitude: 76.7794 },
  { city: 'Bhopal', state: 'Madhya Pradesh', pincodePrefix: '462', samplePincode: '462001', latitude: 23.2599, longitude: 77.4126 },
  { city: 'Patna', state: 'Bihar', pincodePrefix: '800', samplePincode: '800001', latitude: 25.5941, longitude: 85.1376 },
  { city: 'Kochi', state: 'Kerala', pincodePrefix: '682', samplePincode: '682001', latitude: 9.9312, longitude: 76.2673 },
];

export function lookupFallbackIndianCity(
  city?: string,
  pincode?: string
): CityPreset | null {
  const cleanPin = (pincode || '').trim();
  const cleanCity = (city || '').trim().toLowerCase();

  if (cleanCity) {
    const exactCity = INDIA_CITY_PRESETS.find(
      (p) => p.city.toLowerCase() === cleanCity || cleanCity.includes(p.city.toLowerCase())
    );
    if (exactCity) return exactCity;
  }

  if (cleanPin.length >= 3) {
    const prefix = cleanPin.slice(0, 3);
    const byPin = INDIA_CITY_PRESETS.find((p) => p.pincodePrefix === prefix);
    if (byPin) return byPin;
  }

  return null;
}
