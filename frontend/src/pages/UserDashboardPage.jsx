import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, PackageCheck, Sparkles, Bell, Route, Trash2, RefreshCw } from 'lucide-react';
import { api, resolveAssetUrl, getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

export function UserDashboardPage() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [matches, setMatches] = useState([]);
  const [recoveries, setRecoveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scanMsg, setScanMsg] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [itemsRes, matchesRes, recRes] = await Promise.all([
        api.get('/items/my'),
        api.get('/matches'),
        api.get('/recoveries'),
      ]);
      setItems(itemsRes.data.items || []);
      setMatches(matchesRes.data.matches || []);
      setRecoveries(recRes.data.recoveries || []);
    } catch (err) {
      console.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleScan = async (itemId) => {
    setScanMsg('Running MatchingAgent...');
    try {
      const { data } = await api.post(`/matches/scan/${itemId}`);
      setScanMsg(data.message);
      loadDashboard();
    } catch (err) {
      setScanMsg(getErrorMessage(err));
    }
  };

  const handleDelete = async (itemId) => {
    if (!window.confirm('Delete this item report?')) return;
    try {
      await api.delete(`/items/${itemId}`);
      setItems((prev) => prev.filter((i) => i._id !== itemId));
    } catch (err) {
      alert(getErrorMessage(err));
    }
  };

  const lostCount = items.filter((i) => i.type === 'lost').length;
  const foundCount = items.filter((i) => i.type === 'found').length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">Welcome, {user?.name}</h1>
          <p className="mt-1 text-sm text-slate-400">
            Monitor your lost &amp; found reports, AI match alerts, and active recoveries.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/report-lost" className="btn-primary">
            <PlusCircle className="h-4 w-4" />
            Report Lost
          </Link>
          <Link to="/report-found" className="btn-secondary">
            <PackageCheck className="h-4 w-4" />
            Report Found
          </Link>
        </div>
      </div>

      {scanMsg && (
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-3 text-sm text-cyan-200">
          {scanMsg}
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'My Lost Reports', value: lostCount, color: 'text-rose-300', icon: PlusCircle },
          { label: 'My Found Reports', value: foundCount, color: 'text-cyan-300', icon: PackageCheck },
          { label: 'Active AI Matches', value: matches.length, color: 'text-purple-300', icon: Sparkles },
          { label: 'Active Recoveries', value: recoveries.length, color: 'text-emerald-300', icon: Route },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {card.label}
                </span>
                <Icon className={`h-5 w-5 ${card.color}`} />
              </div>
              <p className="mt-3 text-3xl font-bold text-white">{card.value}</p>
            </div>
          );
        })}
      </div>

      {/* Personal Reports */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Your Reported Items</h2>
          <Link to="/matches" className="text-xs font-semibold text-cyan-400 hover:underline">
            View All Matches →
          </Link>
        </div>

        {loading ? (
          <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
            Loading your reports...
          </div>
        ) : items.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center">
            <p className="text-sm text-slate-300">You have not reported any lost or found items yet.</p>
            <div className="mt-4 flex justify-center gap-3">
              <Link to="/report-lost" className="btn-primary">
                Report Lost Item
              </Link>
              <Link to="/report-found" className="btn-secondary">
                Report Found Item
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => (
              <div key={item._id} className="glass-card glass-card-hover flex flex-col justify-between rounded-2xl p-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                      <StatusBadge status={item.type} />
                      <StatusBadge status={item.status} />
                    </div>
                    <span className="text-xs text-slate-500">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  {item.imageUrl && (
                    <img
                      src={resolveAssetUrl(item.imageUrl)}
                      alt={item.title}
                      className="mt-3 h-40 w-full rounded-xl object-cover"
                    />
                  )}

                  <h3 className="mt-3 text-base font-bold text-white">{item.title}</h3>
                  <p className="text-xs text-cyan-400">{item.category}</p>
                  <p className="mt-2 line-clamp-2 text-sm text-slate-400">{item.description}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3">
                  <button
                    onClick={() => handleScan(item._id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Re-Scan AI Match
                  </button>
                  <button
                    onClick={() => handleDelete(item._id)}
                    className="inline-flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
