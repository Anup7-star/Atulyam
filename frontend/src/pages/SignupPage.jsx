import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function SignupPage() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await apiFetch('/api/auth/signup', { method: 'POST', body: form });
      setCreated(user);
    } catch (err) {
      setError(err.message || 'Signup failed.');
    } finally {
      setLoading(false);
    }
  };

  if (created) {
    return (
      <div className="mx-auto max-w-md px-4 py-20">
        <div className="card-surface p-8 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <Clock className="h-7 w-7" />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold text-ink-900">Request Submitted!</h1>
          <p className="mt-2 text-sm text-ink-500">
            Hi <span className="font-semibold text-ink-900">{created.name}</span>, your account (
            <span className="font-semibold">{created.email}</span>) is currently{' '}
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
              {created.status}
            </span>
            .
          </p>
          <p className="mt-3 text-xs text-ink-500 leading-relaxed">
            For security, resident login unlocks only after the PG owner approves your account. Once approved, you can sign in to accept terms, upload ID proof, track rent, and chat with the owner.
          </p>
          <div className="mt-6 flex gap-2">
            <Link to="/" className="btn-secondary flex-1">Back Home</Link>
            <Link to="/login" className="btn-primary flex-1">Go to Login</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="card-surface p-7 sm:p-8">
        <h1 className="text-2xl font-extrabold text-ink-900">Customer Signup</h1>
        <p className="mt-1.5 text-sm text-ink-500">
          Your account starts as <span className="font-semibold text-amber-700">PENDING</span> until approved by the PG owner.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-700">Full Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="input-field"
              placeholder="Aarav Sharma"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-700">Email Address</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="input-field"
              placeholder="aarav@example.com"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-700">Phone Number</label>
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="input-field"
              placeholder="+91 98765 43210"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-700">Password (min 8 characters)</label>
            <input
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="input-field"
              placeholder="Create a strong password"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
              {error}
            </div>
          )}

          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Submitting...' : 'Create Account'}
          </button>
        </form>

        <div className="mt-5 flex items-center gap-2 rounded-xl bg-neutral-50 p-3 text-[11px] text-ink-500">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>Access control is enforced server-side: unapproved users cannot access any resident API.</span>
        </div>

        <p className="mt-4 text-center text-xs text-ink-500">
          Already approved?{' '}
          <Link to="/login" className="font-semibold text-brand-700 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
