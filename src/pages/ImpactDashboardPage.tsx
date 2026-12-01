import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api } from '../api';
import { StatusBadge } from '../components/StatusBadge';
import type { ImpactStatsResponse } from '../types';

type ViewScope = 'combined' | 'real' | 'demo';

export function ImpactDashboardPage() {
  const [stats, setStats] = useState<ImpactStatsResponse | null>(null);
  const [scope, setScope] = useState<ViewScope>('combined');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getImpactStats();
      setStats(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard statistics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const activeMetrics = stats ? stats[scope] : null;
  const maxCategoryKg = stats
    ? Math.max(...stats.byCategory.map((c) => c.totalKg), 1)
    : 1;
  const maxCityKg = stats && stats.byCity.length > 0
    ? Math.max(...stats.byCity.map((c) => c.totalKg), 1)
    : 1;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <h1 className="text-3xl sm:text-4xl font-bold text-[#355B45]">Impact Dashboard</h1>
          <p className="text-base text-[#55705F]">
            Every figure below is computed directly from persistent SQLite database records. Switch
            between Combined, Live User Records, and Sample Demo Records for complete transparency.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#E8F0E8] rounded-xl border border-[#C9DFCF]">
            {(
              [
                { id: 'combined', label: 'All Records' },
                { id: 'real', label: 'Live Records Only' },
                { id: 'demo', label: 'Demo Records Only' },
              ] as { id: ViewScope; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScope(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  scope === tab.id
                    ? 'bg-white text-[#355B45] shadow-sm'
                    : 'text-[#55705F] hover:text-[#355B45]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={loadStats}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#C9DFCF] bg-white text-xs font-semibold text-[#355B45] hover:bg-[#E8F0E8] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#E2C9C4] bg-[#F5ECEA] p-4 text-sm text-[#7B3A33]">
          {error}
        </div>
      )}

      {/* Primary KPI Cards */}
      {activeMetrics && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="rounded-2xl border border-[#C9DFCF] bg-white p-5 space-y-1">
            <div className="text-xs font-medium text-[#55705F]">Total Donations Submitted</div>
            <div className="text-3xl font-bold font-mono-num text-[#355B45]">
              {activeMetrics.totalDonations}
            </div>
            <div className="text-xs text-[#55705F]">
              {stats?.real.totalDonations} live · {stats?.demo.totalDonations} demo
            </div>
          </div>

          <div className="rounded-2xl border border-[#C9DFCF] bg-[#DDEFE5] p-5 space-y-1">
            <div className="text-xs font-medium text-[#22392B]">Food Rescued (Collected/Done)</div>
            <div className="text-3xl font-bold font-mono-num text-[#355B45]">
              {activeMetrics.totalRescuedKg} kg
            </div>
            <div className="text-xs text-[#22392B]">
              {activeMetrics.totalPledgedKg} kg total pledged
            </div>
          </div>

          <div className="rounded-2xl border border-[#C9DFCF] bg-white p-5 space-y-1">
            <div className="text-xs font-medium text-[#55705F]">Completed Donations</div>
            <div className="text-3xl font-bold font-mono-num text-[#355B45]">
              {activeMetrics.completedDonations}
            </div>
            <div className="text-xs text-[#55705F]">Verified handovers finished</div>
          </div>

          <div className="rounded-2xl border border-[#C9DFCF] bg-white p-5 space-y-1">
            <div className="text-xs font-medium text-[#55705F]">Participating Organisations</div>
            <div className="text-3xl font-bold font-mono-num text-[#355B45]">
              {activeMetrics.participatingOrgs}
            </div>
            <div className="text-xs text-[#55705F]">
              {activeMetrics.verifiedOrgs} verified recipients
            </div>
          </div>

          <div className="rounded-2xl border border-[#C9DFCF] bg-white p-5 space-y-1">
            <div className="text-xs font-medium text-[#55705F]">Active Donations</div>
            <div className="text-3xl font-bold font-mono-num text-[#355B45]">
              {activeMetrics.activeDonations}
            </div>
            <div className="text-xs text-[#55705F]">Available or in progress</div>
          </div>
        </div>
      )}

      {/* Charts Section */}
      {stats && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Category Chart */}
          <div className="rounded-2xl border border-[#C9DFCF] bg-white p-6 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-[#355B45]">
                Food Volume by Category (All Logged Donations)
              </h2>
              <p className="text-xs text-[#55705F]">
                Calculated in kilograms across all submitted records.
              </p>
            </div>
            <div className="space-y-3">
              {stats.byCategory.map((item) => {
                const widthPct = Math.max(
                  item.totalKg > 0 ? Math.round((item.totalKg / maxCategoryKg) * 100) : 0,
                  item.totalKg > 0 ? 4 : 0
                );
                return (
                  <div key={item.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#22392B]">
                        {item.category}
                        {item.isDemoCount > 0 && (
                          <span className="text-[#55705F]"> ({item.isDemoCount} demo)</span>
                        )}
                      </span>
                      <span className="font-mono-num text-[#355B45] font-semibold">
                        {item.totalKg} kg ({item.count})
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-[#E8F0E8] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#355B45] transition-all"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* City Breakdown Chart */}
          <div className="rounded-2xl border border-[#C9DFCF] bg-white p-6 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-[#355B45]">
                Donations by City
              </h2>
              <p className="text-xs text-[#55705F]">
                Cities currently represented in the donations database.
              </p>
            </div>
            {stats.byCity.length === 0 ? (
              <p className="text-sm text-[#55705F] py-6">No donation records logged yet.</p>
            ) : (
              <div className="space-y-3">
                {stats.byCity.map((c) => {
                  const widthPct = Math.max(Math.round((c.totalKg / maxCityKg) * 100), 6);
                  return (
                    <div key={c.city} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#22392B]">{c.city}</span>
                        <span className="font-mono-num text-[#355B45] font-semibold">
                          {c.totalKg} kg ({c.count} {c.count === 1 ? 'listing' : 'listings'})
                        </span>
                      </div>
                      <div className="w-full h-3 rounded-full bg-[#F2EDE3] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#5C896C] transition-all"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recent Activity Log */}
      {stats && (
        <div className="rounded-2xl border border-[#C9DFCF] bg-white p-6 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-[#355B45]">Recent Rescue Activity Log</h2>
            <p className="text-xs text-[#55705F]">
              Real-time database audit trail showing live and demo events separately labeled.
            </p>
          </div>

          {stats.recentEvents.length === 0 ? (
            <p className="text-sm text-[#55705F]">No activity logged yet.</p>
          ) : (
            <div className="divide-y divide-[#E8F0E8]">
              {stats.recentEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num text-xs font-semibold text-[#355B45]">
                        {ev.donationCode}
                      </span>
                      <span className="font-medium text-[#22392B]">{ev.foodName}</span>
                      {ev.isDemo && (
                        <span className="text-xs font-semibold text-[#6F5328]">DEMO DATA</span>
                      )}
                    </div>
                    <p className="text-xs text-[#55705F]">
                      {ev.actorName}: {ev.note}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <StatusBadge status={ev.status} />
                    <span className="text-xs font-mono-num text-[#55705F]">
                      {new Date(ev.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
