import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Upload, Sparkles, Lock, MapPin, Calendar, Loader2, CheckCircle2, ArrowRight } from 'lucide-react';
import { api, getErrorMessage } from '../api/client.js';
import { AgentPipelineTimeline } from './AgentPipelineTimeline.jsx';

const CATEGORIES = [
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

export function ItemForm({ type }) {
  const isLost = type === 'lost';
  const [form, setForm] = useState({
    title: '',
    category: 'Electronics',
    description: '',
    identifyingFeatures: '',
    privateDetails: '',
    secureStorageNote: '',
    dateTime: new Date().toISOString().slice(0, 16),
    address: '',
    city: '',
    area: '',
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setError('Image size must be under 8 MB.');
      return;
    }
    setError('');
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.title.trim() || !form.description.trim() || !form.address.trim() || !form.dateTime) {
      setError('Please complete all required fields.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('type', type);
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (imageFile) {
        fd.append('image', imageFile);
      }

      const { data } = await api.post('/items', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    const ai = result.item?.aiAnalysis || {};
    return (
      <div className="space-y-6">
        <div className="glass-card rounded-2xl border-emerald-500/30 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-7 w-7 text-emerald-400" />
              <div>
                <h2 className="text-xl font-bold text-white">
                  {isLost ? 'Lost Item Report Submitted' : 'Found Item Report Submitted'}
                </h2>
                <p className="text-sm text-slate-400">
                  Our AI Vision &amp; Multi-Agent pipeline analyzed your report and scanned{' '}
                  {result.orchestration?.candidatesScanned || 0} candidate records.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/matches" className="btn-primary">
                View AI Matches ({result.orchestration?.matchesFound || 0})
                <ArrowRight className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setImageFile(null);
                  setPreviewUrl('');
                }}
                className="btn-secondary"
              >
                Submit Another
              </button>
            </div>
          </div>

          {/* AI Vision Output */}
          <div className="mt-6 rounded-xl border border-slate-800 bg-[#070b18]/90 p-4">
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-purple-300">
              <Sparkles className="h-4 w-4" />
              <span>AI Vision Analysis</span>
            </div>
            {ai.analyzed ? (
              <div className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <span className="text-slate-400">Detected Category:</span>{' '}
                  <span className="text-white">{ai.detectedCategory}</span>
                </div>
                <div>
                  <span className="text-slate-400">Brand:</span>{' '}
                  <span className="text-white">{ai.brand || 'Not visible'}</span>
                </div>
                <div>
                  <span className="text-slate-400">Colors:</span>{' '}
                  <span className="text-white">{ai.colors?.join(', ') || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-slate-400">Condition:</span>{' '}
                  <span className="text-white">{ai.condition || 'N/A'}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-slate-400">Visual Summary:</span>{' '}
                  <span className="text-slate-200">{ai.visualSummary}</span>
                </div>
                {ai.tags?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 sm:col-span-2">
                    {ai.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-xs text-cyan-200"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-amber-300">
                {ai.errorMessage || ai.confidenceNote || 'No image analyzed.'}
              </p>
            )}
          </div>
        </div>

        <AgentPipelineTimeline steps={result.orchestration?.agentSteps || []} />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="glass-card rounded-2xl p-6 lg:p-8">
      {error && (
        <div className="mb-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
            Item Name *
          </label>
          <input
            type="text"
            required
            placeholder={isLost ? 'e.g., Black Leather Fossil Wallet' : 'e.g., Found Silver MacBook Pro 14"'}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="input-dark"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
            Category *
          </label>
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="input-dark"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
            Public Description *
          </label>
          <textarea
            rows={3}
            required
            placeholder="Describe color, size, brand, and context without leaking secret verification details..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="input-dark"
          />
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <Calendar className="h-3.5 w-3.5 text-cyan-400" />
            {isLost ? 'Lost Date & Approx. Time *' : 'Found Date & Time *'}
          </label>
          <input
            type="datetime-local"
            required
            value={form.dateTime}
            onChange={(e) => setForm({ ...form, dateTime: e.target.value })}
            className="input-dark"
          />
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <MapPin className="h-3.5 w-3.5 text-cyan-400" />
            {isLost ? 'Location Lost *' : 'Location Found *'}
          </label>
          <input
            type="text"
            required
            placeholder="e.g., Central Metro Station Platform 2"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="input-dark"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
            Neighborhood / Area
          </label>
          <input
            type="text"
            placeholder="e.g., Downtown / North Campus"
            value={form.area}
            onChange={(e) => setForm({ ...form, area: e.target.value })}
            className="input-dark"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
            City
          </label>
          <input
            type="text"
            placeholder="e.g., San Francisco"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            className="input-dark"
          />
        </div>

        <div className="md:col-span-2">
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
            Visible Identifying Characteristics
          </label>
          <input
            type="text"
            placeholder="e.g., Blue protective sleeve, sticker on bottom left corner, worn zipper"
            value={form.identifyingFeatures}
            onChange={(e) => setForm({ ...form, identifyingFeatures: e.target.value })}
            className="input-dark"
          />
        </div>

        <div className="md:col-span-2 rounded-xl border border-purple-500/30 bg-purple-500/10 p-4">
          <label className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-purple-200">
            <Lock className="h-3.5 w-3.5 text-purple-300" />
            Private Ownership Verification Details (Hidden from Public)
          </label>
          <p className="mb-2 text-xs text-slate-400">
            {isLost
              ? 'Add secret proof details (contents inside, engraving, lockscreen, serial last 4 digits). Never shown publicly.'
              : 'Describe hidden contents, serial numbers, or inner markings. Our OwnershipVerificationAgent will quiz claimants without exposing these details.'}
          </p>
          <textarea
            rows={2}
            placeholder="e.g., Contains library card ending 4421, small tear inside coin pocket, photo of golden retriever..."
            value={form.privateDetails}
            onChange={(e) => setForm({ ...form, privateDetails: e.target.value })}
            className="input-dark"
          />
        </div>

        {!isLost && (
          <div className="md:col-span-2">
            <label className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-200">
              <Lock className="h-3.5 w-3.5 text-amber-300" />
              Secure Storage Location (Withheld Until Ownership Verified)
            </label>
            <input
              type="text"
              placeholder="e.g., Held at Campus Security Desk Locker #12"
              value={form.secureStorageNote}
              onChange={(e) => setForm({ ...form, secureStorageNote: e.target.value })}
              className="input-dark"
            />
          </div>
        )}

        <div className="md:col-span-2">
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
            Upload Item Photograph (AI Vision Enabled)
          </label>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-700 bg-[#070b18]/60 p-6 text-center transition hover:border-cyan-400/60">
            {previewUrl ? (
              <img src={previewUrl} alt="Item preview" className="max-h-56 rounded-xl object-contain" />
            ) : (
              <>
                <Upload className="mb-2 h-8 w-8 text-cyan-400" />
                <p className="text-sm font-medium text-slate-200">Click to upload JPG, PNG, or WEBP</p>
                <p className="mt-1 text-xs text-slate-500">Max 8 MB • Analyzed automatically by Vision AI</p>
              </>
            )}
            <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
          </label>
        </div>
      </div>

      <div className="mt-6 flex justify-end">
        <button type="submit" disabled={submitting} className="btn-primary px-6 py-3">
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Running Vision AI &amp; Multi-Agent Scan...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              {isLost ? 'Submit Lost Report & Run AI Match' : 'Submit Found Report & Run AI Match'}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
