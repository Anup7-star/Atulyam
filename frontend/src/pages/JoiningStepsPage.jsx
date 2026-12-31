import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, MapPin, Phone } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function JoiningStepsPage() {
  const [pgInfo, setPgInfo] = useState(null);

  useEffect(() => {
    apiFetch('/api/public/pg-info').then(setPgInfo).catch(() => setPgInfo(null));
  }, []);

  const steps = pgInfo?.joiningSteps || [
    'Browse the available Single Bed Rooms and monthly pricing on the Rooms page.',
    'Submit a visit request to inspect the room in person.',
    'Create a customer account on the Signup page (status starts as PENDING).',
    'Once the PG owner approves your account, log in to the Resident Dashboard.',
    'Accept the Terms & Conditions, upload your ID proof, and scan the QR code to pay rent.',
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 hover:text-brand-700">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
      </Link>

      <div className="mt-4">
        <p className="text-xs font-bold uppercase tracking-wider text-brand-600">Simple Onboarding</p>
        <h1 className="mt-1 text-3xl font-extrabold text-ink-900">Procedure of Joining</h1>
        <p className="mt-1 text-sm text-ink-500">
          Follow these steps to reserve one of our 5 private single-bed rooms.
        </p>
      </div>

      <div className="mt-8 space-y-4">
        {steps.map((step, i) => (
          <div key={i} className="card-surface flex items-start gap-4 p-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-brand-100 text-base font-extrabold text-brand-700">
              {i + 1}
            </span>
            <div className="pt-1.5">
              <p className="text-sm font-semibold text-ink-900 leading-relaxed">{step}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/contact" className="btn-secondary">
          <Phone className="h-4 w-4 text-brand-500" /> Contact Owner
        </Link>
        <Link to="/location" className="btn-secondary">
          <MapPin className="h-4 w-4 text-brand-500" /> View Location
        </Link>
        <Link to="/signup" className="btn-primary">
          Start Signup <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
