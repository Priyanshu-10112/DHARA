import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader';
import GrievanceStatus, { dateTime } from '../components/grievance/GrievanceLabels';
import { grievanceError, trackGrievance } from '../services/grievanceService';

export default function GrievanceTracking() {
  const [params]=useSearchParams();
  const [reference, setReference]=useState(params.get('reference') || '');
  const [result, setResult]=useState(null);
  const [error, setError]=useState('');
  const [busy, setBusy]=useState(false);

  async function track(event) {
    event.preventDefault();
    if (busy || !reference.trim()) return;
    setBusy(true); setError(''); setResult(null);
    try { setResult(await trackGrievance(reference.trim())); }
    catch (failure) { setError(grievanceError(failure)); }
    finally { setBusy(false); }
  }

  return <div className="min-h-[75vh] bg-slate-50">
    <PageHeader title="Track a grievance" subtitle="Public status lookup for demonstration references" />
    <div className="mx-auto max-w-3xl p-5 space-y-4">
      <form className="card-gov p-5 flex flex-wrap items-end gap-3" onSubmit={track}>
        <label className="flex-1 text-sm">Grievance reference<input className="input-gov block w-full" value={reference}
          placeholder="DHARA-GRV-2026-000001" maxLength={48} required onChange={(event) => setReference(event.target.value)} /></label>
        <button className="btn-gov-primary" disabled={busy}>Track status</button>
      </form>
      {busy && <p role="status">Looking up the reference…</p>}
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {result && <section className="card-gov p-5 space-y-2" aria-label="Grievance status result">
        <h2 className="font-semibold text-navy">{result.reference}</h2>
        <GrievanceStatus status={result.status} />
        <p className="text-sm">Submitted {dateTime(result.submitted_at)}</p>
        <p className="text-sm">Latest update {dateTime(result.updated_at)}</p>
        <p className="text-sm text-slate-600">The selected demonstration citizen can view case details and responses in My grievances.</p>
      </section>}
    </div>
  </div>;
}
