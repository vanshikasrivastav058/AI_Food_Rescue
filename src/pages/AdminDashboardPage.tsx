import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Plus,
  RefreshCw,
  Shield,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { api } from '../api';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import type { PageId } from '../routes';
import {
  DONATION_STATUSES,
  FOOD_CATEGORIES,
  ORGANISATION_TYPES,
  type AuthUser,
  type AvailabilityStatus,
  type Donation,
  type DonationStatus,
  type FoodCategory,
  type Organisation,
  type OrganisationType,
} from '../types';

interface AdminDashboardPageProps {
  onNavigate: (page: PageId) => void;
}

type AdminTab = 'organisations' | 'donations' | 'users' | 'messages';

export function AdminDashboardPage({ onNavigate }: AdminDashboardPageProps) {
  const { user } = useAuth();
  const [tab, setTab] = useState<AdminTab>('organisations');
  const [orgs, setOrgs] = useState<Organisation[]>([]);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [contacts, setContacts] = useState<
    { id: number; name: string; email: string; subject: string; message: string; createdAt: string }[]
  >([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Add Organisation form state
  const [showAddOrg, setShowAddOrg] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<OrganisationType>('NGO');
  const [newAddress, setNewAddress] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newState, setNewState] = useState('');
  const [newPincode, setNewPincode] = useState('');
  const [newContact, setNewContact] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newCapacity, setNewCapacity] = useState('100');
  const [newCategories, setNewCategories] = useState<FoodCategory[]>([
    'Cooked Meals',
    'Packaged Food',
  ]);
  const [newVerified, setNewVerified] = useState(true);

  // Edit org modal state
  const [editingOrg, setEditingOrg] = useState<Organisation | null>(null);

  const loadAll = async () => {
    if (user?.role !== 'admin') return;
    setLoading(true);
    setError('');
    try {
      const [o, d, u, c] = await Promise.all([
        api.listOrganisations(),
        api.listDonations(),
        api.getAdminUsers(),
        api.getAdminContacts(),
      ]);
      setOrgs(o.organisations);
      setDonations(d.donations);
      setUsers(u.users);
      setContacts(c.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [user]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="rounded-2xl border border-[#C9DFCF] bg-white p-8 text-center space-y-4">
          <Shield className="w-10 h-10 text-[#355B45] mx-auto" />
          <h1 className="text-2xl font-bold text-[#355B45]">Administrator Access Protected</h1>
          <p className="text-sm text-[#55705F] max-w-md mx-auto">
            Only authenticated administrators can add, verify, or remove organisations, monitor all
            donations, and manage demo records.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="px-5 py-2.5 rounded-xl bg-[#355B45] text-[#FAFAF5] text-sm font-semibold hover:bg-[#294735] cursor-pointer"
          >
            Go to Administrator Sign In / Setup
          </button>
        </div>
      </div>
    );
  }

  const handleToggleVerify = async (org: Organisation) => {
    setMessage('');
    setError('');
    try {
      const res = await api.updateOrganisation(org.id, { verified: !org.verified });
      setOrgs((prev) => prev.map((o) => (o.id === org.id ? res.organisation : o)));
      setMessage(`${org.name} is now ${res.organisation.verified ? 'Verified' : 'Unverified'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleDeleteOrg = async (org: Organisation) => {
    setMessage('');
    setError('');
    try {
      await api.deleteOrganisation(org.id);
      setOrgs((prev) => prev.filter((o) => o.id !== org.id));
      setMessage(`Removed organisation: ${org.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const res = await api.createOrganisation({
        name: newName,
        orgType: newType,
        address: newAddress,
        city: newCity,
        state: newState,
        pincode: newPincode,
        contactPerson: newContact,
        phone: newPhone,
        email: newEmail,
        capacityKg: Number(newCapacity),
        acceptedCategories: newCategories,
        verified: newVerified,
      });
      setOrgs((prev) => [...prev, res.organisation]);
      setShowAddOrg(false);
      setNewName('');
      setNewAddress('');
      setNewCity('');
      setNewState('');
      setNewPincode('');
      setNewContact('');
      setNewPhone('');
      setNewEmail('');
      setMessage(`Added organisation ${res.organisation.name} (${res.organisation.orgCode}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add organisation.');
    }
  };

  const handleSaveEditOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrg) return;
    setError('');
    try {
      const res = await api.updateOrganisation(editingOrg.id, {
        name: editingOrg.name,
        orgType: editingOrg.orgType,
        address: editingOrg.address,
        city: editingOrg.city,
        state: editingOrg.state,
        pincode: editingOrg.pincode,
        capacityKg: editingOrg.capacityKg,
        availabilityStatus: editingOrg.availabilityStatus,
        verified: editingOrg.verified,
      });
      setOrgs((prev) => prev.map((o) => (o.id === editingOrg.id ? res.organisation : o)));
      setEditingOrg(null);
      setMessage(`Updated ${res.organisation.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update organisation.');
    }
  };

  const handleAdminStatusChange = async (donationId: number, status: DonationStatus) => {
    setMessage('');
    setError('');
    try {
      const res = await api.updateDonationStatus(donationId, status, `Admin updated to ${status}`);
      setDonations((prev) => prev.map((d) => (d.id === donationId ? res.donation : d)));
      setMessage(`Updated ${res.donation.donationCode} to ${status}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleDeleteDonation = async (d: Donation) => {
    setMessage('');
    setError('');
    try {
      await api.deleteDonation(d.id);
      setDonations((prev) => prev.filter((item) => item.id !== d.id));
      setMessage(`Deleted donation ${d.donationCode}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete donation.');
    }
  };

  const handleClearDemo = async () => {
    setMessage('');
    setError('');
    try {
      const res = await api.clearDemoData();
      setMessage(
        `Removed ${res.clearedOrganisations} demo organisations and ${res.clearedDonations} demo donations.`
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear demo records.');
    }
  };

  const handleRestoreDemo = async () => {
    setMessage('');
    setError('');
    try {
      const res = await api.restoreDemoData();
      setMessage(
        `Restored ${res.orgsAdded} demo organisations and ${res.donationsAdded} demo donations.`
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to restore demo records.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-3xl sm:text-4xl font-bold text-[#355B45]">Admin Dashboard</h1>
          <p className="text-sm sm:text-base text-[#55705F]">
            Add, verify, and edit recipient organisations, monitor donation lifecycles, view
            registered users, and manage demo data.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#C9DFCF] bg-white text-xs font-semibold text-[#355B45] hover:bg-[#E8F0E8] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleClearDemo}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2C9C4] bg-[#F5ECEA] text-xs font-semibold text-[#7B3A33] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Remove All Demo Records
          </button>
          <button
            type="button"
            onClick={handleRestoreDemo}
            className="px-3.5 py-2 rounded-lg border border-[#C9DFCF] bg-[#E8F0E8] text-xs font-semibold text-[#355B45] cursor-pointer"
          >
            Restore Demo Data
          </button>
        </div>
      </div>

      {/* Summary Counts */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#C9DFCF] bg-white p-4">
          <div className="text-xs text-[#55705F]">Organisations</div>
          <div className="text-2xl font-bold font-mono-num text-[#355B45]">{orgs.length}</div>
        </div>
        <div className="rounded-xl border border-[#C9DFCF] bg-white p-4">
          <div className="text-xs text-[#55705F]">Donations</div>
          <div className="text-2xl font-bold font-mono-num text-[#355B45]">{donations.length}</div>
        </div>
        <div className="rounded-xl border border-[#C9DFCF] bg-white p-4">
          <div className="text-xs text-[#55705F]">Registered Users</div>
          <div className="text-2xl font-bold font-mono-num text-[#355B45]">{users.length}</div>
        </div>
        <div className="rounded-xl border border-[#C9DFCF] bg-white p-4">
          <div className="text-xs text-[#55705F]">Contact Inquiries</div>
          <div className="text-2xl font-bold font-mono-num text-[#355B45]">{contacts.length}</div>
        </div>
      </div>

      {message && (
        <div className="rounded-xl border border-[#B4D4BF] bg-[#DDEFE5] p-3.5 text-sm text-[#22392B] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#355B45] shrink-0" />
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-[#E2C9C4] bg-[#F5ECEA] p-3.5 text-sm text-[#7B3A33] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-xl bg-[#E8F0E8] border border-[#C9DFCF]">
        {(
          [
            { id: 'organisations', label: `Organisations (${orgs.length})` },
            { id: 'donations', label: `Donations (${donations.length})` },
            { id: 'users', label: `Users (${users.length})` },
            { id: 'messages', label: `Contact Messages (${contacts.length})` },
          ] as { id: AdminTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer ${
              tab === t.id ? 'bg-white text-[#355B45] shadow-sm' : 'text-[#55705F]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Organisations */}
      {tab === 'organisations' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold text-[#355B45]">Recipient Organisations</h2>
            <button
              type="button"
              onClick={() => setShowAddOrg((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#355B45] text-[#FAFAF5] text-xs font-semibold hover:bg-[#294735] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Genuine Organisation
            </button>
          </div>

          {showAddOrg && (
            <form
              onSubmit={handleCreateOrg}
              className="rounded-2xl border border-[#C9DFCF] bg-white p-6 space-y-4"
            >
              <h3 className="text-base font-semibold text-[#355B45]">
                New Verified / Candidate Organisation
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <input
                  required
                  placeholder="Organisation Name *"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
                />
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as OrganisationType)}
                  className="px-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
                >
                  {ORGANISATION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <input
                  required
                  type="number"
                  min="1"
                  placeholder="Capacity (kg) *"
                  value={newCapacity}
                  onChange={(e) => setNewCapacity(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] font-mono-num"
                />
                <input
                  required
                  placeholder="Street Address *"
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
                />
                <input
                  required
                  maxLength={6}
                  placeholder="PIN Code *"
                  value={newPincode}
                  onChange={(e) => setNewPincode(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] font-mono-num"
                />
                <input
                  required
                  placeholder="City *"
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
                />
                <input
                  required
                  placeholder="State *"
                  value={newState}
                  onChange={(e) => setNewState(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
                />
                <input
                  required
                  placeholder="Contact Person *"
                  value={newContact}
                  onChange={(e) => setNewContact(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
                />
                <input
                  required
                  placeholder="Phone *"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
                />
                <input
                  required
                  type="email"
                  placeholder="Email *"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5]"
                />
                <label className="flex items-center gap-2 text-xs font-medium text-[#22392B]">
                  <input
                    type="checkbox"
                    checked={newVerified}
                    onChange={(e) => setNewVerified(e.target.checked)}
                  />
                  Mark as Verified immediately
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                {FOOD_CATEGORIES.map((cat) => {
                  const active = newCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() =>
                        setNewCategories((prev) =>
                          prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
                        )
                      }
                      className={`px-2.5 py-1 rounded-md text-xs border cursor-pointer ${
                        active
                          ? 'bg-[#355B45] text-[#FAFAF5] border-[#355B45]'
                          : 'bg-[#FAFAF5] text-[#22392B] border-[#C9DFCF]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#355B45] text-[#FAFAF5] text-xs font-semibold cursor-pointer"
              >
                Save Organisation
              </button>
            </form>
          )}

          <div className="space-y-3">
            {orgs.map((org) => (
              <div
                key={org.id}
                className="rounded-xl border border-[#C9DFCF] bg-white p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#55705F]">
                    <span className="font-mono-num font-semibold text-[#355B45]">
                      {org.orgCode}
                    </span>
                    <span>· {org.orgType}</span>
                    <span>· {org.verified ? 'Verified' : 'Unverified'}</span>
                    {org.isDemo && (
                      <span className="font-semibold text-[#6F5328]">· DEMO DATA</span>
                    )}
                  </div>
                  <div className="font-semibold text-[#22392B]">{org.name}</div>
                  <div className="text-xs text-[#55705F]">
                    {org.address}, {org.city}, {org.state} – {org.pincode} · Capacity:{' '}
                    <span className="font-mono-num">{org.capacityKg} kg</span> ·{' '}
                    {org.availabilityStatus}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleVerify(org)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      org.verified
                        ? 'bg-[#DDEFE5] text-[#22392B] border-[#B4D4BF]'
                        : 'bg-[#355B45] text-[#FAFAF5] border-[#355B45]'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {org.verified ? 'Verified' : 'Verify Now'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingOrg(org)}
                    className="px-3 py-1.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] text-xs font-semibold text-[#355B45] cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteOrg(org)}
                    className="px-3 py-1.5 rounded-lg border border-[#E2C9C4] bg-[#F5ECEA] text-xs font-semibold text-[#7B3A33] cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Donations */}
      {tab === 'donations' && (
        <div className="space-y-3">
          {donations.map((d) => (
            <div
              key={d.id}
              className="rounded-xl border border-[#C9DFCF] bg-white p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-num text-xs font-semibold text-[#355B45]">
                    {d.donationCode}
                  </span>
                  <StatusBadge status={d.status} />
                  {d.isDemo && (
                    <span className="text-xs font-semibold text-[#6F5328]">DEMO DATA</span>
                  )}
                </div>
                <div className="font-semibold text-[#22392B]">
                  {d.foodName} ({d.quantityKg} kg · {d.foodCategory})
                </div>
                <div className="text-xs text-[#55705F]">
                  Donor: {d.donorName} · {d.city}, {d.state}
                  {d.claimedByOrgName ? ` · Claimed by ${d.claimedByOrgName}` : ''}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  aria-label={`Update status for ${d.donationCode}`}
                  value={d.status}
                  onChange={(e) => handleAdminStatusChange(d.id, e.target.value as DonationStatus)}
                  className="px-3 py-1.5 rounded-lg border border-[#C9DFCF] bg-[#FAFAF5] text-xs font-medium"
                >
                  {DONATION_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleDeleteDonation(d)}
                  className="px-3 py-1.5 rounded-lg border border-[#E2C9C4] bg-[#F5ECEA] text-xs font-semibold text-[#7B3A33] cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 3: Users */}
      {tab === 'users' && (
        <div className="rounded-2xl border border-[#C9DFCF] bg-white overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#E8F0E8] text-xs text-[#355B45]">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Phone</th>
                <th className="px-4 py-3 font-semibold">Registered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8F0E8]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-medium text-[#22392B]">{u.name}</td>
                  <td className="px-4 py-3 text-[#55705F]">{u.email}</td>
                  <td className="px-4 py-3 capitalize font-medium text-[#355B45]">{u.role}</td>
                  <td className="px-4 py-3 text-[#55705F]">{u.phone || '—'}</td>
                  <td className="px-4 py-3 font-mono-num text-xs text-[#55705F]">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 4: Contact Messages */}
      {tab === 'messages' && (
        <div className="space-y-3">
          {contacts.length === 0 ? (
            <div className="rounded-xl border border-[#C9DFCF] bg-white p-8 text-center text-sm text-[#55705F]">
              No contact inquiries submitted yet.
            </div>
          ) : (
            contacts.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-[#C9DFCF] bg-white p-5 space-y-1.5"
              >
                <div className="flex flex-wrap justify-between gap-2 text-xs text-[#55705F]">
                  <span className="font-semibold text-[#355B45]">
                    {c.name} ({c.email})
                  </span>
                  <span className="font-mono-num">{new Date(c.createdAt).toLocaleString()}</span>
                </div>
                <div className="font-semibold text-sm text-[#22392B]">{c.subject}</div>
                <p className="text-sm text-[#55705F]">{c.message}</p>
              </div>
            ))
          )}
        </div>
      )}

      {/* Edit Organisation Modal */}
      {editingOrg && (
        <div className="fixed inset-0 z-50 bg-[#22392B]/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEditOrg}
            className="bg-[#FAFAF5] border border-[#C9DFCF] rounded-2xl max-w-lg w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-[#355B45]">Edit Organisation</h3>
            <div className="space-y-3 text-sm">
              <input
                required
                value={editingOrg.name}
                onChange={(e) => setEditingOrg({ ...editingOrg, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#C9DFCF] bg-white"
              />
              <input
                required
                value={editingOrg.address}
                onChange={(e) => setEditingOrg({ ...editingOrg, address: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#C9DFCF] bg-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  value={editingOrg.city}
                  onChange={(e) => setEditingOrg({ ...editingOrg, city: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-[#C9DFCF] bg-white"
                />
                <input
                  required
                  type="number"
                  value={editingOrg.capacityKg}
                  onChange={(e) =>
                    setEditingOrg({ ...editingOrg, capacityKg: Number(e.target.value) })
                  }
                  className="px-3 py-2 rounded-lg border border-[#C9DFCF] bg-white font-mono-num"
                />
              </div>
              <select
                value={editingOrg.availabilityStatus}
                onChange={(e) =>
                  setEditingOrg({
                    ...editingOrg,
                    availabilityStatus: e.target.value as AvailabilityStatus,
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-[#C9DFCF] bg-white"
              >
                <option value="Available">Available</option>
                <option value="Limited Capacity">Limited Capacity</option>
                <option value="Unavailable">Unavailable</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingOrg(null)}
                className="px-4 py-2 rounded-lg border border-[#C9DFCF] bg-white text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#355B45] text-[#FAFAF5] text-xs font-semibold cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
