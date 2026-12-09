import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Radar,
  ScanEye,
  Bot,
  ShieldCheck,
  BellRing,
  Route,
  ArrowRight,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const AGENTS = [
  {
    name: 'Matching Agent',
    icon: ScanEye,
    color: 'from-cyan-500/20 to-blue-500/10 border-cyan-500/30 text-cyan-300',
    desc: 'Analyzes uploaded photos, vector embeddings, colors, brands, timestamps, and geo proximity to score matches.',
  },
  {
    name: 'Ownership Verification Agent',
    icon: ShieldCheck,
    color: 'from-purple-500/20 to-indigo-500/10 border-purple-500/30 text-purple-300',
    desc: 'Generates dynamic private questions from hidden traits without leaking secrets and evaluates claimant answers.',
  },
  {
    name: 'Notification Agent',
    icon: BellRing,
    color: 'from-blue-500/20 to-cyan-500/10 border-blue-500/30 text-blue-300',
    desc: 'Alerts both owners and finders immediately with match confidence, status updates, and optional emails.',
  },
  {
    name: 'Recovery Coordination Agent',
    icon: Route,
    color: 'from-emerald-500/20 to-cyan-500/10 border-emerald-500/30 text-emerald-300',
    desc: 'Issues 6-character security pickup codes, guides safe public/security-desk handoffs, and tracks recovery.',
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);

  useEffect(() => {
    api
      .get('/analytics/overview')
      .then((res) => setOverview(res.data?.overview))
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-[#05070e] text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/70 bg-[#05070e]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-purple-600 via-blue-600 to-cyan-500 shadow-glow">
              <Radar className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="text-base font-bold text-white">The Lost &amp; Found Detective</span>
              <span className="block text-[11px] font-medium text-cyan-400">Multi-Agent AI Recovery</span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link to="/browse" className="hidden text-sm text-slate-300 hover:text-white sm:inline-block">
              Browse Reports
            </Link>
            {user ? (
              <Link to="/dashboard" className="btn-primary">
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/auth" className="btn-secondary">
                  Sign In
                </Link>
                <Link to="/auth?mode=register" className="btn-primary">
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-16 sm:px-6 lg:px-8 lg:pt-24">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-4 py-1.5 text-xs font-semibold text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" />
            Vision AI • Vector Embeddings • 4-Agent Collaboration
          </span>

          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
            Recover Lost Belongings with{' '}
            <span className="bg-gradient-to-r from-purple-400 via-blue-400 to-cyan-300 bg-clip-text text-transparent">
              Agentic AI Intelligence
            </span>
          </h1>

          <p className="mt-6 text-base leading-relaxed text-slate-300 sm:text-lg">
            Upload a photo and description. Our computer vision engine extracts visual traits, matches lost
            and found reports in seconds, verifies rightful ownership privately, and coordinates safe recovery.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link to={user ? '/report-lost' : '/auth?mode=register'} className="btn-primary px-7 py-3.5 text-base">
              Report a Lost Item
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to={user ? '/report-found' : '/auth?mode=register'} className="btn-secondary px-7 py-3.5 text-base">
              Report a Found Item
            </Link>
          </div>
        </motion.div>

        {/* Live Platform Metrics */}
        {overview && (
          <div className="mx-auto mt-14 grid max-w-4xl grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: 'Lost Reports', value: overview.lostCount },
              { label: 'Found Reports', value: overview.foundCount },
              { label: 'AI Matches', value: overview.matchCount },
              { label: 'Items Recovered', value: overview.recoveredCount },
            ].map((stat) => (
              <div key={stat.label} className="glass-card rounded-2xl p-5 text-center">
                <p className="text-2xl font-bold text-white sm:text-3xl">{stat.value}</p>
                <p className="mt-1 text-xs font-medium uppercase tracking-wider text-slate-400">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4 Specialized AI Agents */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-10 text-center">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-purple-300">
            <Bot className="h-4 w-4" />
            Multi-Agent Orchestration
          </div>
          <h2 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
            Four Specialized AI Agents Working Together
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {AGENTS.map((agent, i) => {
            const Icon = agent.icon;
            return (
              <motion.div
                key={agent.name}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className="glass-card glass-card-hover rounded-2xl p-6"
              >
                <div className={`mb-4 inline-flex rounded-xl border bg-gradient-to-br p-3 ${agent.color}`}>
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-bold text-white">{agent.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{agent.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Security Promise */}
      <section className="mx-auto max-w-5xl px-4 pb-20 pt-6 sm:px-6 lg:px-8">
        <div className="glass-card rounded-3xl border-purple-500/25 p-8 sm:p-10">
          <h3 className="text-xl font-bold text-white">Privacy-First Ownership Protection</h3>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            {[
              'Private identifying features are never displayed on public item listings.',
              'Exact storage locations of found valuables stay hidden until AI ownership verification passes.',
              'Every handoff uses a unique 6-character security code and auditable workflow steps.',
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5 text-sm text-slate-300">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
