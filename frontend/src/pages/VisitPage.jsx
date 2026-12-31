import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, MapPin, Phone } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function VisitPage() {
  const [rooms, setRooms] = useState([]);
  const [pgInfo, setPgInfo] = useState(null);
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
    apiFetch('/api/public/rooms')
      .then((data) => {
        setRooms(data || []);
        if (data && data.length > 0) {
          setVisit((v) => ({ ...v, preferredRoomTypeId: String(data[0].id) }));
        }
      })
      .catch(() => setRooms([]));
    apiFetch('/api/public/pg-info').then(setPgInfo).catch(() => setPgInfo(null));
  }, []);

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
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 hover:text-ink-900">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
      </Link>

      <div className="mt-4">
        <p className="text-xs font-bold uppercase tracking-wider text-brand-500">Schedule a Tour</p>
        <h1 className="mt-1 text-3xl font-extrabold text-ink-900">Book a Visit &amp; Location</h1>
        <p className="mt-1 text-sm text-ink-500">
          Inspect the room in person before applying to join.
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        <div className="card-surface p-6 sm:p-8 lg:col-span-6">
          <form onSubmit={submitVisit} className="space-y-4">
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
                <label className="mb-1 block text-xs font-semibold text-ink-700">Room</label>
                <select
                  value={visit.preferredRoomTypeId}
                  onChange={(e) => setVisit({ ...visit, preferredRoomTypeId: e.target.value })}
                  className="input-field"
                >
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} (₹{Number(r.monthlyPrice).toLocaleString()})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-700">Preferred Time Slot</label>
              <select
                value={visit.preferredSlot}
                onChange={(e) => setVisit({ ...visit, preferredSlot: e.target.value })}
                className="input-field"
              >
                <option>Morning (10 AM - 12 PM)</option>
                <option>Afternoon (12 PM - 4 PM)</option>
                <option>Evening (4 PM - 7 PM)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-700">Notes (optional)</label>
              <textarea
                rows={2}
                value={visit.notes}
                onChange={(e) => setVisit({ ...visit, notes: e.target.value })}
                className="input-field"
                placeholder="Expected move-in date or questions..."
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
          <div className="p-6 border-b border-neutral-100">
            <h2 className="text-xl font-extrabold text-ink-900">{pgInfo?.name || 'Atulyam Paying Guest'}</h2>
            <p className="mt-2 flex items-center gap-2 text-sm text-ink-500">
              <MapPin className="h-4 w-4 text-brand-500 shrink-0" />
              {pgInfo?.address || 'Address placeholder — update in application.yml'}
            </p>
            <p className="mt-1 flex items-center gap-2 text-sm text-ink-500">
              <Phone className="h-4 w-4 text-ink-700 shrink-0" />
              {pgInfo?.phone || '+91 98765 43210'}
            </p>
          </div>
          <iframe
            title="Atulyam PG Map"
            src={pgInfo?.mapEmbedUrl || 'https://www.openstreetmap.org/export/embed.html?bbox=77.630%2C12.968%2C77.650%2C12.982&layer=mapnik'}
            className="flex-1 min-h-[320px] w-full border-0"
            loading="lazy"
          />
        </div>
      </div>
    </div>
  );
}
