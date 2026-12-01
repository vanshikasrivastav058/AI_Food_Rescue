import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, LocateFixed, Shield, UserCheck } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import type { PageId } from '../routes';
import {
  FOOD_CATEGORIES,
  ORGANISATION_TYPES,
  type AvailabilityStatus,
  type FoodCategory,
  type OrganisationType,
} from '../types';
import { INDIA_CITY_PRESETS } from '../utils/geo';

interface AuthPageProps {
  onNavigate: (page: PageId) => void;
}

type AuthTab = 'login' | 'register-donor' | 'register-org' | 'admin';

export function AuthPage({ onNavigate }: AuthPageProps) {
  const { user, organisation, setSession, refreshSession, logout } = useAuth();
  const [tab, setTab] = useState<AuthTab>('login');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  // Admin bootstrap status
  const [hasAdmin, setHasAdmin] = useState<boolean | null>(null);
  const [envPasscodeConfigured, setEnvPasscodeConfigured] = useState(false);

  // Login form
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');

  // Admin claim form
  const [claimName, setClaimName] = useState('');
  const [claimEmail, setClaimEmail] = useState('');
  const [claimPhone, setClaimPhone] = useState('');
  const [claimPassword, setClaimPassword] = useState('');

  // Donor / Org registration shared fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // Org registration fields
  const [orgName, setOrgName] = useState('');
  const [orgType, setOrgType] = useState<OrganisationType>('NGO');
  const [orgAddress, setOrgAddress] = useState('');
  const [orgCity, setOrgCity] = useState('Lucknow');
  const [orgState, setOrgState] = useState('Uttar Pradesh');
  const [orgPincode, setOrgPincode] = useState('226001');
  const [orgLat, setOrgLat] = useState('26.8467');
  const [orgLng, setOrgLng] = useState('80.9462');
  const [orgCapacityKg, setOrgCapacityKg] = useState('100');
  const [orgCategories, setOrgCategories] = useState<FoodCategory[]>([
    'Cooked Meals',
    'Packaged Food',
    'Dry Ration',
  ]);
  const [orgNotes, setOrgNotes] = useState('');

  useEffect(() => {
    api
      .getAdminStatus()
      .then((s) => {
        setHasAdmin(s.hasAdmin);
        setEnvPasscodeConfigured(s.envPasscodeConfigured);
      })
      .catch(() => {});
  }, []);

  const toggleCategory = (cat: FoodCategory) => {
    setOrgCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const applyOrgCityPreset = (cityName: string) => {
    const preset = INDIA_CITY_PRESETS.find((c) => c.city === cityName);
    if (!preset) return;
    setOrgCity(preset.city);
    setOrgState(preset.state);
    setOrgPincode(preset.samplePincode);
    setOrgLat(String(preset.latitude));
    setOrgLng(String(preset.longitude));
  };

  const handleLocateOrg = async () => {
    setError('');
    try {
      const geo = await api.geocodeSearch({
        q: orgAddress,
        city: orgCity,
        state: orgState,
        pincode: orgPincode,
      });
      setOrgLat(String(geo.latitude));
      setOrgLng(String(geo.longitude));
      setSuccess(`Located coordinates (${geo.latitude}, ${geo.longitude}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to locate address.');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const res = await api.login({ email: loginEmail, password: loginPassword });
      setSession(res.token, res.user, res.organisation);
      setSuccess(`Welcome back, ${res.user.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAdminPasscodeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.login({ adminPasscode });
      setSession(res.token, res.user, res.organisation);
      onNavigate('admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin sign in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.claimAdmin({
        name: claimName,
        email: claimEmail,
        phone: claimPhone,
        password: claimPassword,
      });
      setSession(res.token, res.user, null);
      setHasAdmin(true);
      onNavigate('admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not claim administrator account.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterDonor = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.register({
        role: 'donor',
        name: regName,
        email: regEmail,
        phone: regPhone,
        password: regPassword,
      });
      setSession(res.token, res.user, null);
      setSuccess('Donor account registered and signed in.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (orgCategories.length === 0) {
      setError('Select at least one accepted food category.');
      return;
    }
    setBusy(true);
    try {
      const res = await api.register({
        role: 'recipient',
        name: regName,
        email: regEmail,
        phone: regPhone,
        password: regPassword,
        orgName,
        orgType,
        address: orgAddress,
        city: orgCity,
        state: orgState,
        pincode: orgPincode,
        latitude: Number(orgLat),
        longitude: Number(orgLng),
        capacityKg: Number(orgCapacityKg),
        acceptedCategories: orgCategories,
        notes: orgNotes,
      });
      setSession(res.token, res.user, res.organisation);
      setSuccess('Recipient organisation registered! An administrator can verify your profile.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Organisation registration failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateAvailability = async (availabilityStatus: AvailabilityStatus) => {
    if (!organisation) return;
    setBusy(true);
    try {
      await api.updateOrganisation(organisation.id, { availabilityStatus });
      await refreshSession();
      setSuccess(`Availability updated to ${availabilityStatus}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update availability.');
    } finally {
      setBusy(false);
    }
  };

  // Signed-in Dashboard Card
  if (user) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="rounded-2xl border border-[#C9DFCF] bg-white p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E8F0E8] pb-5">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#355B45] capitalize">
                <UserCheck className="w-4 h-4" />
                {user.role} Account
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#355B45]">{user.name}</h1>
              <p className="text-sm text-[#55705F]">
                {user.email} {user.phone ? `· ${user.phone}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2 rounded-lg border border-[#E2C9C4] bg-[#F5ECEA] text-xs font-semibold text-[#7B3A33] cursor-pointer self-start"
            >
              Sign Out
            </button>
          </div>

          {success && (
            <div className="rounded-xl border border-[#B4D4BF] bg-[#DDEFE5] p-3.5 text-sm text-[#22392B]">
              {success}
            </div>
          )}

          {user.role === 'donor' && (
            <div className="space-y-4">
              <p className="text-sm text-[#22392B]">
                As a registered Food Donor, any surplus food donations you submit are linked to
                your account so you can monitor recipient interest, acceptance, and pickup progress.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('donate')}
                  className="px-5 py-2.5 rounded-xl bg-[#355B45] text-[#FAFAF5] text-sm font-semibold hover:bg-[#294735] cursor-pointer"
                >
                  Donate Food &amp; Track Listings
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('organisations')}
                  className="px-5 py-2.5 rounded-xl border border-[#C9DFCF] bg-[#FAFAF5] text-[#355B45] text-sm font-semibold hover:bg-[#E8F0E8] cursor-pointer"
                >
                  Browse Nearby Organisations
                </button>
              </div>
            </div>
          )}

          {user.role === 'recipient' && organisation && (
            <div className="space-y-5">
              <div className="rounded-xl border border-[#C9DFCF] bg-[#FAFAF5] p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-num text-xs font-semibold text-[#355B45]">
                    {organisation.orgCode} · {organisation.orgType}
                  </span>
                  <span className="text-xs font-semibold text-[#355B45]">
                    {organisation.verified ? 'Verified Recipient' : 'Awaiting Admin Verification'}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-[#22392B]">{organisation.name}</h2>
                <p className="text-sm text-[#55705F]">
                  {organisation.address}, {organisation.city}, {organisation.state} –{' '}
                  {organisation.pincode}
                </p>
                <p className="text-xs text-[#55705F]">
                  Capacity: <span className="font-mono-num">{organisation.capacityKg} kg</span> ·
                  Accepted: {organisation.acceptedCategories.join(', ')}
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#355B45]">
                  Update Food Receiving Availability
                </div>
                <div className="flex flex-wrap gap-2">
                  {(['Available', 'Limited Capacity', 'Unavailable'] as AvailabilityStatus[]).map(
                    (status) => (
                      <button
                        key={status}
                        type="button"
                        disabled={busy}
                        onClick={() => handleUpdateAvailability(status)}
                        className={`px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                          organisation.availabilityStatus === status
                            ? 'bg-[#355B45] text-[#FAFAF5] border-[#355B45]'
                            : 'bg-white text-[#355B45] border-[#C9DFCF] hover:bg-[#E8F0E8]'
                        }`}
                      >
                        {status}
                      </button>
                    )
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('find-food')}
                className="px-5 py-2.5 rounded-xl bg-[#355B45] text-[#FAFAF5] text-sm font-semibold hover:bg-[#294735] cursor-pointer"
              >
                Browse Available Food Donations
              </button>
            </div>
          )}

          {user.role === 'admin' && (
            <div className="space-y-4">
              <p className="text-sm text-[#22392B]">
                You are signed in as a Platform Administrator. Manage recipient organisations,
                verify new registrations, monitor donations, and clear demo data.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#355B45] text-[#FAFAF5] text-sm font-semibold hover:bg-[#294735] cursor-pointer"
              >
                <Shield className="w-4 h-4" />
                Open Admin Dashboard
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl sm:text-4xl font-bold text-[#355B45]">Login &amp; Registration</h1>
        <p className="text-base text-[#55705F]">
          Choose your role: Food Donor, Recipient Organisation (NGO, shelter, orphanage, old-age
          home, or community kitchen), or Platform Administrator.
        </p>
      </div>

      {/* Role / Mode Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-xl bg-[#E8F0E8] border border-[#C9DFCF]">
        {[
          { id: 'login', label: 'Sign In' },
          { id: 'register-donor', label: 'Register as Food Donor' },
          { id: 'register-org', label: 'Register Recipient Organisation' },
          { id: 'admin', label: 'Administrator Access' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setTab(item.id as AuthTab);
              setError('');
              setSuccess('');
            }}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              tab === item.id
                ? 'bg-white text-[#355B45] shadow-sm'
                : 'text-[#55705F] hover:text-[#355B45]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-[#E2C9C4] bg-[#F5ECEA] p-3.5 text-sm text-[#7B3A33] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="rounded-xl border border-[#B4D4BF] bg-[#DDEFE5] p-3.5 text-sm text-[#22392B] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#355B45] shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Tab 1: Login */}
      {tab === 'login' && (
        <form
          onSubmit={handleLogin}
          className="rounded-2xl border border-[#C9DFCF] bg-white p-6 sm:p-8 space-y-4 max-w-lg"
        >
          <h2 className="text-xl font-semibold text-[#355B45]">Sign In to Your Account</h2>
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-[#22392B]">Email Address</span>
            <input
              type="email"
              required
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
            />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-[#22392B]">Password</span>
            <input
              type="password"
              required
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="px-6 py-2.5 rounded-xl bg-[#355B45] text-[#FAFAF5] text-sm font-semibold hover:bg-[#294735] cursor-pointer"
          >
            {busy ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      )}

      {/* Tab 2: Register Donor */}
      {tab === 'register-donor' && (
        <form
          onSubmit={handleRegisterDonor}
          className="rounded-2xl border border-[#C9DFCF] bg-white p-6 sm:p-8 space-y-4 max-w-xl"
        >
          <h2 className="text-xl font-semibold text-[#355B45]">Food Donor Registration</h2>
          <p className="text-xs text-[#55705F]">
            For restaurants, hotels, wedding caterers, event organisers, and individuals.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Name / Business Name *</span>
              <input
                type="text"
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Phone Number *</span>
              <input
                type="tel"
                required
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Email Address *</span>
              <input
                type="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Password (min 6 chars) *</span>
              <input
                type="password"
                required
                minLength={6}
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-6 py-2.5 rounded-xl bg-[#355B45] text-[#FAFAF5] text-sm font-semibold hover:bg-[#294735] cursor-pointer"
          >
            {busy ? 'Creating Account...' : 'Create Donor Account'}
          </button>
        </form>
      )}

      {/* Tab 3: Register Recipient Organisation */}
      {tab === 'register-org' && (
        <form
          onSubmit={handleRegisterOrg}
          className="rounded-2xl border border-[#C9DFCF] bg-white p-6 sm:p-8 space-y-5"
        >
          <div>
            <h2 className="text-xl font-semibold text-[#355B45]">
              Recipient Organisation Registration
            </h2>
            <p className="text-xs text-[#55705F] mt-1">
              Registers both your login account and your organisation profile in the recipient
              directory.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Coordinator Full Name *</span>
              <input
                type="text"
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Phone Number *</span>
              <input
                type="tel"
                required
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Email Address *</span>
              <input
                type="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Password (min 6 chars) *</span>
              <input
                type="password"
                required
                minLength={6}
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
              />
            </label>
          </div>

          <div className="border-t border-[#E8F0E8] pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Organisation Name *</span>
              <input
                type="text"
                required
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Organisation Type *</span>
              <select
                value={orgType}
                onChange={(e) => setOrgType(e.target.value as OrganisationType)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
              >
                {ORGANISATION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>

            <label className="sm:col-span-2 block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Full Street Address *</span>
              <input
                type="text"
                required
                value={orgAddress}
                onChange={(e) => setOrgAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
              />
            </label>

            <div className="sm:col-span-2 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#55705F] font-medium">City Presets:</span>
              {['Lucknow', 'Chennai', 'New Delhi', 'Mumbai', 'Bengaluru'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => applyOrgCityPreset(c)}
                  className="px-2.5 py-1 rounded-md border border-[#C9DFCF] bg-[#FAFAF5] text-[#355B45] hover:bg-[#E8F0E8] cursor-pointer"
                >
                  {c}
                </button>
              ))}
              <button
                type="button"
                onClick={handleLocateOrg}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#DDEFE5] text-[#22392B] font-semibold cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                Locate Address
              </button>
            </div>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">City *</span>
              <input
                type="text"
                required
                value={orgCity}
                onChange={(e) => setOrgCity(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">State *</span>
              <input
                type="text"
                required
                value={orgState}
                onChange={(e) => setOrgState(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">PIN Code *</span>
              <input
                type="text"
                required
                maxLength={6}
                value={orgPincode}
                onChange={(e) => setOrgPincode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] font-mono-num"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[#22392B]">Handling Capacity (kg) *</span>
              <input
                type="number"
                required
                min="1"
                value={orgCapacityKg}
                onChange={(e) => setOrgCapacityKg(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] font-mono-num"
              />
            </label>
            <label className="block space-y-1.5 text-xs text-[#55705F]">
              <span>Latitude</span>
              <input
                type="number"
                step="0.0001"
                value={orgLat}
                onChange={(e) => setOrgLat(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] font-mono-num text-sm text-[#22392B]"
              />
            </label>
            <label className="block space-y-1.5 text-xs text-[#55705F]">
              <span>Longitude</span>
              <input
                type="number"
                step="0.0001"
                value={orgLng}
                onChange={(e) => setOrgLng(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] font-mono-num text-sm text-[#22392B]"
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="text-sm font-medium text-[#22392B]">Accepted Food Categories *</div>
            <div className="flex flex-wrap gap-2">
              {FOOD_CATEGORIES.map((cat) => {
                const selected = orgCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#355B45] text-[#FAFAF5] border-[#355B45]'
                        : 'bg-[#FAFAF5] text-[#22392B] border-[#C9DFCF] hover:bg-[#E8F0E8]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-[#22392B]">Receiving Notes (Optional)</span>
            <input
              type="text"
              value={orgNotes}
              onChange={(e) => setOrgNotes(e.target.value)}
              placeholder="e.g., Serving timings or refrigerated storage availability"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
            />
          </label>

          <button
            type="submit"
            disabled={busy}
            className="px-6 py-2.5 rounded-xl bg-[#355B45] text-[#FAFAF5] text-sm font-semibold hover:bg-[#294735] cursor-pointer"
          >
            {busy ? 'Registering Organisation...' : 'Register Organisation'}
          </button>
        </form>
      )}

      {/* Tab 4: Administrator Access (First-Run Claim or Login) */}
      {tab === 'admin' && (
        <div className="space-y-6 max-w-xl">
          {hasAdmin === false && (
            <form
              onSubmit={handleClaimAdmin}
              className="rounded-2xl border border-[#C9DFCF] bg-white p-6 sm:p-8 space-y-4"
            >
              <h2 className="text-xl font-semibold text-[#355B45]">
                First-Run Administrator Setup
              </h2>
              <p className="text-xs text-[#55705F] leading-relaxed">
                No administrator account exists in the database yet. Create the primary
                administrator account below to manage organisations, verify recipients, and oversee
                donations. This setup locks automatically once claimed.
              </p>
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-[#22392B]">Administrator Name *</span>
                <input
                  type="text"
                  required
                  value={claimName}
                  onChange={(e) => setClaimName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
                />
              </label>
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-[#22392B]">Administrator Email *</span>
                <input
                  type="email"
                  required
                  value={claimEmail}
                  onChange={(e) => setClaimEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
                />
              </label>
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-[#22392B]">Password (min 8 chars) *</span>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={claimPassword}
                  onChange={(e) => setClaimPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="px-6 py-2.5 rounded-xl bg-[#355B45] text-[#FAFAF5] text-sm font-semibold hover:bg-[#294735] cursor-pointer"
              >
                {busy ? 'Creating Admin...' : 'Claim Administrator Account'}
              </button>
            </form>
          )}

          {hasAdmin === true && (
            <form
              onSubmit={handleLogin}
              className="rounded-2xl border border-[#C9DFCF] bg-white p-6 sm:p-8 space-y-4"
            >
              <h2 className="text-xl font-semibold text-[#355B45]">Administrator Sign In</h2>
              <p className="text-xs text-[#55705F]">
                Sign in with your administrator email and password.
              </p>
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-[#22392B]">Admin Email</span>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
                />
              </label>
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-[#22392B]">Password</span>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="px-6 py-2.5 rounded-xl bg-[#355B45] text-[#FAFAF5] text-sm font-semibold hover:bg-[#294735] cursor-pointer"
              >
                Sign In as Administrator
              </button>
            </form>
          )}

          {envPasscodeConfigured && (
            <form
              onSubmit={handleAdminPasscodeLogin}
              className="rounded-2xl border border-[#C9DFCF] bg-[#FAFAF5] p-6 space-y-3"
            >
              <h3 className="text-sm font-semibold text-[#355B45]">
                Server Environment Passcode Sign In
              </h3>
              <div className="flex gap-2">
                <input
                  type="password"
                  required
                  value={adminPasscode}
                  onChange={(e) => setAdminPasscode(e.target.value)}
                  placeholder="Enter configured ADMIN_PASSCODE"
                  className="flex-1 px-3.5 py-2 rounded-lg border border-[#C9DFCF] bg-white text-sm"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-[#355B45] text-[#FAFAF5] text-xs font-semibold cursor-pointer"
                >
                  Unlock
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
