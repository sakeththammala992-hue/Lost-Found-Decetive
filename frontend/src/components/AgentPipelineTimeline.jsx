import { Bot, CheckCircle2, Clock, Sparkles } from 'lucide-react';

const AGENT_COLORS = {
  MatchingAgent: 'text-cyan-300 border-cyan-500/30 bg-cyan-500/10',
  OwnershipVerificationAgent: 'text-purple-300 border-purple-500/30 bg-purple-500/10',
  NotificationAgent: 'text-blue-300 border-blue-500/30 bg-blue-500/10',
  RecoveryCoordinationAgent: 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10',
};

export function AgentPipelineTimeline({ steps = [] }) {
  if (!steps.length) return null;

  return (
    <div className="glass-card rounded-2xl p-5">
      <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-cyan-300">
        <Sparkles className="h-4 w-4" />
        <span>Multi-Agent Collaboration Trace</span>
      </div>
      <div className="space-y-3">
        {steps.map((step, index) => {
          const badge = AGENT_COLORS[step.agentName] || 'text-slate-300 border-slate-600 bg-slate-800';
          return (
            <div
              key={`${step.agentName}-${index}`}
              className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-[#070b18]/80 p-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <Bot className="mt-0.5 h-5 w-5 shrink-0 text-cyan-400" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${badge}`}>
                      {step.agentName}
                    </span>
                    <span className="text-xs text-slate-400">{step.action.replace(/_/g, ' ')}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-200">{step.summary}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {step.durationMs || 0}ms
                </span>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
