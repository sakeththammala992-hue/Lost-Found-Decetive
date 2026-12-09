import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ShieldCheck, Lock, Loader2, CheckCircle2, AlertCircle, Route } from 'lucide-react';
import { api, getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { AgentPipelineTimeline } from '../components/AgentPipelineTimeline.jsx';

export function OwnershipVerificationPage() {
  const { matchId } = useParams();
  const { user } = useAuth();
  const [matches, setMatches] = useState([]);
  const [selectedMatchId, setSelectedMatchId] = useState(matchId || '');
  const [match, setMatch] = useState(null);
  const [verification, setVerification] = useState(null);
  const [answers, setAnswers] = useState({});
  const [agentLogs, setAgentLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!matchId) {
      api
        .get('/matches')
        .then((res) => {
          const list = (res.data.matches || []).filter((m) => m.status !== 'Rejected');
          setMatches(list);
          if (list.length > 0) setSelectedMatchId(list[0]._id);
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    } else {
      setSelectedMatchId(matchId);
    }
  }, [matchId]);

  const loadDetails = async (id) => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const [mRes, vRes] = await Promise.all([
        api.get(`/matches/${id}`),
        api.get(`/verifications/${id}`),
      ]);
      setMatch(mRes.data.match);
      setAgentLogs(mRes.data.agentLogs || []);
      setVerification(vRes.data.verification);

      if (vRes.data.verification?.answers?.length) {
        const mapped = {};
        vRes.data.verification.answers.forEach((a) => {
          mapped[a.questionId] = a.answer;
        });
        setAnswers(mapped);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedMatchId) loadDetails(selectedMatchId);
  }, [selectedMatchId]);

  const handleInitiate = async () => {
    setSubmitting(true);
    setError('');
    try {
      const { data } = await api.post(`/verifications/initiate/${selectedMatchId}`);
      setVerification(data.verification);
      if (data.agentLog) setAgentLogs((prev) => [data.agentLog, ...prev]);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitAnswers = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload = (verification?.questions || []).map((q) => ({
        questionId: q.id,
        answer: answers[q.id] || '',
      }));
      const { data } = await api.post(`/verifications/${verification._id}/submit`, {
        answers: payload,
      });
      setVerification(data.verification);
      if (data.agentLog) setAgentLogs((prev) => [data.agentLog, ...prev]);
      loadDetails(selectedMatchId);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewDecision = async (decision) => {
    setSubmitting(true);
    try {
      await api.post(`/verifications/${verification._id}/review`, { decision });
      loadDetails(selectedMatchId);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const isClaimant = match && String(match.lostUser?._id) === String(user?._id);
  const isFinderOrAdmin =
    match && (String(match.foundUser?._id) === String(user?._id) || user?.role === 'admin');

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">AI Ownership Verification</h1>
          <p className="mt-1 text-sm text-slate-400">
            OwnershipVerificationAgent verifies rightful owners via private questions without exposing hidden item details.
          </p>
        </div>

        {!matchId && matches.length > 0 && (
          <select
            value={selectedMatchId}
            onChange={(e) => setSelectedMatchId(e.target.value)}
            className="input-dark sm:w-72"
          >
            {matches.map((m) => (
              <option key={m._id} value={m._id}>
                {m.lostItem?.title} ({m.confidenceScore}%)
              </option>
            ))}
          </select>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-400">
          Loading verification workspace...
        </div>
      ) : !match ? (
        <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-400">
          No active match selected. Visit <Link to="/matches" className="text-cyan-400 underline">AI Match Results</Link> first.
        </div>
      ) : (
        <>
          <div className="glass-card rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-lg font-bold text-white">
                  {match.lostItem?.title} ↔ {match.foundItem?.title}
                </h2>
                <p className="text-xs text-slate-400">Match Confidence: {match.confidenceScore}%</p>
              </div>
              <StatusBadge status={match.status} />
            </div>

            {!verification ? (
              <div className="mt-6 space-y-4 text-center">
                <Lock className="mx-auto h-10 w-10 text-purple-400" />
                <p className="text-sm text-slate-300">
                  {isClaimant || user?.role === 'admin'
                    ? 'Generate a personalized private ownership challenge to prove this item belongs to you.'
                    : 'Waiting for the lost-item owner (claimant) to initiate AI ownership verification.'}
                </p>
                {(isClaimant || user?.role === 'admin') && (
                  <button onClick={handleInitiate} disabled={submitting} className="btn-primary">
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                    Generate AI Verification Questions
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-6 space-y-6">
                {/* Evaluation Banner */}
                {verification.aiEvaluation?.verdict && verification.aiEvaluation.verdict !== 'pending' && (
                  <div
                    className={`rounded-xl border p-4 ${
                      verification.aiEvaluation.verdict === 'verified'
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                        : verification.aiEvaluation.verdict === 'needs_review'
                          ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                          : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-bold">
                        {verification.aiEvaluation.verdict === 'verified' ? (
                          <CheckCircle2 className="h-5 w-5" />
                        ) : (
                          <AlertCircle className="h-5 w-5" />
                        )}
                        Verdict: {verification.aiEvaluation.verdict.replace('_', ' ').toUpperCase()} (
                        {verification.aiEvaluation.score}/100)
                      </span>
                      {verification.aiEvaluation.verdict === 'verified' && (
                        <Link to={`/recovery/${match._id}`} className="btn-primary py-1.5 text-xs">
                          <Route className="h-3.5 w-3.5" />
                          Proceed to Recovery
                        </Link>
                      )}
                    </div>
                    <p className="mt-2 text-sm">{verification.aiEvaluation.reasoning}</p>
                  </div>
                )}

                {/* Questions & Answers Form */}
                <form onSubmit={handleSubmitAnswers} className="space-y-4">
                  {verification.questions?.map((q, idx) => (
                    <div key={q.id} className="rounded-xl border border-slate-800 bg-[#070b18]/80 p-4">
                      <label className="block text-sm font-semibold text-white">
                        Q{idx + 1}. {q.question}
                      </label>
                      <span className="mt-0.5 inline-block text-[11px] uppercase tracking-wider text-purple-300">
                        Focus: {q.focusArea.replace(/_/g, ' ')}
                      </span>
                      <textarea
                        rows={2}
                        required
                        disabled={!isClaimant || verification.status === 'verified'}
                        placeholder="Provide specific identifying details..."
                        value={answers[q.id] || ''}
                        onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                        className="input-dark mt-2"
                      />
                    </div>
                  ))}

                  {isClaimant && verification.status !== 'verified' && (
                    <div className="flex justify-end">
                      <button type="submit" disabled={submitting} className="btn-primary">
                        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                        Submit Answers for AI Verification
                      </button>
                    </div>
                  )}
                </form>

                {/* Finder / Admin Override Review */}
                {isFinderOrAdmin && verification.status !== 'verified' && verification.answers?.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                    <span className="text-xs text-slate-300">
                      Finder / Admin Review: Confirm or reject this claimant&apos;s responses manually if needed.
                    </span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleReviewDecision('verified')}
                        disabled={submitting}
                        className="btn-primary py-2 text-xs"
                      >
                        Approve Ownership
                      </button>
                      <button
                        onClick={() => handleReviewDecision('rejected')}
                        disabled={submitting}
                        className="btn-secondary py-2 text-xs text-rose-300"
                      >
                        Reject Claim
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {agentLogs[0]?.steps && <AgentPipelineTimeline steps={agentLogs[0].steps} />}
        </>
      )}
    </div>
  );
}
