import type { PageId } from '../routes';

interface FooterProps {
  onNavigate: (page: PageId) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const go = (page: PageId) => {
    onNavigate(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-[#F2EDE3] border-t border-[#C9DFCF] mt-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <div className="font-display text-lg font-bold text-[#355B45]">
              AI Food Rescue
            </div>
            <p className="text-sm font-medium text-[#355B45]">
              Saving Food, Serving Humanity.
            </p>
            <p className="text-sm text-[#55705F] max-w-md leading-relaxed">
              Connecting surplus edible food from restaurants, hotels, wedding caterers, event
              organisers, and households with verified nearby NGOs, orphanages, old-age homes,
              shelters, and community kitchens across India.
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="text-sm font-semibold text-[#355B45]">Platform</div>
            <ul className="space-y-1.5 text-sm text-[#55705F]">
              <li>
                <button type="button" onClick={() => go('home')} className="hover:text-[#355B45] cursor-pointer">
                  Home
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('donate')} className="hover:text-[#355B45] cursor-pointer">
                  Donate Food
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('find-food')} className="hover:text-[#355B45] cursor-pointer">
                  Find Food
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('organisations')} className="hover:text-[#355B45] cursor-pointer">
                  Nearby Organisations
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('assistant')} className="hover:text-[#355B45] cursor-pointer">
                  AI Food Assistant
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <div className="text-sm font-semibold text-[#355B45]">Information &amp; Access</div>
            <ul className="space-y-1.5 text-sm text-[#55705F]">
              <li>
                <button type="button" onClick={() => go('impact')} className="hover:text-[#355B45] cursor-pointer">
                  Impact Dashboard
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('about')} className="hover:text-[#355B45] cursor-pointer">
                  About Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('contact')} className="hover:text-[#355B45] cursor-pointer">
                  Contact Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('auth')} className="hover:text-[#355B45] cursor-pointer">
                  Login &amp; Registration
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('admin')} className="hover:text-[#355B45] cursor-pointer">
                  Admin Dashboard
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#D8D0C0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#55705F]">
          <p>AI Food Rescue — Civic Food Redistribution &amp; Sustainability Initiative.</p>
          <p>Sample records marked DEMO DATA are strictly for demonstration.</p>
        </div>
      </div>
    </footer>
  );
}
