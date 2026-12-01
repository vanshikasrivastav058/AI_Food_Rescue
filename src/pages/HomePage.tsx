import { useEffect, useState } from 'react';
import { ArrowRight, Bot, Compass, HeartHandshake, MapPin, Search, ShieldCheck, Utensils } from 'lucide-react';
import { api } from '../api';
import type { PageId } from '../routes';
import type { ImpactStatsResponse } from '../types';

interface HomePageProps {
  onNavigate: (page: PageId) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const [stats, setStats] = useState<ImpactStatsResponse | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [stepImgFailed, setStepImgFailed] = useState(false);
  const [matterImgFailed, setMatterImgFailed] = useState(false);

  useEffect(() => {
    api.getImpactStats().then(setStats).catch(() => {});
  }, []);

  const combined = stats?.combined;
  const real = stats?.real;

  return (
    <div className="space-y-16 pb-8">
      {/* 1. Soft Sage-Green Hero Section */}
      <section className="bg-[#E8F0E8] border-b border-[#C9DFCF]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-sm font-medium text-[#355B45]">
                AI Food Rescue · Saving Food, Serving Humanity
              </p>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#355B45] leading-[1.12]">
                Connecting surplus edible food with nearby communities in need.
              </h1>

              <p className="text-base sm:text-lg text-[#22392B] leading-relaxed max-w-xl">
                AI Food Rescue bridges restaurants, hotels, wedding caterers, event organisers, and
                households with verified NGOs, orphanages, old-age homes, homeless shelters, and
                community kitchens across India—using location-aware matching so fresh meals reach
                people quickly and safely.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('donate')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#355B45] text-[#FAFAF5] text-sm font-semibold hover:bg-[#294735] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Donate Food
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('organisations')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#FAFAF5] text-[#355B45] border border-[#C9DFCF] text-sm font-semibold hover:bg-[#DDEFE5] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                  Find Nearby Organisations
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              {!heroImgFailed ? (
                <div className="w-full rounded-2xl overflow-hidden border border-[#C9DFCF] bg-[#DDEFE5] min-h-[260px]">
                  <img
                    src="/src/assets/images/hero_food_rescue_1795968805189.jpg"
                    alt="Volunteers and chefs packing fresh surplus food containers at a sunlit community food rescue hub"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover min-h-[260px] max-h-[420px]"
                  />
                </div>
              ) : (
                <div className="w-full rounded-2xl border border-[#C9DFCF] bg-[#DDEFE5] p-8 flex flex-col items-center justify-center text-center min-h-[280px]">
                  <Utensils className="w-12 h-12 text-[#355B45] mb-3" />
                  <p className="font-semibold text-[#355B45]">Community Food Redistribution Hub</p>
                  <p className="text-sm text-[#55705F] mt-1">Saving Food, Serving Humanity</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Live Database Impact Statistics Strip */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 -mt-8">
        <div className="rounded-2xl border border-[#C9DFCF] bg-white p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-[#E8F0E8]">
            <div>
              <h2 className="text-base font-semibold text-[#355B45]">
                Live Platform Database Snapshot
              </h2>
              <p className="text-xs text-[#55705F]">
                Calculated directly from active database records (including clearly labeled sample
                DEMO DATA where present).
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('impact')}
              className="text-xs font-semibold text-[#355B45] hover:underline self-start sm:self-auto cursor-pointer"
            >
              Open Full Impact Dashboard &rarr;
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-6 pt-5">
            <div>
              <div className="text-2xl sm:text-3xl font-bold font-mono-num text-[#355B45]">
                {combined ? combined.totalDonations : '—'}
              </div>
              <div className="text-xs text-[#55705F] mt-1">
                Total Donations ({real ? real.totalDonations : 0} live)
              </div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-bold font-mono-num text-[#355B45]">
                {combined ? `${combined.totalRescuedKg} kg` : '—'}
              </div>
              <div className="text-xs text-[#55705F] mt-1">
                Food Rescued ({real ? `${real.totalRescuedKg} kg` : '0 kg'} live)
              </div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-bold font-mono-num text-[#355B45]">
                {combined ? combined.completedDonations : '—'}
              </div>
              <div className="text-xs text-[#55705F] mt-1">Completed Rescues</div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-bold font-mono-num text-[#355B45]">
                {combined ? combined.participatingOrgs : '—'}
              </div>
              <div className="text-xs text-[#55705F] mt-1">
                Participating Organisations ({combined ? combined.verifiedOrgs : 0} verified)
              </div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-bold font-mono-num text-[#355B45]">
                {combined ? combined.activeDonations : '—'}
              </div>
              <div className="text-xs text-[#55705F] mt-1">Active Listings</div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. How It Works */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5">
            {!stepImgFailed ? (
              <div className="rounded-2xl overflow-hidden border border-[#C9DFCF] bg-[#DDEFE5]">
                <img
                  src="/src/assets/images/surplus_meals_packing_1795968805325.jpg"
                  alt="Surplus bakery loaves, fresh produce, and packed meals sorted for redistribution"
                  referrerPolicy="no-referrer"
                  onError={() => setStepImgFailed(true)}
                  className="w-full h-full object-cover aspect-[4/3]"
                />
              </div>
            ) : (
              <div className="rounded-2xl border border-[#C9DFCF] bg-[#DDEFE5] p-10 text-center aspect-[4/3] flex flex-col items-center justify-center">
                <Utensils className="w-10 h-10 text-[#355B45] mb-2" />
                <p className="text-sm font-medium text-[#355B45]">Sorted Surplus Produce &amp; Meals</p>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#355B45]">How It Works</h2>
              <p className="text-sm sm:text-base text-[#55705F] mt-2">
                A simple four-step workflow built for caterers, restaurants, households, and local
                relief teams.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  step: '01. List Surplus Food',
                  body: 'Donors enter food category, quantity in kg, preparation time, safe-use deadline, and pickup location.',
                },
                {
                  step: '02. Smart Location Matching',
                  body: 'Using Haversine distance, the system prioritises suitable recipients within 10 km first, then 10–30 km, then nearby cities.',
                },
                {
                  step: '03. Interest & Acceptance',
                  body: 'Authorised recipient organisations review pickup details, express interest, or formally accept the donation.',
                },
                {
                  step: '04. Tracked Handover',
                  body: 'Every status update from Pickup Scheduled to Collected and Completed is logged transparently in the database.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-[#C9DFCF] bg-white p-5 space-y-1.5"
                >
                  <h3 className="text-base font-semibold text-[#355B45]">{item.step}</h3>
                  <p className="text-sm text-[#55705F] leading-relaxed">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Why Food Rescue Matters */}
      <section className="bg-[#F2EDE3] border-y border-[#DFD5C0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-5">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#355B45]">
                Why Food Rescue Matters
              </h2>
              <p className="text-base text-[#22392B] leading-relaxed">
                Every day, edible food from weddings, hospitality kitchens, corporate cafeterias,
                and community events goes unconsumed while nearby shelters, orphanages, and
                old-age homes work hard to secure nutritious meals.
              </p>
              <p className="text-base text-[#55705F] leading-relaxed">
                Bridging that last-mile gap reduces landfill methane emissions, conserves the water
                and energy used to grow food, and delivers wholesome nourishment with dignity.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="px-5 py-2.5 rounded-xl bg-white border border-[#C9DFCF] text-sm font-semibold text-[#355B45] hover:bg-[#E8F0E8] transition-colors cursor-pointer"
                >
                  Read Our Full Story
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('find-food')}
                  className="px-5 py-2.5 rounded-xl bg-[#355B45] text-[#FAFAF5] text-sm font-semibold hover:bg-[#294735] transition-colors cursor-pointer"
                >
                  Browse Available Food
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              {!matterImgFailed ? (
                <div className="rounded-2xl overflow-hidden border border-[#C9DFCF] bg-[#E8F0E8]">
                  <img
                    src="/src/assets/images/community_kitchen_serving_1795968806536.jpg"
                    alt="Volunteers preparing hot nutritious meals inside a clean community kitchen"
                    referrerPolicy="no-referrer"
                    onError={() => setMatterImgFailed(true)}
                    className="w-full h-full object-cover aspect-[4/3]"
                  />
                </div>
              ) : (
                <div className="rounded-2xl border border-[#C9DFCF] bg-[#E8F0E8] p-10 text-center aspect-[4/3] flex flex-col items-center justify-center">
                  <HeartHandshake className="w-10 h-10 text-[#355B45] mb-2" />
                  <p className="text-sm font-medium text-[#355B45]">Community Kitchen Partnership</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Key Features (Asymmetric Bento Grid) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#355B45]">Key Capabilities</h2>
            <p className="text-sm sm:text-base text-[#55705F] mt-1">
              Purpose-built tools for food donors, verified recipient organisations, and platform
              administrators.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="md:col-span-2 rounded-2xl border border-[#C9DFCF] bg-[#DDEFE5] p-6 sm:p-7 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#355B45]">
                <Compass className="w-4 h-4" aria-hidden="true" />
                Location-Based Smart Matching
              </div>
              <h3 className="text-xl font-bold text-[#355B45]">
                Three-tier Haversine proximity search across India
              </h3>
              <p className="text-sm text-[#22392B] leading-relaxed max-w-2xl">
                Matches every donation against real database records by exact distance, accepted food
                categories, handling capacity in kg, and live availability—separating Priority
                Nearby (&le;10 km), Same City (10–30 km), and Nearby Cities (&gt;30 km).
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => onNavigate('organisations')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#355B45] hover:underline cursor-pointer"
              >
                Explore Nearby Organisations &rarr;
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[#C9DFCF] bg-white p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#355B45]">
                <Bot className="w-4 h-4" aria-hidden="true" />
                Gemini AI Assistant
              </div>
              <h3 className="text-lg font-bold text-[#355B45]">AI Food Rescue Guidance</h3>
              <p className="text-sm text-[#55705F] leading-relaxed">
                Ask natural-language questions about food categories, storage hygiene, donation
                steps, and reducing food waste.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#355B45] hover:underline cursor-pointer"
            >
              Open AI Assistant &rarr;
            </button>
          </div>

          <div className="rounded-2xl border border-[#C9DFCF] bg-white p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#355B45]">
                <Search className="w-4 h-4" aria-hidden="true" />
                Recipient Marketplace
              </div>
              <h3 className="text-lg font-bold text-[#355B45]">Live Surplus Feed</h3>
              <p className="text-sm text-[#55705F] leading-relaxed">
                NGOs and shelters filter active donations by city, category, and weight, check
                best-before deadlines, and coordinate pickup.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('find-food')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#355B45] hover:underline cursor-pointer"
            >
              View Available Food &rarr;
            </button>
          </div>

          <div className="md:col-span-2 rounded-2xl border border-[#C9DFCF] bg-[#FAFAF5] p-6 sm:p-7 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#355B45]">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                Role-Based Access &amp; Verification
              </div>
              <h3 className="text-xl font-bold text-[#355B45]">
                Transparent status tracking and verified recipient directory
              </h3>
              <p className="text-sm text-[#55705F] leading-relaxed max-w-2xl">
                Separate accounts for Food Donors, Recipient Organisations, and Administrators.
                Admins verify genuine organisations, oversee platform activity, and manage demo vs
                live database records.
              </p>
            </div>
            <div className="flex flex-wrap gap-4">
              <button
                type="button"
                onClick={() => onNavigate('auth')}
                className="text-sm font-semibold text-[#355B45] hover:underline cursor-pointer"
              >
                Register or Sign In &rarr;
              </button>
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="text-sm font-semibold text-[#55705F] hover:text-[#355B45] hover:underline cursor-pointer"
              >
                Contact Our Team &rarr;
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
