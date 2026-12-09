import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Users, ShieldAlert, CheckCircle2, Clock, Flag, Bot } from 'lucide-react';
import { api, getErrorMessage } from '../api/client.js';

const COLORS = ['#f43f5e', '#22d3ee', '#10b981', '#a855f7', '#3b82f6'];

export function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [users, setUsers] = useState([]);
  const [flagged, setFlagged] = useState([]);
  const [agentLogs, setAgentLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAdmin = async () => {
    setLoading(true);
    try {
      const [sRes, aRes, uRes, fRes, lRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/analytics'),
        api.get('/admin/users'),
        api.get('/admin/flagged'),
        api.get('/admin/agent-logs'),
      ]);
      setStats(sRes.data.stats);
      setAnalytics(aRes.data.analytics);
      setUsers(uRes.data.users || []);
      setFlagged(fRes.data.items || []);
      setAgentLogs(lRes.data.logs || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdmin();
  }, []);

  const toggleSuspend = async (u) => {
    try {
      await api.patch(`/admin/users/${u._id}`, { isSuspended: !u.isSuspended });
      loadAdmin();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const toggleRole = async (u) => {
    const nextRole = u.role === 'admin' ? 'user' : 'admin';
    try {
      await api.patch(`/admin/users/${u._id}`, { role: nextRole });
      loadAdmin();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) {
    return (
      <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-400">
        Loading Admin &amp; Analytics Dashboard...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">Admin &amp; Analytics Dashboard</h1>
        <p className="mt-1 text-sm text-slate-400">
          Live platform telemetry, recovery analytics, flagged reports, user controls, and multi-agent audit logs.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* KPI Grid */}
      {stats && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Total Users', value: stats.totalUsers, icon: Users },
            { label: 'Lost / Found Items', value: `${stats.totalLostItems} / ${stats.totalFoundItems}`, icon: ShieldAlert },
            { label: 'Matches / Recovered', value: `${stats.successfulMatches} / ${stats.recoveredItems}`, icon: CheckCircle2 },
            { label: 'Pending Verifications / Flags', value: `${stats.pendingVerifications} / ${stats.flaggedReports}`, icon: Flag },
          ].map((k) => {
            const Icon = k.icon;
            return (
              <div key={k.label} className="glass-card rounded-2xl p-5">
                <div className="flex items-center justify-between text-xs uppercase tracking-wider text-slate-400">
                  <span>{k.label}</span>
                  <Icon className="h-4 w-4 text-cyan-400" />
                </div>
                <p className="mt-2 text-2xl font-bold text-white">{k.value}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Analytics Summary & Charts */}
      {analytics && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="glass-card rounded-2xl p-5">
              <p className="text-xs uppercase tracking-wider text-slate-400">Successful Recovery Rate</p>
              <p className="mt-2 text-3xl font-bold text-emerald-400">{analytics.recoveryRate}%</p>
            </div>
            <div className="glass-card rounded-2xl p-5">
              <p className="text-xs uppercase tracking-wider text-slate-400">Average Recovery Time</p>
              <p className="mt-2 flex items-center gap-2 text-3xl font-bold text-cyan-300">
                <Clock className="h-6 w-6" />
                {analytics.avgRecoveryHours} hrs
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Lost vs Found vs Recovered */}
            <div className="glass-card rounded-2xl p-5">
              <h2 className="mb-4 text-sm font-bold text-white">Lost vs. Found vs. Recovered</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={analytics.lostVsFound} dataKey="value" nameKey="name" outerRadius={85} label>
                      {analytics.lostVsFound.map((_, idx) => (
                        <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ background: '#070b18', borderColor: '#334155' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Top Categories */}
            <div className="glass-card rounded-2xl p-5">
              <h2 className="mb-4 text-sm font-bold text-white">Most Commonly Lost Categories</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.topCategories}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="category" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={{ background: '#070b18', borderColor: '#334155' }} />
                    <Bar dataKey="count" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Monthly Trends */}
            <div className="glass-card rounded-2xl p-5">
              <h2 className="mb-4 text-sm font-bold text-white">Monthly Recovery Trends</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics.monthlyTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={{ background: '#070b18', borderColor: '#334155' }} />
                    <Line type="monotone" dataKey="lost" stroke="#f43f5e" strokeWidth={2} />
                    <Line type="monotone" dataKey="found" stroke="#22d3ee" strokeWidth={2} />
                    <Line type="monotone" dataKey="recovered" stroke="#10b981" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}

      {/* User Management */}
      <div className="glass-card rounded-2xl p-6">
        <h2 className="mb-4 text-base font-bold text-white">User Management</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
              <tr>
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {users.map((u) => (
                <tr key={u._id}>
                  <td className="py-3 pr-4 font-medium text-white">{u.name}</td>
                  <td className="py-3 pr-4 text-slate-400">{u.email}</td>
                  <td className="py-3 pr-4 uppercase text-purple-300">{u.role}</td>
                  <td className="py-3 pr-4">
                    <span className={u.isSuspended ? 'text-rose-400' : 'text-emerald-400'}>
                      {u.isSuspended ? 'Suspended' : 'Active'}
                    </span>
                  </td>
                  <td className="flex gap-2 py-3">
                    <button onClick={() => toggleRole(u)} className="btn-secondary py-1 text-xs">
                      Toggle Role
                    </button>
                    <button onClick={() => toggleSuspend(u)} className="btn-secondary py-1 text-xs">
                      {u.isSuspended ? 'Reinstate' : 'Suspend'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Flagged Reports & Agent Logs */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="glass-card rounded-2xl p-6">
          <h2 className="mb-4 text-base font-bold text-white">Flagged / Suspicious Reports</h2>
          {flagged.length === 0 ? (
            <p className="text-xs text-slate-400">No flagged reports.</p>
          ) : (
            <div className="space-y-3">
              {flagged.map((item) => (
                <div key={item._id} className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-3">
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="text-xs text-slate-400">
                    Reported by {item.reportedBy?.name} • {item.suspiciousFlags.length} flag(s)
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card rounded-2xl p-6">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-white">
            <Bot className="h-4 w-4 text-cyan-400" />
            Recent Multi-Agent Collaboration Logs
          </h2>
          <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
            {agentLogs.map((log) => (
              <div key={log._id} className="rounded-xl border border-slate-800 bg-[#070b18]/80 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-cyan-300">{log.workflowId}</span>
                  <span className="text-slate-500">{new Date(log.createdAt).toLocaleString()}</span>
                </div>
                <p className="mt-1 text-slate-300">
                  {log.triggerType.replace(/_/g, ' ')} • {log.agentsInvolved.join(' → ')}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
