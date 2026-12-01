import { useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { AuthProvider } from './context/AuthContext';
import { AboutUsPage } from './pages/AboutUsPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { AuthPage } from './pages/AuthPage';
import { ContactUsPage } from './pages/ContactUsPage';
import { DonateFoodPage } from './pages/DonateFoodPage';
import { FindFoodPage } from './pages/FindFoodPage';
import { HomePage } from './pages/HomePage';
import { ImpactDashboardPage } from './pages/ImpactDashboardPage';
import { NearbyOrganisationsPage } from './pages/NearbyOrganisationsPage';
import { PAGE_ROUTES, parseHashToPage, type PageId } from './routes';

function AppShell() {
  const [currentPage, setCurrentPage] = useState<PageId>(() =>
    parseHashToPage(window.location.hash)
  );

  useEffect(() => {
    const onHashChange = () => {
      setCurrentPage(parseHashToPage(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (page: PageId) => {
    setCurrentPage(page);
    const nextHash = PAGE_ROUTES[page].hash;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAF5] text-[#22392B]">
      <Navbar currentPage={currentPage} onNavigate={navigate} />
      <main className="flex-1">
        {currentPage === 'home' && <HomePage onNavigate={navigate} />}
        {currentPage === 'donate' && <DonateFoodPage />}
        {currentPage === 'find-food' && <FindFoodPage onNavigate={navigate} />}
        {currentPage === 'organisations' && <NearbyOrganisationsPage />}
        {currentPage === 'assistant' && <AiAssistantPage />}
        {currentPage === 'impact' && <ImpactDashboardPage />}
        {currentPage === 'about' && <AboutUsPage onNavigate={navigate} />}
        {currentPage === 'contact' && <ContactUsPage />}
        {currentPage === 'auth' && <AuthPage onNavigate={navigate} />}
        {currentPage === 'admin' && <AdminDashboardPage onNavigate={navigate} />}
      </main>
      <Footer onNavigate={navigate} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
