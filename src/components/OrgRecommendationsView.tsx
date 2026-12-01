import { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  HeartHandshake,
  MapPin,
  Phone,
  Mail,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { Donation, Organisation, RecommendationBuckets } from '../types';
import { useAuth } from '../context/AuthContext';

interface OrgRecommendationsViewProps {
  buckets: RecommendationBuckets;
  donation?: Donation | null;
  onExpressInterest?: (org: Organisation) => Promise<void>;
  onAcceptDonation?: (org: Organisation) => Promise<void>;
  actionLoadingId?: number | null;
}

export function OrgRecommendationsView({
  buckets,
  donation,
  onExpressInterest,
  onAcceptDonation,
  actionLoadingId,
}: OrgRecommendationsViewProps) {
  const { user, organisation: myOrg } = useAuth();
  const [selectedOrg, setSelectedOrg] = useState<Organisation | null>(null);

  const canActAsRecipient = Boolean(
    user && (user.role === 'recipient' || user.role === 'admin')
  );

  const renderTier = (
    title: string,
    subtitle: string,
    items: Organisation[],
    emptyMessage: string
  ) => (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 border-b border-[#C9DFCF] pb-3">
        <div>
          <h3 className="text-lg font-semibold text-[#355B45]">{title}</h3>
          <p className="text-sm text-[#55705F]">{subtitle}</p>
        </div>
        <span className="text-xs font-mono-num text-[#355B45] font-medium">
          {items.length} {items.length === 1 ? 'organisation' : 'organisations'} matched
        </span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-[#C9DFCF] bg-[#FAFAF5] p-5 text-sm text-[#55705F]">
          {emptyMessage}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((org) => {
            const isMyOrg = myOrg?.id === org.id;
            const alreadyInterested =
              donation && myOrg && donation.interestedOrgIds.includes(myOrg.id);
            const alreadyAcceptedByMe =
              donation && myOrg && donation.claimedByOrgId === myOrg.id;

            return (
              <article
                key={org.id}
                className="rounded-xl border border-[#C9DFCF] bg-white p-5 flex flex-col justify-between gap-4 transition-colors hover:border-[#8AB398]"
              >
                <div className="space-y-2.5">
                  {/* Quiet 1-line unboxed kicker instead of pill sandwiches */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#55705F]">
                    <span className="font-medium text-[#355B45]">
                      {org.orgType}
                      <span aria-hidden="true"> · </span>
                      {org.verified ? 'Verified' : 'Pending Verification'}
                      {org.isDemo && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-semibold text-[#6F5328]">DEMO DATA</span>
                        </>
                      )}
                    </span>
                    {org.distanceKm !== undefined && (
                      <span className="font-mono-num font-semibold text-[#355B45]">
                        {org.distanceKm} km away
                      </span>
                    )}
                  </div>

                  <h4 className="text-base font-semibold text-[#22392B] leading-snug">
                    {org.name}
                  </h4>

                  <p className="text-sm text-[#55705F] flex items-start gap-1.5">
                    <MapPin className="w-4 h-4 text-[#355B45] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      {org.address}, {org.city}, {org.state} – {org.pincode}
                    </span>
                  </p>

                  <div className="text-xs text-[#55705F] space-y-1 pt-1 border-t border-[#E8F0E8]">
                    <div>
                      <span className="font-medium text-[#22392B]">Accepted:</span>{' '}
                      {org.acceptedCategories.join(', ')}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                      <span>
                        <span className="font-medium text-[#22392B]">Capacity:</span>{' '}
                        <span className="font-mono-num">{org.capacityKg} kg</span>
                      </span>
                      <span>
                        <span className="font-medium text-[#22392B]">Availability:</span>{' '}
                        {org.availabilityStatus}
                      </span>
                    </div>
                    <div>
                      <span className="font-medium text-[#22392B]">Contact:</span>{' '}
                      {org.contactPerson} ({org.phone})
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E8F0E8]">
                  <button
                    type="button"
                    onClick={() => setSelectedOrg(org)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] text-[#355B45] hover:bg-[#E8F0E8] transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    View Details
                  </button>

                  {donation && canActAsRecipient && (isMyOrg || user?.role === 'admin') && (
                    <>
                      {onExpressInterest &&
                        donation.status === 'Available' &&
                        !alreadyInterested && (
                          <button
                            type="button"
                            disabled={actionLoadingId === org.id}
                            onClick={() => onExpressInterest(org)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#DDEFE5] text-[#22392B] hover:bg-[#C9DFCF] transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            <HeartHandshake className="w-3.5 h-3.5" aria-hidden="true" />
                            Express Interest
                          </button>
                        )}
                      {onAcceptDonation &&
                        (donation.status === 'Available' ||
                          donation.status === 'Interest Received') &&
                        !alreadyAcceptedByMe &&
                        (user?.role === 'admin' || org.verified) && (
                          <button
                            type="button"
                            disabled={actionLoadingId === org.id}
                            onClick={() => onAcceptDonation(org)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#355B45] text-[#FAFAF5] hover:bg-[#294735] transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Accept Donation
                          </button>
                        )}
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );

  return (
    <div className="space-y-8">
      {buckets.nearbyUnsuitableCount > 0 && (
        <div className="rounded-xl border border-[#DFD5C0] bg-[#F2EDE3] p-4 text-sm text-[#4A3D22]">
          Note: {buckets.nearbyUnsuitableCount} organisation(s) within 10 km were excluded because
          they do not accept this food category, lack the required quantity capacity, or are
          currently marked unavailable.
        </div>
      )}

      {renderTier(
        'A. Nearby Organisations – Highest Priority (Within 10 km)',
        'Sorted nearest to farthest matching food category, capacity, and active availability.',
        buckets.tierA_nearby,
        'No suitable verified organisations matched within 10 km for this food category and quantity. Continuing to organisations in the 10–30 km range below.'
      )}

      {renderTier(
        'B. Other Organisations in the Same City (10–30 km)',
        'Suitable recipient organisations in the wider city and metropolitan zone.',
        buckets.tierB_city,
        'No suitable organisations matched in the 10–30 km range. Continuing to nearby cities below.'
      )}

      {renderTier(
        'C. Organisations in Nearby Cities (Over 30 km)',
        'Regional verified recipients across neighbouring cities and states.',
        buckets.tierC_nearbyCities,
        'No additional organisations matched beyond 30 km.'
      )}

      {/* Details Modal */}
      {selectedOrg && (
        <div
          className="fixed inset-0 z-50 bg-[#22392B]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="org-modal-title"
        >
          <div className="bg-[#FAFAF5] border border-[#C9DFCF] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-lg">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-[#55705F] font-medium">
                  {selectedOrg.orgType} · {selectedOrg.orgCode}
                  {selectedOrg.isDemo ? ' · DEMO DATA' : ''}
                </div>
                <h3 id="org-modal-title" className="text-xl font-semibold text-[#355B45] mt-1">
                  {selectedOrg.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrg(null)}
                className="p-2 rounded-lg text-[#55705F] hover:bg-[#E8F0E8] hover:text-[#355B45] cursor-pointer"
                aria-label="Close details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl border border-[#C9DFCF] bg-white p-4 space-y-2.5 text-sm">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#355B45] shrink-0 mt-0.5" />
                <div>
                  <div className="font-medium text-[#22392B]">
                    {selectedOrg.address}
                  </div>
                  <div className="text-[#55705F]">
                    {selectedOrg.city}, {selectedOrg.state} – {selectedOrg.pincode}
                  </div>
                  <div className="text-xs font-mono-num text-[#55705F] mt-0.5">
                    Coordinates: {selectedOrg.latitude.toFixed(4)}, {selectedOrg.longitude.toFixed(4)}
                    {selectedOrg.distanceKm !== undefined && ` · ${selectedOrg.distanceKm} km away`}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-[#E8F0E8]">
                <Phone className="w-4 h-4 text-[#355B45] shrink-0" />
                <span>
                  {selectedOrg.contactPerson} — {selectedOrg.phone}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#355B45] shrink-0" />
                <span>{selectedOrg.email}</span>
              </div>

              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#355B45] shrink-0" />
                <span>
                  {selectedOrg.verified ? 'Verified Organisation' : 'Pending Verification'} ·
                  Availability: {selectedOrg.availabilityStatus} · Max Capacity:{' '}
                  <span className="font-mono-num font-medium">{selectedOrg.capacityKg} kg</span>
                </span>
              </div>
            </div>

            <div className="space-y-1.5 text-sm">
              <div className="font-medium text-[#355B45]">Accepted Food Categories</div>
              <p className="text-[#22392B]">{selectedOrg.acceptedCategories.join(', ')}</p>
              {selectedOrg.notes && (
                <p className="text-xs text-[#55705F] pt-1">{selectedOrg.notes}</p>
              )}
            </div>

            {selectedOrg.isDemo && (
              <div className="rounded-lg border border-[#DFD5C0] bg-[#F2EDE3] p-3 text-xs text-[#5C4B28]">
                This record is clearly labeled <strong>DEMO DATA</strong> for demonstration and
                testing across India. Administrators can verify genuine organisations or clear demo
                records in the Admin Dashboard.
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedOrg(null)}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-[#355B45] text-[#FAFAF5] hover:bg-[#294735] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
