import { ItemForm } from '../components/ItemForm.jsx';

export function ReportFoundPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">Report a Found Item</h1>
        <p className="mt-1 text-sm text-slate-400">
          Upload a clear photo and keep private identifying details hidden so our OwnershipVerificationAgent can verify the rightful owner.
        </p>
      </div>
      <ItemForm type="found" />
    </div>
  );
}
