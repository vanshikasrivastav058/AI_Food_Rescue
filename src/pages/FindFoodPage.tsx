import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  HeartHandshake,
  MapPin,
  Phone,
  Search,
  Truck,
} from 'lucide-react';
import { api } from '../api';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import type { PageId } from '../routes';
import {
  DONATION_STATUSES,
  FOOD_CATEGORIES,
  type Donation,
  type DonationStatus,
} from '../types';

interface FindFoodPageProps {
  onNavigate: (page: PageId) => void;
}

export function FindFoodPage({ onNavigate }: FindFoodPageProps) {
  const { user, organisation } = useAuth();

  const [donations, setDonations] = useState<Donation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Filters
  const [searchCity, setSearchCity] = useState('');
  const [category, setCategory] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [minQty, setMinQty] = useState('');
  const [maxQty, setMaxQty] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadDonations = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.listDonations({
        city: searchCity || undefined,
        category: category || undefined,
        status: statusFilter || undefined,
        minQty: minQty ? Number(minQty) : undefined,
        maxQty: maxQty ? Number(maxQty) : undefined,
      });
      setDonations(data.donations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load food listings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDonations();
  }, [category, statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadDonations();
  };

  const handleInterest = async (donation: Donation) => {
    setBusyId(donation.id);
    setFeedback('');
    setError('');
    try {
      const res = await api.expressInterest(donation.id);
      setDonations((prev) => prev.map((d) => (d.id === donation.id ? res.donation : d)));
      setFeedback(`Interest recorded for ${donation.donationCode}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not express interest.');
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusChange = async (donation: Donation, nextStatus: DonationStatus) => {
    setBusyId(donation.id);
    setFeedback('');
    setError('');
    try {
      const res = await api.updateDonationStatus(donation.id, nextStatus);
      setDonations((prev) => prev.map((d) => (d.id === donation.id ? res.donation : d)));
      setFeedback(`Updated ${donation.donationCode} to "${nextStatus}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setBusyId(null);
    }
  };

  const isRecipient = user?.role === 'recipient';
  const isAdmin = user?.role === 'admin';
  const canExpressInterest = isRecipient || isAdmin;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <h1 className="text-3xl sm:text-4xl font-bold text-[#355B45]">Find Available Food</h1>
          <p className="text-base text-[#55705F]">
            Browse surplus food donations across India. Filter by location, food category, and
            weight, check preparation and safe-use deadlines, and coordinate pickup.
          </p>
        </div>
        {!user && (
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="px-4 py-2.5 rounded-xl bg-[#355B45] text-[#FAFAF5] text-xs font-semibold hover:bg-[#294735] cursor-pointer self-start md:self-auto"
          >
            Sign In as Recipient Organisation
          </button>
        )}
      </div>

      {isRecipient && organisation && !organisation.verified && (
        <div className="rounded-xl border border-[#DFD5C0] bg-[#F2EDE3] p-4 text-sm text-[#5C4B28]">
          Your organisation (<strong>{organisation.name}</strong>) is currently pending
          administrator verification. You can express interest in donations now; formal acceptance
          is enabled once verified.
        </div>
      )}

      {/* Filter Bar */}
      <form
        onSubmit={handleSearchSubmit}
        className="rounded-2xl border border-[#C9DFCF] bg-white p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
      >
        <label className="lg:col-span-2 block space-y-1 text-xs font-medium text-[#22392B]">
          <span>Location (City or State)</span>
          <div className="relative">
            <Search className="w-4 h-4 text-[#55705F] absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchCity}
              onChange={(e) => setSearchCity(e.target.value)}
              placeholder="e.g., Lucknow, Chennai, Delhi"
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] text-sm focus:outline-none focus:border-[#355B45]"
            />
          </div>
        </label>

        <label className="block space-y-1 text-xs font-medium text-[#22392B]">
          <span>Food Category</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] text-sm focus:outline-none focus:border-[#355B45]"
          >
            <option value="">All Categories</option>
            {FOOD_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1 text-xs font-medium text-[#22392B]">
          <span>Status</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] text-sm focus:outline-none focus:border-[#355B45]"
          >
            <option value="">All Statuses</option>
            {DONATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="block space-y-1 text-xs font-medium text-[#22392B]">
            <span>Min kg</span>
            <input
              type="number"
              min="0"
              value={minQty}
              onChange={(e) => setMinQty(e.target.value)}
              placeholder="0"
              className="w-full px-2.5 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] text-sm font-mono-num"
            />
          </label>
          <label className="block space-y-1 text-xs font-medium text-[#22392B]">
            <span>Max kg</span>
            <input
              type="number"
              min="0"
              value={maxQty}
              onChange={(e) => setMaxQty(e.target.value)}
              placeholder="Any"
              className="w-full px-2.5 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] text-sm font-mono-num"
            />
          </label>
        </div>

        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-[#355B45] text-[#FAFAF5] text-sm font-semibold hover:bg-[#294735] cursor-pointer"
        >
          Apply Filters
        </button>
      </form>

      {feedback && (
        <div className="rounded-xl border border-[#B4D4BF] bg-[#DDEFE5] p-3.5 text-sm text-[#22392B] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#355B45] shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[#E2C9C4] bg-[#F5ECEA] p-3.5 text-sm text-[#7B3A33] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-60 rounded-2xl border border-[#C9DFCF] bg-white animate-pulse p-6"
            />
          ))}
        </div>
      ) : donations.length === 0 ? (
        <div className="rounded-2xl border border-[#C9DFCF] bg-white p-10 text-center space-y-3">
          <h2 className="text-lg font-semibold text-[#355B45]">No matching donations found</h2>
          <p className="text-sm text-[#55705F]">
            Try clearing your city or quantity filters to view all available listings.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchCity('');
              setCategory('');
              setStatusFilter('');
              setMinQty('');
              setMaxQty('');
              setTimeout(loadDonations, 50);
            }}
            className="px-4 py-2 rounded-lg bg-[#E8F0E8] text-[#355B45] text-xs font-semibold hover:bg-[#DDEFE5] cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {donations.map((d) => {
            const alreadyInterested =
              organisation && d.interestedOrgIds.includes(organisation.id);
            const isClaimedByMe = organisation && d.claimedByOrgId === organisation.id;
            const canAccept =
              (isAdmin || (isRecipient && organisation?.verified)) &&
              (d.status === 'Available' || d.status === 'Interest Received');
            const canAdvance =
              (isAdmin || isClaimedByMe) &&
              (d.status === 'Accepted' ||
                d.status === 'Pickup Scheduled' ||
                d.status === 'Collected');

            return (
              <article
                key={d.id}
                className="rounded-2xl border border-[#C9DFCF] bg-white p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-[#55705F]">
                      <span className="font-mono-num font-semibold text-[#355B45]">
                        {d.donationCode}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{d.foodCategory}</span>
                      {d.isDemo && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-semibold text-[#6F5328]">DEMO DATA</span>
                        </>
                      )}
                    </div>
                    <StatusBadge status={d.status} />
                  </div>

                  <div>
                    <h2 className="text-lg font-bold text-[#22392B]">{d.foodName}</h2>
                    <p className="text-xs text-[#55705F] mt-0.5">
                      Donor: {d.donorName} · Contact: {d.contactPerson}
                    </p>
                  </div>

                  <p className="text-sm text-[#22392B] leading-relaxed">{d.foodDescription}</p>

                  <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-[#FAFAF5] border border-[#E8F0E8] p-3 text-xs">
                    <div>
                      <span className="text-[#55705F] block">Quantity</span>
                      <span className="font-mono-num font-semibold text-[#355B45] text-sm">
                        {d.quantityKg} kg
                      </span>
                    </div>
                    <div>
                      <span className="text-[#55705F] block">Storage</span>
                      <span className="text-[#22392B] font-medium">{d.storageConditions}</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#355B45] shrink-0 mt-0.5" />
                      <div>
                        <span className="text-[#55705F] block">Prepared</span>
                        <span className="text-[#22392B]">
                          {new Date(d.preparedAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <CalendarClock className="w-3.5 h-3.5 text-[#355B45] shrink-0 mt-0.5" />
                      <div>
                        <span className="text-[#55705F] block">Safe-Use Deadline</span>
                        <span className="text-[#22392B] font-medium">
                          {new Date(d.bestBefore).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1 text-xs text-[#55705F]">
                    <div className="flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#355B45] shrink-0 mt-0.5" />
                      <span>
                        {d.pickupAddress}, {d.city}, {d.state} – {d.pincode} ({d.pickupAvailability})
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-[#355B45] shrink-0" />
                      <span>{d.phone}</span>
                    </div>
                    {d.claimedByOrgName && (
                      <div className="text-[#355B45] font-semibold pt-1">
                        Claimed by: {d.claimedByOrgName}
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Bar */}
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#E8F0E8]">
                  {canExpressInterest &&
                    (d.status === 'Available' || d.status === 'Interest Received') &&
                    !alreadyInterested && (
                      <button
                        type="button"
                        disabled={busyId === d.id}
                        onClick={() => handleInterest(d)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#DDEFE5] text-[#22392B] text-xs font-semibold hover:bg-[#C9DFCF] disabled:opacity-50 cursor-pointer"
                      >
                        <HeartHandshake className="w-3.5 h-3.5" />
                        Express Interest
                      </button>
                    )}

                  {canAccept && (
                    <button
                      type="button"
                      disabled={busyId === d.id}
                      onClick={() => handleStatusChange(d, 'Accepted')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#355B45] text-[#FAFAF5] text-xs font-semibold hover:bg-[#294735] disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Accept Donation
                    </button>
                  )}

                  {canAdvance && d.status === 'Accepted' && (
                    <button
                      type="button"
                      disabled={busyId === d.id}
                      onClick={() => handleStatusChange(d, 'Pickup Scheduled')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#E8F0E8] text-[#355B45] text-xs font-semibold hover:bg-[#DDEFE5] cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      Mark Pickup Scheduled
                    </button>
                  )}

                  {canAdvance && d.status === 'Pickup Scheduled' && (
                    <button
                      type="button"
                      disabled={busyId === d.id}
                      onClick={() => handleStatusChange(d, 'Collected')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#DDEFE5] text-[#22392B] text-xs font-semibold hover:bg-[#C9DFCF] cursor-pointer"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      Mark Collected
                    </button>
                  )}

                  {canAdvance && d.status === 'Collected' && (
                    <button
                      type="button"
                      disabled={busyId === d.id}
                      onClick={() => handleStatusChange(d, 'Completed')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#355B45] text-[#FAFAF5] text-xs font-semibold hover:bg-[#294735] cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Completed
                    </button>
                  )}

                  {!canExpressInterest && d.status === 'Available' && (
                    <span className="text-xs text-[#55705F]">
                      Sign in with a Recipient Organisation account to claim or express interest.
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
