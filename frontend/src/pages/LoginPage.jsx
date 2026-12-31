import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, Clock, ShieldCheck, UserCircle2 } from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../auth/AuthContext';

export default function LoginPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { setUser } = useAuth();

  const [mode, setMode] = useState('customer'); // 'customer' | 'owner'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(
    params.get('error') === 'unauthorized_owner'
      ? 'Only the configured PG Owner Gmail account is allowed to access the Admin Dashboard.'
      : params.get('error') === 'oauth_failed'
      ? 'Google sign-in failed. Please try again.'
      : ''
  );
  const [approvalState, setApprovalState] = useState(null);

  const handleCustomerLogin = async (e) => {
    e.preventDefault();
    setError('');
    setApprovalState(null);
    setLoading(true);
    try {
      const me = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      setUser(me);
      navigate('/resident');
    } catch (err) {
      if (err.status === 403 && err.data?.status) {
        setApprovalState(err.data);
      } else {
        setError(err.message || 'Invalid email or password.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-70px)] max-w-4xl items-center px-4 py-12 sm:px-6">
      <div className="grid w-full gap-6 md:grid-cols-2">
        {/* Owner Option */}
        <div
          onClick={() => setMode('owner')}
          className={`card-surface cursor-pointer p-7 transition ${
            mode === 'owner' ? 'ring-2 ring-brand-500 border-brand-500' : 'hover:border-neutral-300'
          }`}
        >
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <h2 className="mt-4 text-xl font-extrabold text-ink-900">Owner / Admin Login</h2>
          <p className="mt-2 text-sm text-ink-500 leading-relaxed">
            Restricted strictly to the single verified PG owner Gmail account configured on the server.
          </p>

          <a
            href="/oauth2/authorization/google"
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-ink-900 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-neutral-800"
          >
            Continue with Google (Owner)
          </a>

          {error && mode === 'owner' && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Customer Option */}
        <div
          onClick={() => setMode('customer')}
          className={`card-surface p-7 transition ${
            mode === 'customer' ? 'ring-2 ring-brand-500 border-brand-500' : 'hover:border-neutral-300'
          }`}
        >
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-ink-900">
            <UserCircle2 className="h-6 w-6" />
          </span>
          <h2 className="mt-4 text-xl font-extrabold text-ink-900">Customer / Resident Login</h2>
          <p className="mt-2 text-sm text-ink-500">
            Only accounts approved by the PG owner can access the Resident Dashboard.
          </p>

          <form onSubmit={handleCustomerLogin} className="mt-5 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-700">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-700">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field"
                placeholder="Enter your password"
              />
            </div>

            {approvalState && (
              <div
                className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                  approvalState.status === 'PENDING'
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-rose-200 bg-rose-50 text-rose-800'
                }`}
              >
                <Clock className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Account Status: {approvalState.status}</p>
                  <p className="mt-0.5">{approvalState.message}</p>
                </div>
              </div>
            )}

            {error && mode === 'customer' && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Signing in...' : 'Sign In as Resident'}
            </button>
          </form>

          <p className="mt-4 text-center text-xs text-ink-500">
            New here?{' '}
            <Link to="/signup" className="font-semibold text-brand-700 hover:underline">
              Create an account (requires owner approval)
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
