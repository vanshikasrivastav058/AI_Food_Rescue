import { useState } from 'react';
import { Leaf } from 'lucide-react';
import type { PageId } from '../routes';

interface AboutUsPageProps {
  onNavigate: (page: PageId) => void;
}

export function AboutUsPage({ onNavigate }: AboutUsPageProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-12">
      <section className="space-y-4">
        <p className="text-sm font-medium text-[#355B45]">
          About AI Food Rescue · Saving Food, Serving Humanity
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#355B45]">
          Turning surplus edible food into timely community nourishment.
        </h1>
        <p className="text-base sm:text-lg text-[#22392B] leading-relaxed">
          AI Food Rescue is a civic sustainability platform built to reduce avoidable food wastage
          across India by connecting restaurants, hotels, wedding caterers, event organisers, and
          households directly with verified NGOs, orphanages, old-age homes, homeless shelters, and
          community kitchens.
        </p>
      </section>

      {!imgFailed ? (
        <div className="rounded-2xl overflow-hidden border border-[#C9DFCF] bg-[#E8F0E8]">
          <img
            src="/src/assets/images/about_sustainability_harvest_1795968806587.jpg"
            alt="Fresh surplus Indian vegetables, grains, lentils, and wrapped meals arranged on linen"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full max-h-[380px] object-cover"
          />
        </div>
      ) : (
        <div className="rounded-2xl border border-[#C9DFCF] bg-[#E8F0E8] p-12 text-center">
          <Leaf className="w-10 h-10 text-[#355B45] mx-auto mb-2" />
          <p className="font-semibold text-[#355B45]">Sustainable Surplus Food Redistribution</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <article className="rounded-2xl border border-[#C9DFCF] bg-white p-6 space-y-2.5">
          <h2 className="text-xl font-semibold text-[#355B45]">
            Why Food Wastage Is a Serious Problem
          </h2>
          <p className="text-sm text-[#55705F] leading-relaxed">
            Large quantities of fresh, untouched cooked meals, bakery goods, and produce are
            discarded daily after weddings, corporate events, and restaurant shifts—often within a
            few kilometres of shelters and community kitchens working hard to feed vulnerable
            residents. Throwing away edible food also wastes the water, farmland, and energy used to
            produce it and adds greenhouse gas emissions when sent to landfills.
          </p>
        </article>

        <article className="rounded-2xl border border-[#C9DFCF] bg-white p-6 space-y-2.5">
          <h2 className="text-xl font-semibold text-[#355B45]">How the Platform Works</h2>
          <p className="text-sm text-[#55705F] leading-relaxed">
            Donors record the food type, weight in kilograms, preparation time, safe-use deadline,
            storage conditions, and pickup location. Registered recipient organisations can browse
            live listings, express interest, or accept donations, while every handover step—from
            Pickup Scheduled to Completed—is recorded transparently in the database.
          </p>
        </article>

        <article className="rounded-2xl border border-[#C9DFCF] bg-[#E8F0E8]/60 p-6 space-y-2.5">
          <h2 className="text-xl font-semibold text-[#355B45]">
            How AI &amp; Location Matching Help
          </h2>
          <p className="text-sm text-[#22392B] leading-relaxed">
            Instead of manual phone calls across dozens of contacts, AI Food Rescue calculates exact
            Haversine distances from the pickup address, checks food-category compatibility and
            storage capacity, and organises recommendations into Nearby (&le;10 km), Same City
            (10–30 km), and Nearby Cities (&gt;30 km). Our Gemini-powered AI Food Assistant also
            guides donors and recipients on safe packaging, categories, and platform usage.
          </p>
        </article>

        <article className="rounded-2xl border border-[#C9DFCF] bg-[#F2EDE3] p-6 space-y-2.5">
          <h2 className="text-xl font-semibold text-[#355B45]">
            Social, Environmental &amp; Future Goals
          </h2>
          <p className="text-sm text-[#22392B] leading-relaxed">
            By keeping edible food in human circulation, communities save nutritious meals, support
            local care homes, and lower organic waste. Future goals include volunteer transport
            coordination, FSSAI surplus-food checklist workflows, multi-language regional support,
            and municipal cold-chain partnerships across Indian cities.
          </p>
        </article>
      </div>

      <section className="rounded-2xl border border-[#C9DFCF] bg-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#355B45]">Ready to participate?</h2>
          <p className="text-sm text-[#55705F]">
            Submit a surplus food donation or register your verified recipient organisation.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('donate')}
            className="px-5 py-2.5 rounded-xl bg-[#355B45] text-[#FAFAF5] text-sm font-semibold hover:bg-[#294735] cursor-pointer"
          >
            Donate Food
          </button>
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className="px-5 py-2.5 rounded-xl border border-[#C9DFCF] bg-[#FAFAF5] text-[#355B45] text-sm font-semibold hover:bg-[#E8F0E8] cursor-pointer"
          >
            Contact Us
          </button>
        </div>
      </section>
    </div>
  );
}
