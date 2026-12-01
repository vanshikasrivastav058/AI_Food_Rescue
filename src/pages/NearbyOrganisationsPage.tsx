import { useEffect, useState } from 'react';
import { LocateFixed, MapPin, Search } from 'lucide-react';
import { api } from '../api';
import { OrgRecommendationsView } from '../components/OrgRecommendationsView';
import { RescueMap } from '../components/RescueMap';
import { FOOD_CATEGORIES, type FoodCategory, type RecommendationBuckets } from '../types';
import { INDIA_CITY_PRESETS, lookupFallbackIndianCity } from '../utils/geo';

export function NearbyOrganisationsPage() {
  const [cityInput, setCityInput] = useState('Lucknow');
  const [pincodeInput, setPincodeInput] = useState('226001');
  const [lat, setLat] = useState<number>(26.8467);
  const [lng, setLng] = useState<number>(80.9462);
  const [category, setCategory] = useState<FoodCategory | ''>('');
  const [quantityKg, setQuantityKg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const [buckets, setBuckets] = useState<RecommendationBuckets>({
    tierA_nearby: [],
    tierB_city: [],
    tierC_nearbyCities: [],
    totalSuitable: 0,
    nearbyUnsuitableCount: 0,
  });

  const fetchMatches = async (nextLat = lat, nextLng = lng) => {
    setLoading(true);
    try {
      const data = await api.matchOrganisations({
        lat: nextLat,
        lng: nextLng,
        category,
        quantityKg: quantityKg ? Number(quantityKg) : undefined,
      });
      setBuckets(data);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to fetch recommendations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMatches(lat, lng);
  }, [lat, lng, category]);

  const handlePreset = (cityName: string) => {
    const preset = INDIA_CITY_PRESETS.find((c) => c.city === cityName);
    if (!preset) return;
    setCityInput(preset.city);
    setPincodeInput(preset.samplePincode);
    setLat(preset.latitude);
    setLng(preset.longitude);
    setStatusMsg(`Showing organisations near ${preset.city}, ${preset.state}.`);
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setStatusMsg('Browser geolocation is unavailable. Use city search or click on the map.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextLat = Math.round(pos.coords.latitude * 10000) / 10000;
        const nextLng = Math.round(pos.coords.longitude * 10000) / 10000;
        setLat(nextLat);
        setLng(nextLng);
        try {
          const rev = await api.geocodeReverse(nextLat, nextLng);
          if (rev.city) setCityInput(rev.city);
          if (rev.pincode) setPincodeInput(rev.pincode);
        } catch {
          // ignore
        }
        setStatusMsg(`Detected your location (${nextLat}, ${nextLng}).`);
      },
      (err) => {
        setStatusMsg(`Location permission denied (${err.message}). Enter city/PIN below.`);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSearchLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    try {
      const res = await api.geocodeSearch({ city: cityInput, pincode: pincodeInput });
      setLat(res.latitude);
      setLng(res.longitude);
      setStatusMsg(`Centered search on ${res.displayName || cityInput} (${res.latitude}, ${res.longitude}).`);
    } catch {
      const local = lookupFallbackIndianCity(cityInput, pincodeInput);
      if (local) {
        setLat(local.latitude);
        setLng(local.longitude);
        setStatusMsg(`Centered search on ${local.city}, ${local.state}.`);
      } else {
        setStatusMsg('Could not resolve that city/PIN. Try a major city name or click the map.');
      }
    }
  };

  const allOrgs = [
    ...buckets.tierA_nearby,
    ...buckets.tierB_city,
    ...buckets.tierC_nearbyCities,
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-2 max-w-3xl">
        <h1 className="text-3xl sm:text-4xl font-bold text-[#355B45]">
          Nearby Recipient Organisations
        </h1>
        <p className="text-base text-[#55705F]">
          Discover NGOs, orphanages, old-age homes, homeless shelters, and community kitchens across
          India, automatically sorted by Haversine distance into Nearby (&le;10 km), Same City
          (10–30 km), and Nearby Cities (&gt;30 km).
        </p>
      </div>

      {/* Location Search & Filter Controls */}
      <div className="rounded-2xl border border-[#C9DFCF] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-[#55705F]">Test Any City Across India:</span>
            {['Lucknow', 'Chennai', 'New Delhi', 'Kanpur', 'Mumbai', 'Bengaluru'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => handlePreset(c)}
                className={`px-3 py-1.5 rounded-lg border font-medium transition-colors cursor-pointer ${
                  cityInput.toLowerCase() === c.toLowerCase()
                    ? 'bg-[#355B45] text-[#FAFAF5] border-[#355B45]'
                    : 'bg-[#FAFAF5] text-[#355B45] border-[#C9DFCF] hover:bg-[#E8F0E8]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleDetectLocation}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#DDEFE5] text-[#22392B] text-xs font-semibold hover:bg-[#C9DFCF] cursor-pointer"
          >
            <LocateFixed className="w-4 h-4" />
            Use My GPS Location
          </button>
        </div>

        <form
          onSubmit={handleSearchLocation}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
        >
          <label className="lg:col-span-2 block space-y-1 text-xs font-medium text-[#22392B]">
            <span>City / Area Name</span>
            <div className="relative">
              <MapPin className="w-4 h-4 text-[#55705F] absolute left-3 top-2.5" />
              <input
                type="text"
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
                placeholder="e.g., Lucknow, Chennai, Delhi"
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] text-sm"
              />
            </div>
          </label>

          <label className="block space-y-1 text-xs font-medium text-[#22392B]">
            <span>PIN Code</span>
            <input
              type="text"
              maxLength={6}
              value={pincodeInput}
              onChange={(e) => setPincodeInput(e.target.value)}
              placeholder="226001"
              className="w-full px-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] text-sm font-mono-num"
            />
          </label>

          <label className="block space-y-1 text-xs font-medium text-[#22392B]">
            <span>Food Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as FoodCategory | '')}
              className="w-full px-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] text-sm"
            >
              <option value="">Any Category</option>
              {FOOD_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs font-medium text-[#22392B]">
            <span>Min Capacity (kg)</span>
            <input
              type="number"
              min="0"
              value={quantityKg}
              onChange={(e) => setQuantityKg(e.target.value)}
              placeholder="e.g., 25"
              className="w-full px-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] text-sm font-mono-num"
            />
          </label>

          <button
            type="submit"
            onClick={() => fetchMatches(lat, lng)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#355B45] text-[#FAFAF5] text-sm font-semibold hover:bg-[#294735] cursor-pointer"
          >
            <Search className="w-4 h-4" />
            Search
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#55705F] pt-1">
          <span>{statusMsg || `Centered at coordinates ${lat.toFixed(4)}, ${lng.toFixed(4)}`}</span>
          <span className="font-mono-num">
            {loading ? 'Calculating distances...' : `${buckets.totalSuitable} suitable organisations found`}
          </span>
        </div>
      </div>

      {/* Interactive Map */}
      <RescueMap
        centerLat={lat}
        centerLng={lng}
        pickupLabel={`Search Center: ${cityInput || 'Custom Coordinates'}`}
        organisations={allOrgs}
        heightClass="h-96"
        onMapClick={(nextLat, nextLng) => {
          setLat(nextLat);
          setLng(nextLng);
          setStatusMsg(`Map pin moved to ${nextLat}, ${nextLng}. Recalculating distances.`);
        }}
      />

      {/* Three-Tier Organised Recommendations */}
      <OrgRecommendationsView buckets={buckets} />
    </div>
  );
}
