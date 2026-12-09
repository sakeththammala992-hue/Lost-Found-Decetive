const STATUS_STYLES = {
  'Potential Match': 'border-blue-500/40 bg-blue-500/15 text-blue-300',
  'High Confidence Match': 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200',
  'Verification Pending': 'border-amber-400/50 bg-amber-500/15 text-amber-200',
  'Match Confirmed': 'border-purple-400/50 bg-purple-500/20 text-purple-200',
  'Item Recovered': 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200',
  Rejected: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  open: 'border-slate-500/40 bg-slate-500/15 text-slate-300',
  matched: 'border-cyan-400/40 bg-cyan-500/15 text-cyan-300',
  verification_pending: 'border-amber-400/40 bg-amber-500/15 text-amber-300',
  confirmed: 'border-purple-400/40 bg-purple-500/15 text-purple-300',
  recovered: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300',
  verified: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300',
  failed: 'border-rose-400/40 bg-rose-500/15 text-rose-300',
  needs_review: 'border-amber-400/40 bg-amber-500/15 text-amber-300',
  pending: 'border-slate-500/40 bg-slate-500/15 text-slate-300',
  completed: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300',
  lost: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  found: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
};

export function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || 'border-slate-600 bg-slate-800 text-slate-300';
  const label = String(status || '').replace(/_/g, ' ');
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${style}`}>
      {label}
    </span>
  );
}
