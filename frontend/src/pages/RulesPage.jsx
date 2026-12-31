import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, FileText } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function RulesPage() {
  const [pgInfo, setPgInfo] = useState(null);
  const [terms, setTerms] = useState(null);

  useEffect(() => {
    apiFetch('/api/public/pg-info').then(setPgInfo).catch(() => setPgInfo(null));
    apiFetch('/api/public/terms/current').then(setTerms).catch(() => setTerms(null));
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 hover:text-brand-700">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
      </Link>

      <div className="mt-4">
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Community Guidelines</p>
        <h1 className="mt-1 text-3xl font-extrabold text-ink-900">House Rules &amp; Terms</h1>
        <p className="mt-1 text-sm text-ink-500">
          Clear expectations for a peaceful, respectful living experience.
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-3">
          <h2 className="text-lg font-extrabold text-ink-900">House Rules</h2>
          {(pgInfo?.rules || []).map((rule, i) => (
            <div key={i} className="card-surface flex items-start gap-3 p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <p className="text-sm text-ink-700 leading-relaxed">{rule}</p>
            </div>
          ))}
        </div>

        <div className="lg:col-span-7">
          <div className="card-surface p-6">
            <div className="flex items-center gap-2.5 border-b border-neutral-100 pb-3">
              <FileText className="h-5 w-5 text-brand-600" />
              <div>
                <h2 className="text-base font-extrabold text-ink-900">
                  {terms?.title || 'Resident Terms & Conditions'}
                </h2>
                <p className="text-xs text-ink-500">Version {terms?.version || 'v1.0'}</p>
              </div>
            </div>
            <div className="mt-4 max-h-[420px] overflow-y-auto whitespace-pre-line text-sm text-ink-700 leading-relaxed pr-2">
              {terms?.bodyMarkdown || 'Terms will be updated by the PG owner.'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
