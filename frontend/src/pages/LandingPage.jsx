import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BedDouble,
  CalendarDays,
  CheckCircle2,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '../api/client';

export default function LandingPage() {
  const [rooms, setRooms] = useState([]);
  const [pgInfo, setPgInfo] = useState(null);
  const [maxBudget, setMaxBudget] = useState('');
  const [visit, setVisit] = useState({
    name: '',
    phone: '',
    email: '',
    preferredRoomTypeId: '',
    preferredDate: new Date().toISOString().slice(0, 10),
    preferredSlot: 'Morning (10 AM - 12 PM)',
    notes: '',
  });
  const [visitStatus, setVisitStatus] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiFetch('/api/public/rooms').then(setRooms).catch(() => setRooms([]));
    apiFetch('/api/public/pg-info').then(setPgInfo).catch(() => setPgInfo(null));
  }, []);

  const filteredRooms = maxBudget
    ? rooms.filter((r) => Number(r.monthlyPrice) <= Number(maxBudget))
    : rooms;

  const submitVisit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setVisitStatus(null);
    try {
      await apiFetch('/api/public/visit-requests', {
        method: 'POST',
        body: {
          ...visit,
          preferredRoomTypeId: visit.preferredRoomTypeId ? Number(visit.preferredRoomTypeId) : null,
        },
      });
      setVisitStatus({ ok: true, msg: 'Visit request submitted! The PG owner will reach out shortly.' });
      setVisit((prev) => ({ ...prev, name: '', phone: '', email: '', notes: '' }));
    } catch (err) {
      setVisitStatus({ ok: false, msg: err.message || 'Could not submit request.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-50 via-stone-50 to-emerald-50/40 border-b border-stone-200/70">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24 items-center">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-brand-700 shadow-sm border border-brand-200">
              <Sparkles className="h-3.5 w-3.5" /> Owner-Verified Safe Paying Guest Stay
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-ink-900 sm:text-5xl lg:text-6xl leading-[1.08]">
              Modern PG living built on <span className="text-brand-600">trust & comfort.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base text-ink-500 sm:text-lg leading-relaxed">
              Browse live room availability and transparent monthly pricing before you visit. After owner approval, manage your terms, encrypted ID proof, automated rent reminders, complaints, and direct owner chat in one place.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#rooms" className="btn-primary !px-6 !py-3">
                Explore Rooms <ArrowRight className="h-4 w-4" />
              </a>
              <Link to="/login" className="btn-secondary !px-6 !py-3">
                Owner / Customer Login
              </Link>
              <a href="#visit" className="btn-secondary !px-6 !py-3">
                <CalendarDays className="h-4 w-4 text-brand-600" /> Book a Visit
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="card-surface overflow-hidden p-2 shadow-xl">
              <img
                src="/images/room-single.svg"
                alt="Atulyam PG Suite"
                className="h-64 w-full rounded-xl object-cover"
              />
              <div className="grid grid-cols-3 gap-2 p-4 text-center">
                <div className="rounded-xl bg-stone-50 p-3">
                  <p className="text-xl font-extrabold text-ink-900">
                    {rooms.reduce((s, r) => s + (r.availableBeds || 0), 0)} / {rooms.reduce((s, r) => s + (r.totalBeds || 0), 0) || 5}
                  </p>
                  <p className="text-[11px] font-medium text-ink-500">Single Rooms Open</p>
                </div>
                <div className="rounded-xl bg-stone-50 p-3">
                  <p className="text-xl font-extrabold text-brand-600">
                    {rooms.length ? `₹${Math.min(...rooms.map((r) => Number(r.monthlyPrice))).toLocaleString()}` : '—'}
                  </p>
                  <p className="text-[11px] font-medium text-ink-500">Starts / mo</p>
                </div>
                <div className="rounded-xl bg-stone-50 p-3">
                  <p className="flex justify-center text-emerald-600">
                    <ShieldCheck className="h-6 w-6" />
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-ink-500">Verified</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Rooms */}
      <section id="rooms" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-600">Live Availability · Single Occupancy Only</p>
            <h2 className="mt-1 text-3xl font-extrabold tracking-tight text-ink-900">
              Single Bed Rooms (5 Total)
            </h2>
            <p className="mt-1 text-sm text-ink-500">Private single-bed rooms designed for one person per room.</p>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-ink-500">Max budget (₹):</label>
            <input
              type="number"
              value={maxBudget}
              onChange={(e) => setMaxBudget(e.target.value)}
              placeholder="e.g. 9000"
              className="input-field !w-36 !py-2 text-xs"
            />
          </div>
        </div>

        <div className={`mt-8 grid gap-6 ${filteredRooms.length === 1 ? 'max-w-xl mx-auto' : 'md:grid-cols-2 lg:grid-cols-3'}`}>
          {filteredRooms.map((room) => (
            <div key={room.id} className="card-surface flex flex-col overflow-hidden transition hover:shadow-md">
              <div className="relative">
                <img
                  src={(room.imageUrls && room.imageUrls[0]) || '/images/room-single.svg'}
                  alt={room.name}
                  className="h-56 w-full object-cover"
                />
                <span
                  className={`absolute right-3 top-3 rounded-full px-3 py-1 text-xs font-bold shadow-sm ${
                    room.available
                      ? 'bg-emerald-600 text-white'
                      : 'bg-stone-800 text-white'
                  }`}
                >
                  {room.available ? `${room.availableBeds} of ${room.totalBeds} rooms left` : 'Currently Full'}
                </span>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-lg font-bold text-ink-900">{room.name}</h3>
                  <BedDouble className="h-5 w-5 text-brand-600 shrink-0" />
                </div>
                <p className="mt-2 text-sm text-ink-500 line-clamp-2">{room.description}</p>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="text-2xl font-extrabold text-ink-900">
                    ₹{Number(room.monthlyPrice).toLocaleString()}
                  </span>
                  <span className="text-xs font-medium text-ink-500">/ month</span>
                  <span className="ml-auto text-xs font-medium text-ink-500">
                    Deposit ₹{Number(room.securityDeposit).toLocaleString()}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {(room.amenities || []).slice(0, 5).map((a) => (
                    <span
                      key={a}
                      className="rounded-lg bg-stone-100 px-2 py-1 text-[11px] font-medium text-ink-700"
                    >
                      {a}
                    </span>
                  ))}
                </div>

                <div className="mt-5 pt-4 border-t border-stone-100 flex gap-2">
                  <a
                    href="#visit"
                    onClick={() => setVisit((v) => ({ ...v, preferredRoomTypeId: String(room.id) }))}
                    className="btn-secondary flex-1 !py-2 text-xs"
                  >
                    Book Visit
                  </a>
                  <Link to="/signup" className="btn-primary flex-1 !py-2 text-xs">
                    Apply to Join
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Procedure + House Rules */}
      <section id="procedure" className="border-y border-stone-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-600">Simple Onboarding</p>
            <h2 className="mt-1 text-3xl font-extrabold tracking-tight text-ink-900">
              Procedure of joining
            </h2>
            <ol className="mt-6 space-y-4">
              {(pgInfo?.joiningSteps || []).map((step, i) => (
                <li key={i} className="flex gap-3.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-extrabold text-brand-700">
                    {i + 1}
                  </span>
                  <p className="pt-1 text-sm text-ink-700 leading-relaxed">{step}</p>
                </li>
              ))}
            </ol>
          </div>

          <div id="rules">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Community Guidelines</p>
            <h2 className="mt-1 text-3xl font-extrabold tracking-tight text-ink-900">
              House rules
            </h2>
            <div className="mt-6 space-y-3">
              {(pgInfo?.rules || []).map((rule, i) => (
                <div key={i} className="flex items-start gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3.5">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  <p className="text-sm text-ink-700">{rule}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Book a Visit + Location Map */}
      <section id="visit" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="card-surface p-6 sm:p-8 lg:col-span-6">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-600">Schedule a Tour</p>
            <h2 className="mt-1 text-2xl font-extrabold text-ink-900">Book a visit</h2>
            <p className="mt-1 text-sm text-ink-500">
              Visit the PG in person before you apply. The owner will confirm your slot.
            </p>

            <form onSubmit={submitVisit} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-700">Full Name</label>
                  <input
                    required
                    value={visit.name}
                    onChange={(e) => setVisit({ ...visit, name: e.target.value })}
                    className="input-field"
                    placeholder="Your name"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-700">Phone</label>
                  <input
                    required
                    value={visit.phone}
                    onChange={(e) => setVisit({ ...visit, phone: e.target.value })}
                    className="input-field"
                    placeholder="+91 98765 43210"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-700">Preferred Date</label>
                  <input
                    type="date"
                    required
                    min={new Date().toISOString().slice(0, 10)}
                    value={visit.preferredDate}
                    onChange={(e) => setVisit({ ...visit, preferredDate: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-700">Room Preference</label>
                  <select
                    value={visit.preferredRoomTypeId}
                    onChange={(e) => setVisit({ ...visit, preferredRoomTypeId: e.target.value })}
                    className="input-field"
                  >
                    <option value="">Any room type</option>
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} (₹{Number(r.monthlyPrice).toLocaleString()})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-700">Notes (optional)</label>
                <textarea
                  rows={2}
                  value={visit.notes}
                  onChange={(e) => setVisit({ ...visit, notes: e.target.value })}
                  className="input-field"
                  placeholder="Move-in date, AC preference, etc."
                />
              </div>

              {visitStatus && (
                <div
                  className={`rounded-xl p-3 text-xs font-semibold ${
                    visitStatus.ok
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-rose-50 text-rose-800 border border-rose-200'
                  }`}
                >
                  {visitStatus.msg}
                </div>
              )}

              <button type="submit" disabled={submitting} className="btn-primary w-full">
                {submitting ? 'Submitting...' : 'Submit Visit Request'}
              </button>
            </form>
          </div>

          <div className="card-surface overflow-hidden flex flex-col lg:col-span-6">
            <div className="p-6 border-b border-stone-100">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-600">Location</p>
              <h3 className="mt-1 text-xl font-extrabold text-ink-900">{pgInfo?.name || 'Atulyam Paying Guest'}</h3>
              <p className="mt-2 flex items-center gap-2 text-sm text-ink-500">
                <MapPin className="h-4 w-4 text-brand-600 shrink-0" />
                {pgInfo?.address || 'Address placeholder — update in application.yml'}
              </p>
              <p className="mt-1 flex items-center gap-2 text-sm text-ink-500">
                <Phone className="h-4 w-4 text-emerald-600 shrink-0" />
                {pgInfo?.phone || '+91 98765 43210'}
              </p>
            </div>
            <iframe
              title="Atulyam PG Map"
              src={pgInfo?.mapEmbedUrl || 'https://www.openstreetmap.org/export/embed.html?bbox=77.630%2C12.968%2C77.650%2C12.982&layer=mapnik'}
              className="flex-1 min-h-[300px] w-full border-0"
              loading="lazy"
            />
          </div>
        </div>
      </section>

      <footer className="border-t border-stone-200 bg-white py-6 text-center text-xs text-ink-500">
        © {new Date().getFullYear()} Atulyam PG · Resident data protected with owner approval & encrypted ID storage.
      </footer>
    </div>
  );
}
