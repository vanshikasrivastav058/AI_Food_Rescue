import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  LocateFixed,
  MapPin,
  Search,
  Send,
} from 'lucide-react';
import { api } from '../api';
import { OrgRecommendationsView } from '../components/OrgRecommendationsView';
import { RescueMap } from '../components/RescueMap';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import {
  FOOD_CATEGORIES,
  type Donation,
  type FoodCategory,
  type Organisation,
  type RecommendationBuckets,
} from '../types';
import { INDIA_CITY_PRESETS, lookupFallbackIndianCity } from '../utils/geo';

function toLocalInputString(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function DonateFoodPage() {
  const { user } = useAuth();
  const now = new Date();
  const defaultBestBefore = new Date(now.getTime() + 5 * 3600 * 1000);

  const [donorName, setDonorName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [foodName, setFoodName] = useState('');
  const [foodCategory, setFoodCategory] = useState<FoodCategory>('Cooked Meals');
  const [foodDescription, setFoodDescription] = useState('');
  const [quantityKg, setQuantityKg] = useState('15');
  const [preparedAt, setPreparedAt] = useState(toLocalInputString(now));
  const [bestBefore, setBestBefore] = useState(toLocalInputString(defaultBestBefore));
  const [storageConditions, setStorageConditions] = useState('Kept covered in clean food-grade containers');
  const [pickupAddress, setPickupAddress] = useState('');
  const [city, setCity] = useState('Lucknow');
  const [stateName, setStateName] = useState('Uttar Pradesh');
  const [pincode, setPincode] = useState('226001');
  const [pickupAvailability, setPickupAvailability] = useState('Available for pickup within 3 hours');
  const [latitude, setLatitude] = useState<number>(26.8467);
  const [longitude, setLongitude] = useState<number>(80.9462);

  const [geoMessage, setGeoMessage] = useState<string>('');
  const [geoLoading, setGeoLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [submittedDonation, setSubmittedDonation] = useState<Donation | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendationBuckets | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);
  const [actionMessage, setActionMessage] = useState('');

  // Track donation by unique code
  const [trackCode, setTrackCode] = useState('');
  const [trackedDonation, setTrackedDonation] = useState<Donation | null>(null);
  const [trackError, setTrackError] = useState('');
  const [myDonations, setMyDonations] = useState<Donation[]>([]);

  useEffect(() => {
    if (user) {
      setDonorName((prev) => prev || user.name);
      setContactPerson((prev) => prev || user.name);
      setPhone((prev) => prev || user.phone);
      setEmail((prev) => prev || user.email);
      if (user.role === 'donor') {
        api
          .listDonations({ mine: true })
          .then((d) => setMyDonations(d.donations))
          .catch(() => {});
      }
    }
  }, [user]);

  const applyCityPreset = (presetCity: string) => {
    const preset = INDIA_CITY_PRESETS.find((c) => c.city === presetCity);
    if (!preset) return;
    setCity(preset.city);
    setStateName(preset.state);
    setPincode(preset.samplePincode);
    setLatitude(preset.latitude);
    setLongitude(preset.longitude);
    setGeoMessage(`Coordinates set to ${preset.city}, ${preset.state} (${preset.latitude}, ${preset.longitude}).`);
  };

  const handleDetectLocation = () => {
    setError('');
    if (!navigator.geolocation) {
      setGeoMessage('Browser geolocation is not supported. Please enter address or select a city preset.');
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Math.round(pos.coords.latitude * 10000) / 10000;
        const lng = Math.round(pos.coords.longitude * 10000) / 10000;
        setLatitude(lat);
        setLongitude(lng);
        try {
          const rev = await api.geocodeReverse(lat, lng);
          if (rev.address) setPickupAddress(rev.address);
          if (rev.city) setCity(rev.city);
          if (rev.state) setStateName(rev.state);
          if (rev.pincode) setPincode(rev.pincode);
          setGeoMessage(`Detected current location (${lat}, ${lng}).`);
        } catch {
          setGeoMessage(`Detected coordinates (${lat}, ${lng}). Please verify city and PIN code.`);
        } finally {
          setGeoLoading(false);
        }
      },
      (err) => {
        setGeoLoading(false);
        setGeoMessage(
          `Location permission unavailable (${err.message}). Enter your address or click "Locate Address".`
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleLocateAddress = async () => {
    setError('');
    setGeoLoading(true);
    try {
      const res = await api.geocodeSearch({
        q: pickupAddress,
        city,
        state: stateName,
        pincode,
      });
      setLatitude(res.latitude);
      setLongitude(res.longitude);
      setGeoMessage(
        `Located pickup coordinates (${res.latitude}, ${res.longitude}) via ${
          res.source === 'nominatim' ? 'OpenStreetMap' : 'India City Directory'
        }.`
      );
    } catch {
      const local = lookupFallbackIndianCity(city, pincode);
      if (local) {
        setLatitude(local.latitude);
        setLongitude(local.longitude);
        setGeoMessage(`Matched ${local.city}, ${local.state} (${local.latitude}, ${local.longitude}).`);
      } else {
        setGeoMessage('Could not auto-locate. Please click on the map or enter latitude/longitude manually.');
      }
    } finally {
      setGeoLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setActionMessage('');

    const qty = Number(quantityKg);
    if (!Number.isFinite(qty) || qty <= 0) {
      setError('Available quantity must be greater than 0 kg.');
      return;
    }
    if (!/^\d{6}$/.test(pincode.trim())) {
      setError('Please enter a valid 6-digit Indian PIN code.');
      return;
    }
    if (new Date(bestBefore).getTime() <= new Date(preparedAt).getTime()) {
      setError('Best-before deadline must be after the food preparation date and time.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await api.createDonation({
        donorName,
        contactPerson,
        phone,
        email,
        foodName,
        foodCategory,
        foodDescription,
        quantityKg: qty,
        preparedAt: new Date(preparedAt).toISOString(),
        bestBefore: new Date(bestBefore).toISOString(),
        storageConditions,
        pickupAddress,
        city,
        state: stateName,
        pincode,
        pickupAvailability,
        latitude,
        longitude,
      });

      setSubmittedDonation(result.donation);
      setRecommendations(result.recommendations);
      setTrackCode(result.donation.donationCode);
      setTrackedDonation(result.donation);

      if (user?.role === 'donor') {
        const mine = await api.listDonations({ mine: true });
        setMyDonations(mine.donations);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit donation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrackLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError('');
    if (!trackCode.trim()) return;
    try {
      const res = await api.getDonation(trackCode.trim());
      setTrackedDonation(res.donation);
      setRecommendations(res.recommendations);
    } catch (err) {
      setTrackedDonation(null);
      setTrackError(err instanceof Error ? err.message : 'Donation not found.');
    }
  };

  const handleExpressInterest = async (org: Organisation) => {
    if (!submittedDonation) return;
    setActionLoadingId(org.id);
    setActionMessage('');
    try {
      const res = await api.expressInterest(
        submittedDonation.id,
        `Interest expressed by ${org.name}`,
        org.id
      );
      setSubmittedDonation(res.donation);
      setActionMessage(`Interest recorded for ${org.name}.`);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleAcceptDonation = async (org: Organisation) => {
    if (!submittedDonation) return;
    setActionLoadingId(org.id);
    setActionMessage('');
    try {
      const res = await api.updateDonationStatus(
        submittedDonation.id,
        'Accepted',
        `Accepted by ${org.name}`,
        org.id
      );
      setSubmittedDonation(res.donation);
      setActionMessage(`Donation formally accepted by ${org.name}.`);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDonorCancel = async (donationId: number) => {
    try {
      const res = await api.updateDonationStatus(donationId, 'Cancelled', 'Cancelled by donor');
      if (submittedDonation?.id === donationId) setSubmittedDonation(res.donation);
      if (trackedDonation?.id === donationId) setTrackedDonation(res.donation);
      setMyDonations((prev) => prev.map((d) => (d.id === donationId ? res.donation : d)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update status.');
    }
  };

  const allMatchedOrgs = recommendations
    ? [
        ...recommendations.tierA_nearby,
        ...recommendations.tierB_city,
        ...recommendations.tierC_nearbyCities,
      ]
    : [];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-12">
      {/* Header */}
      <div className="space-y-2 max-w-3xl">
        <h1 className="text-3xl sm:text-4xl font-bold text-[#355B45]">Donate Surplus Food</h1>
        <p className="text-base text-[#55705F]">
          Submit details of edible surplus food. Once saved, our location engine finds verified
          recipient organisations sorted by distance across Nearby (&le;10 km), Same City (10–30 km),
          and Nearby Cities (&gt;30 km).
        </p>
      </div>

      {/* Donation Form + Live Map Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-2xl border border-[#C9DFCF] bg-white p-6 sm:p-8 space-y-6"
        >
          <div className="border-b border-[#E8F0E8] pb-3">
            <h2 className="text-lg font-semibold text-[#355B45]">1. Donor &amp; Contact Details</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Donor / Restaurant Name *</span>
              <input
                type="text"
                required
                value={donorName}
                onChange={(e) => setDonorName(e.target.value)}
                placeholder="e.g., Green Leaf Caterers"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] focus:outline-none focus:border-[#355B45]"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Contact Person *</span>
              <input
                type="text"
                required
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="Full name"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] focus:outline-none focus:border-[#355B45]"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Phone Number *</span>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] focus:outline-none focus:border-[#355B45]"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Email Address *</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] focus:outline-none focus:border-[#355B45]"
              />
            </label>
          </div>

          <div className="border-b border-[#E8F0E8] pb-3 pt-2">
            <h2 className="text-lg font-semibold text-[#355B45]">2. Food &amp; Safety Information</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Food Name *</span>
              <input
                type="text"
                required
                value={foodName}
                onChange={(e) => setFoodName(e.target.value)}
                placeholder="e.g., Vegetarian Pulao, Dal & Rotis"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] focus:outline-none focus:border-[#355B45]"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Food Category *</span>
              <select
                value={foodCategory}
                onChange={(e) => setFoodCategory(e.target.value as FoodCategory)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] focus:outline-none focus:border-[#355B45]"
              >
                {FOOD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="sm:col-span-2 block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Food Description *</span>
              <textarea
                required
                rows={2}
                value={foodDescription}
                onChange={(e) => setFoodDescription(e.target.value)}
                placeholder="Describe items, packaging (vessels/boxes), vegetarian/non-veg status, and allergen notes."
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] focus:outline-none focus:border-[#355B45]"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Available Quantity (kg) *</span>
              <input
                type="number"
                required
                min="0.5"
                step="0.5"
                value={quantityKg}
                onChange={(e) => setQuantityKg(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] font-mono-num focus:outline-none focus:border-[#355B45]"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Storage Conditions *</span>
              <input
                type="text"
                required
                value={storageConditions}
                onChange={(e) => setStorageConditions(e.target.value)}
                placeholder="e.g., Refrigerated at 4°C or Hot insulated containers"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] focus:outline-none focus:border-[#355B45]"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Preparation Date &amp; Time *</span>
              <input
                type="datetime-local"
                required
                value={preparedAt}
                onChange={(e) => setPreparedAt(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] focus:outline-none focus:border-[#355B45]"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Best-Before / Safe-Use Deadline *</span>
              <input
                type="datetime-local"
                required
                value={bestBefore}
                onChange={(e) => setBestBefore(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] focus:outline-none focus:border-[#355B45]"
              />
            </label>
          </div>

          <div className="border-b border-[#E8F0E8] pb-3 pt-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-[#355B45]">3. Pickup Location &amp; Window</h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDetectLocation}
                disabled={geoLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#DDEFE5] text-[#22392B] text-xs font-semibold hover:bg-[#C9DFCF] transition-colors cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
                Detect My Location
              </button>
              <button
                type="button"
                onClick={handleLocateAddress}
                disabled={geoLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] text-[#355B45] text-xs font-semibold hover:bg-[#E8F0E8] transition-colors cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                Locate Address
              </button>
            </div>
          </div>

          {/* Quick city presets for rapid multi-city testing */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#55705F] font-medium">Quick City Fill:</span>
            {['Lucknow', 'Chennai', 'New Delhi', 'Mumbai', 'Bengaluru'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => applyCityPreset(c)}
                className={`px-2.5 py-1 rounded-md border transition-colors cursor-pointer ${
                  city === c
                    ? 'bg-[#355B45] text-[#FAFAF5] border-[#355B45]'
                    : 'bg-[#FAFAF5] text-[#355B45] border-[#C9DFCF] hover:bg-[#E8F0E8]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          {geoMessage && (
            <div className="rounded-lg bg-[#E8F0E8] border border-[#C9DFCF] px-3.5 py-2.5 text-xs text-[#22392B]">
              {geoMessage}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="sm:col-span-2 block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Pickup Address *</span>
              <input
                type="text"
                required
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
                placeholder="Street, building/venue name, landmark"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] focus:outline-none focus:border-[#355B45]"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">City *</span>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] focus:outline-none focus:border-[#355B45]"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">State *</span>
              <input
                type="text"
                required
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] focus:outline-none focus:border-[#355B45]"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">PIN Code (6 digits) *</span>
              <input
                type="text"
                required
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] font-mono-num focus:outline-none focus:border-[#355B45]"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Pickup Availability *</span>
              <input
                type="text"
                required
                value={pickupAvailability}
                onChange={(e) => setPickupAvailability(e.target.value)}
                placeholder="e.g., Immediate until 10:00 PM"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] focus:outline-none focus:border-[#355B45]"
              />
            </label>

            <label className="block space-y-1.5 text-xs text-[#55705F]">
              <span>Latitude (auto or manual fallback)</span>
              <input
                type="number"
                step="0.0001"
                value={latitude}
                onChange={(e) => setLatitude(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] font-mono-num text-sm text-[#22392B]"
              />
            </label>

            <label className="block space-y-1.5 text-xs text-[#55705F]">
              <span>Longitude (auto or manual fallback)</span>
              <input
                type="number"
                step="0.0001"
                value={longitude}
                onChange={(e) => setLongitude(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] font-mono-num text-sm text-[#22392B]"
              />
            </label>
          </div>

          {error && (
            <div className="rounded-xl border border-[#E2C9C4] bg-[#F5ECEA] p-3.5 text-sm text-[#7B3A33] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#355B45] text-[#FAFAF5] text-sm font-semibold hover:bg-[#294735] transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            {submitting ? 'Submitting & Matching Organisations...' : 'Submit Food Donation'}
          </button>
        </form>

        {/* Right Column: Interactive Map + Donation Tracker */}
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-[#355B45]">Pickup Location Preview</h2>
            <RescueMap
              centerLat={latitude}
              centerLng={longitude}
              pickupLabel={donorName || `Pickup in ${city}`}
              organisations={allMatchedOrgs}
              heightClass="h-80"
              onMapClick={(lat, lng) => {
                setLatitude(lat);
                setLongitude(lng);
                setGeoMessage(`Adjusted coordinates on map to ${lat}, ${lng}.`);
              }}
            />
          </div>

          {/* Track Donation Status by ID */}
          <div className="rounded-2xl border border-[#C9DFCF] bg-white p-5 space-y-4">
            <div>
              <h3 className="text-base font-semibold text-[#355B45]">Track a Donation by ID</h3>
              <p className="text-xs text-[#55705F]">
                Enter any Donation ID (for example <span className="font-mono-num">AFR-DEMO-1001</span>{' '}
                or your newly generated ID).
              </p>
            </div>
            <form onSubmit={handleTrackLookup} className="flex gap-2">
              <input
                type="text"
                value={trackCode}
                onChange={(e) => setTrackCode(e.target.value)}
                placeholder="AFR-2026-XXXX"
                className="flex-1 px-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] text-sm font-mono-num focus:outline-none focus:border-[#355B45]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#355B45] text-[#FAFAF5] text-xs font-semibold hover:bg-[#294735] cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                Track
              </button>
            </form>

            {trackError && <p className="text-xs text-[#7B3A33]">{trackError}</p>}

            {trackedDonation && (
              <div className="rounded-xl border border-[#C9DFCF] bg-[#FAFAF5] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-num text-xs font-semibold text-[#355B45]">
                    {trackedDonation.donationCode}
                  </span>
                  <StatusBadge status={trackedDonation.status} />
                </div>
                <div>
                  <div className="font-semibold text-sm text-[#22392B]">
                    {trackedDonation.foodName}
                  </div>
                  <div className="text-xs text-[#55705F]">
                    {trackedDonation.foodCategory} · {trackedDonation.quantityKg} kg ·{' '}
                    {trackedDonation.city}, {trackedDonation.state}
                  </div>
                </div>
                {trackedDonation.claimedByOrgName && (
                  <div className="text-xs text-[#355B45] font-medium">
                    Accepted by: {trackedDonation.claimedByOrgName}
                  </div>
                )}
                {trackedDonation.events && trackedDonation.events.length > 0 && (
                  <div className="border-t border-[#E8F0E8] pt-2.5 space-y-1.5">
                    <div className="text-xs font-semibold text-[#355B45]">Status History</div>
                    {trackedDonation.events.map((ev) => (
                      <div key={ev.id} className="text-xs text-[#55705F] flex justify-between gap-2">
                        <span>
                          <strong className="text-[#22392B]">{ev.status}</strong> — {ev.note}
                        </span>
                        <span className="font-mono-num shrink-0">
                          {new Date(ev.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Submission Confirmation & 3-Tier Smart Recommendations */}
      {submittedDonation && recommendations && (
        <section className="rounded-2xl border border-[#9EC3AA] bg-[#DDEFE5]/45 p-6 sm:p-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#C9DFCF] pb-5">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#355B45]">
                <CheckCircle2 className="w-5 h-5" />
                Donation Saved Successfully
              </div>
              <h2 className="text-2xl font-bold text-[#355B45]">
                Donation ID:{' '}
                <span className="font-mono-num">{submittedDonation.donationCode}</span>
              </h2>
              <p className="text-sm text-[#22392B]">
                {submittedDonation.foodName} ({submittedDonation.quantityKg} kg ·{' '}
                {submittedDonation.foodCategory}) in {submittedDonation.city},{' '}
                {submittedDonation.state}.
              </p>
            </div>
            <StatusBadge status={submittedDonation.status} />
          </div>

          {actionMessage && (
            <div className="rounded-xl border border-[#C9DFCF] bg-white p-3.5 text-sm text-[#355B45] font-medium">
              {actionMessage}
            </div>
          )}

          <OrgRecommendationsView
            buckets={recommendations}
            donation={submittedDonation}
            onExpressInterest={handleExpressInterest}
            onAcceptDonation={handleAcceptDonation}
            actionLoadingId={actionLoadingId}
          />
        </section>
      )}

      {/* Donor's Submitted Donations */}
      {user?.role === 'donor' && myDonations.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-[#355B45]">Your Submitted Donations</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myDonations.map((d) => (
              <div
                key={d.id}
                className="rounded-xl border border-[#C9DFCF] bg-white p-5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-xs font-semibold text-[#355B45]">
                      {d.donationCode}
                    </span>
                    <StatusBadge status={d.status} />
                  </div>
                  <div className="font-semibold text-[#22392B]">{d.foodName}</div>
                  <div className="text-xs text-[#55705F]">
                    {d.foodCategory} · {d.quantityKg} kg · {d.city}, {d.state}
                  </div>
                  {d.claimedByOrgName && (
                    <div className="text-xs font-medium text-[#355B45]">
                      Accepted by: {d.claimedByOrgName}
                    </div>
                  )}
                </div>
                {d.status !== 'Completed' && d.status !== 'Cancelled' && (
                  <div className="flex gap-2 pt-2 border-t border-[#E8F0E8]">
                    <button
                      type="button"
                      onClick={() => handleDonorCancel(d.id)}
                      className="px-3 py-1.5 rounded-lg border border-[#E2C9C4] bg-[#F5ECEA] text-xs font-medium text-[#7B3A33] hover:opacity-90 cursor-pointer"
                    >
                      Cancel Listing
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
