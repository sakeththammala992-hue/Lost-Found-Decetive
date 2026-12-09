import { useEffect, useState } from 'react';
import { Search, MapPin, Calendar, Flag, Sparkles } from 'lucide-react';
import { api, resolveAssetUrl, getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

const CATEGORIES = [
  'All',
  'Electronics',
  'Wallets & Cards',
  'Keys',
  'Bags & Luggage',
  'Jewelry & Watches',
  'Documents & IDs',
  'Clothing & Accessories',
  'Eyewear',
  'Pets',
  'Other',
];

export function BrowseItemsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState('');
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState('');

  const fetchItems = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/items', {
        params: {
          ...(type ? { type } : {}),
          ...(category !== 'All' ? { category } : {}),
          ...(search.trim() ? { search: search.trim() } : {}),
        },
      });
      setItems(data.items || []);
    } catch (err) {
      setFeedback(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, [type, category]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchItems();
  };

  const handleFlag = async (itemId) => {
    const reason = window.prompt('Why are you flagging this report as suspicious?');
    if (!reason || !reason.trim()) return;
    try {
      const { data } = await api.post(`/items/${itemId}/flag`, { reason });
      setFeedback(data.message);
    } catch (err) {
      setFeedback(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">Browse Lost &amp; Found Reports</h1>
        <p className="mt-1 text-sm text-slate-400">
          Public listings redact private verification details and exact storage locations for security.
        </p>
      </div>

      {/* Filters */}
      <form onSubmit={handleSearchSubmit} className="glass-card grid gap-4 rounded-2xl p-4 md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
          <input
            type="text"
            placeholder="Search by item name, tag, brand, or location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-dark pl-10"
          />
        </div>

        <select value={type} onChange={(e) => setType(e.target.value)} className="input-dark">
          <option value="">All Types (Lost &amp; Found)</option>
          <option value="lost">Lost Only</option>
          <option value="found">Found Only</option>
        </select>

        <div className="flex gap-2">
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-dark">
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button type="submit" className="btn-primary shrink-0">
            Search
          </button>
        </div>
      </form>

      {feedback && (
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2.5 text-xs text-cyan-200">
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-400">
          Searching database...
        </div>
      ) : items.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-400">
          No matching item reports found.
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <div key={item._id} className="glass-card glass-card-hover flex flex-col justify-between rounded-2xl p-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex gap-2">
                    <StatusBadge status={item.type} />
                    <StatusBadge status={item.status} />
                  </div>
                  <span className="text-xs text-slate-400">{item.category}</span>
                </div>

                {item.imageUrl ? (
                  <img
                    src={resolveAssetUrl(item.imageUrl)}
                    alt={item.title}
                    className="mt-3 h-44 w-full rounded-xl object-cover"
                  />
                ) : (
                  <div className="mt-3 flex h-32 items-center justify-center rounded-xl border border-slate-800 bg-[#070b18] text-xs text-slate-500">
                    No photograph uploaded
                  </div>
                )}

                <h3 className="mt-3 text-base font-bold text-white">{item.title}</h3>
                <p className="mt-1.5 line-clamp-2 text-sm text-slate-400">{item.description}</p>

                {item.aiAnalysis?.tags?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {item.aiAnalysis.tags.slice(0, 4).map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 rounded-full bg-purple-500/10 px-2 py-0.5 text-[11px] text-purple-200"
                      >
                        <Sparkles className="h-2.5 w-2.5" />
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-4 space-y-1.5 border-t border-slate-800/80 pt-3 text-xs text-slate-400">
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                  <span className="truncate">{item.location?.address}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-cyan-400" />
                    {new Date(item.dateTime).toLocaleDateString()}
                  </span>
                  {user && (
                    <button
                      onClick={() => handleFlag(item._id)}
                      className="inline-flex items-center gap-1 text-slate-500 hover:text-amber-300"
                    >
                      <Flag className="h-3 w-3" />
                      Flag
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
