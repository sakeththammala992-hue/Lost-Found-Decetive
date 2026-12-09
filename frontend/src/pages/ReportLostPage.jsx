import { ItemForm } from '../components/ItemForm.jsx';

export function ReportLostPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">Report a Lost Item</h1>
        <p className="mt-1 text-sm text-slate-400">
          Provide an image, description, time, and location. Our AI Vision &amp; MatchingAgent will scan all found items automatically.
        </p>
      </div>
      <ItemForm type="lost" />
    </div>
  );
}
