import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Route, KeyRound, Send, CheckCircle2, Calendar, Bot } from 'lucide-react';
import { api, getErrorMessage } from '../api/client.js';
import { StatusBadge } from '../components/StatusBadge.jsx';

export function RecoveryTrackingPage() {
  const { matchId } = useParams();
  const [recoveries, setRecoveries] = useState([]);
  const [selectedMatchId, setSelectedMatchId] = useState(matchId || '');
  const [recovery, setRecovery] = useState(null);
  const [handoffForm, setHandoffForm] = useState({
    handoffMethod: 'security_desk',
    meetingPoint: '',
    scheduledAt: '',
  });
  const [messageText, setMessageText] = useState('');
  const [pickupCode, setPickupCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!matchId) {
      api
        .get('/recoveries')
        .then((res) => {
          const list = res.data.recoveries || [];
          setRecoveries(list);
          if (list.length > 0) {
            setSelectedMatchId(list[0].match?._id || list[0].match);
          }
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    } else {
      setSelectedMatchId(matchId);
    }
  }, [matchId]);

  const loadRecovery = async (mId) => {
    if (!mId) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/recoveries/${mId}`);
      setRecovery(data.recovery);
      setHandoffForm({
        handoffMethod: data.recovery.handoffMethod || 'security_desk',
        meetingPoint: data.recovery.meetingPoint || '',
        scheduledAt: data.recovery.scheduledAt
          ? new Date(data.recovery.scheduledAt).toISOString().slice(0, 16)
          : '',
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedMatchId) loadRecovery(selectedMatchId);
  }, [selectedMatchId]);

  const handleSchedule = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const { data } = await api.post(`/recoveries/${selectedMatchId}/schedule`, handoffForm);
      setRecovery(data.recovery);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!messageText.trim()) return;
    try {
      const { data } = await api.post(`/recoveries/${selectedMatchId}/messages`, { text: messageText });
      setRecovery(data.recovery);
      setMessageText('');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleStatusUpdate = async (status) => {
    setError('');
    try {
      const { data } = await api.patch(`/recoveries/${selectedMatchId}/status`, {
        status,
        securityCode: status === 'completed' ? pickupCode : undefined,
      });
      setRecovery(data.recovery);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">Recovery Coordination &amp; Tracking</h1>
          <p className="mt-1 text-sm text-slate-400">
            Coordinated by RecoveryCoordinationAgent with verified pickup security codes.
          </p>
        </div>

        {!matchId && recoveries.length > 0 && (
          <select
            value={selectedMatchId}
            onChange={(e) => setSelectedMatchId(e.target.value)}
            className="input-dark sm:w-72"
          >
            {recoveries.map((r) => (
              <option key={r._id} value={r.match?._id || r.match}>
                {r.match?.foundItem?.title || 'Recovery Case'} ({r.status})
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
          Loading recovery workspace...
        </div>
      ) : !recovery ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <Route className="mx-auto mb-3 h-8 w-8 text-cyan-400" />
          <p className="text-sm text-slate-300">No active recovery workflow found.</p>
          <p className="mt-1 text-xs text-slate-500">
            Recovery starts automatically once <Link to="/verification" className="text-cyan-400 underline">Ownership Verification</Link> is confirmed.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left Column: Steps & Schedule */}
          <div className="space-y-6 lg:col-span-2">
            <div className="glass-card rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    {recovery.match?.foundItem?.title || 'Verified Item Recovery'}
                  </h2>
                  <p className="text-xs text-slate-400">
                    Owner: {recovery.lostUser?.name} • Finder: {recovery.foundUser?.name}
                  </p>
                </div>
                <StatusBadge status={recovery.status} />
              </div>

              {/* Security Code Card */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-purple-500/30 bg-purple-500/10 p-4">
                <div className="flex items-center gap-3">
                  <KeyRound className="h-6 w-6 text-purple-300" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-purple-200">
                      Security Handoff Code
                    </p>
                    <p className="text-xs text-slate-400">
                      Present and verify this code at pickup to mark the item recovered.
                    </p>
                  </div>
                </div>
                <span className="rounded-xl bg-[#070b18] px-4 py-2 font-mono text-xl font-bold tracking-widest text-cyan-300">
                  {recovery.securityCode}
                </span>
              </div>

              {/* Progress Steps */}
              <div className="mt-5 space-y-2.5">
                {recovery.coordinationSteps?.map((step, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#070b18]/75 px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">{step.step}</p>
                      <p className="text-xs text-slate-400">{step.note}</p>
                    </div>
                    <StatusBadge status={step.status} />
                  </div>
                ))}
              </div>
            </div>

            {/* Schedule Handoff */}
            {recovery.status !== 'completed' && (
              <form onSubmit={handleSchedule} className="glass-card space-y-4 rounded-2xl p-6">
                <h3 className="flex items-center gap-2 text-base font-bold text-white">
                  <Calendar className="h-4 w-4 text-cyan-400" />
                  Schedule Safe Handoff
                </h3>
                <div className="grid gap-4 sm:grid-cols-3">
                  <select
                    value={handoffForm.handoffMethod}
                    onChange={(e) => setHandoffForm({ ...handoffForm, handoffMethod: e.target.value })}
                    className="input-dark"
                  >
                    <option value="security_desk">Security / Lost &amp; Found Desk</option>
                    <option value="in_person_public">Public Landmark Meetup</option>
                    <option value="courier">Verified Courier</option>
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="Meeting point / Desk name"
                    value={handoffForm.meetingPoint}
                    onChange={(e) => setHandoffForm({ ...handoffForm, meetingPoint: e.target.value })}
                    className="input-dark"
                  />
                  <input
                    type="datetime-local"
                    value={handoffForm.scheduledAt}
                    onChange={(e) => setHandoffForm({ ...handoffForm, scheduledAt: e.target.value })}
                    className="input-dark"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button type="submit" className="btn-secondary">
                    Update Handoff Plan
                  </button>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate('handed_over')}
                      className="btn-secondary text-cyan-300"
                    >
                      Mark Handed Over
                    </button>
                    <input
                      type="text"
                      placeholder="Enter 6-char code"
                      value={pickupCode}
                      onChange={(e) => setPickupCode(e.target.value)}
                      className="input-dark w-36 font-mono uppercase"
                    />
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate('completed')}
                      className="btn-primary"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Confirm Recovered
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>

          {/* Right Column: Coordinated Chat */}
          <div className="glass-card flex h-[540px] flex-col justify-between rounded-2xl p-5">
            <div className="border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white">Coordinated Recovery Thread</h3>
              <p className="text-xs text-slate-400">Owner, Finder &amp; RecoveryCoordinationAgent</p>
            </div>

            <div className="my-3 flex-1 space-y-3 overflow-y-auto pr-1">
              {recovery.messages?.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl p-3 text-xs ${
                    m.isAgentGuide
                      ? 'border border-cyan-500/30 bg-cyan-500/10 text-cyan-100'
                      : 'border border-slate-800 bg-[#070b18] text-slate-200'
                  }`}
                >
                  <div className="mb-1 flex items-center gap-1.5 font-semibold">
                    {m.isAgentGuide && <Bot className="h-3.5 w-3.5 text-cyan-400" />}
                    <span>{m.senderName}</span>
                    <span className="text-[10px] uppercase text-slate-500">({m.senderRole})</span>
                  </div>
                  <p className="leading-relaxed">{m.text}</p>
                </div>
              ))}
            </div>

            <form onSubmit={handleSendMessage} className="flex gap-2">
              <input
                type="text"
                placeholder="Coordinate pickup details..."
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                className="input-dark"
              />
              <button type="submit" className="btn-primary px-3.5" aria-label="Send message">
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
