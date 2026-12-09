import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, ShieldCheck, XCircle, ArrowRight, Route } from 'lucide-react';
import { api, resolveAssetUrl, getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

export function MatchResultsPage() {
  const { user } = useAuth();
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMatches = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/matches');
      setMatches(data.matches || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMatches();
  }, []);

  const handleReject = async (matchId) => {
    if (!window.confirm('Dismiss this match as unrelated?')) return;
    try {
      await api.post(`/matches/${matchId}/reject`);
      loadMatches();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">AI Match Results</h1>
        <p className="mt-1 text-sm text-slate-400">
          Ranked matches scored across visual features, semantic embeddings, category, color/brand, location, and time.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-400">
          Loading AI matches...
        </div>
      ) : matches.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <Sparkles className="mx-auto mb-3 h-8 w-8 text-cyan-400" />
          <p className="text-sm text-slate-300">No AI matches found for your reports yet.</p>
          <p className="mt-1 text-xs text-slate-500">
            Matches appear automatically when a matching lost or found report is submitted.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {matches.map((match) => {
            const isClaimant = String(match.lostUser?._id) === String(user?._id);
            const b = match.scoreBreakdown || {};
            return (
              <div key={match._id} className="glass-card rounded-2xl p-6">
                <div className="flex flex-col gap-4 border-b border-slate-800/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="rounded-xl bg-gradient-to-r from-purple-600/30 to-cyan-500/30 px-3 py-1 text-sm font-bold text-cyan-200">
                      {match.confidenceScore}% Match Confidence
                    </span>
                    <StatusBadge status={match.status} />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {['Match Confirmed', 'Item Recovered'].includes(match.status) ? (
                      <Link to={`/recovery/${match._id}`} className="btn-primary">
                        <Route className="h-4 w-4" />
                        Open Recovery
                      </Link>
                    ) : (
                      match.status !== 'Rejected' && (
                        <Link to={`/verification/${match._id}`} className="btn-primary">
                          <ShieldCheck className="h-4 w-4" />
                          {isClaimant ? 'Verify Ownership' : 'View Verification'}
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      )
                    )}
                    {match.status !== 'Rejected' && match.status !== 'Item Recovered' && (
                      <button onClick={() => handleReject(match._id)} className="btn-secondary text-rose-300">
                        <XCircle className="h-4 w-4" />
                        Dismiss
                      </button>
                    )}
                  </div>
                </div>

                <p className="mt-3 text-sm text-slate-300">{match.matchRationale}</p>

                {/* Lost vs Found Side-by-Side */}
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {[
                    { label: 'Lost Report', item: match.lostItem },
                    { label: 'Found Report', item: match.foundItem },
                  ].map(({ label, item }) => (
                    <div key={label} className="rounded-xl border border-slate-800 bg-[#070b18]/80 p-4">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        {label}
                      </span>
                      <div className="mt-2 flex gap-3">
                        {item?.imageUrl && (
                          <img
                            src={resolveAssetUrl(item.imageUrl)}
                            alt={item.title}
                            className="h-20 w-20 shrink-0 rounded-lg object-cover"
                          />
                        )}
                        <div className="min-w-0">
                          <h3 className="truncate font-semibold text-white">{item?.title}</h3>
                          <p className="text-xs text-cyan-400">{item?.category}</p>
                          <p className="mt-1 line-clamp-2 text-xs text-slate-400">{item?.description}</p>
                          <p className="mt-1 text-[11px] text-slate-500">{item?.location?.address}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Score Breakdown */}
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-6">
                  {[
                    { label: 'Visual', val: b.visualScore },
                    { label: 'Semantic', val: b.semanticScore },
                    { label: 'Category', val: b.categoryScore },
                    { label: 'Features', val: b.featureColorScore },
                    { label: 'Location', val: b.locationScore },
                    { label: 'Time', val: b.timeScore },
                  ].map((metric) => (
                    <div key={metric.label} className="rounded-lg border border-slate-800/90 bg-slate-950/60 p-2 text-center">
                      <p className="text-[11px] text-slate-400">{metric.label}</p>
                      <p className="text-sm font-bold text-cyan-300">{metric.val ?? 0}%</p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
