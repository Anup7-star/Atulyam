import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Heart,
  Phone,
  User,
  X,
} from 'lucide-react';
import { apiFetch } from '../api/client';

export default function RoomsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState({});
  const [selectedRoom, setSelectedRoom] = useState(null);

  useEffect(() => {
    apiFetch('/api/public/rooms')
      .then((data) => {
        const list = data || [];
        setRooms(list);
        const paramId = searchParams.get('room');
        if (paramId) {
          const match = list.find((r) => String(r.id) === paramId);
          if (match) setSelectedRoom(match);
        }
      })
      .catch(() => setRooms([]))
      .finally(() => setLoading(false));
  }, [searchParams]);

  const closeModal = () => {
    setSelectedRoom(null);
    if (searchParams.has('room')) {
      searchParams.delete('room');
      setSearchParams(searchParams, { replace: true });
    }
  };

  const toggleSave = (e, id) => {
    e.stopPropagation();
    setSaved((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 hover:text-ink-900">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
      </Link>

      <h1 className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight text-ink-900">
        Single Bed Rooms
      </h1>

      {loading ? (
        <div className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="animate-pulse space-y-3">
              <div className="aspect-[4/3] w-full rounded-2xl bg-neutral-200" />
              <div className="h-4 w-1/3 rounded bg-neutral-200" />
              <div className="h-3 w-2/3 rounded bg-neutral-100" />
            </div>
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <p className="mt-10 text-center text-sm text-ink-500">No rooms listed right now.</p>
      ) : (
        <div className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => (
            <article
              key={room.id}
              onClick={() => setSelectedRoom(room)}
              className="group cursor-pointer"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-neutral-100">
                <img
                  src={(room.imageUrls && room.imageUrls[0]) || '/images/room-single.svg'}
                  alt={room.name}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <span
                  className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold shadow-md ${
                    room.available
                      ? 'bg-emerald-600 text-white'
                      : 'bg-red-600 text-white'
                  }`}
                >
                  {room.available ? 'Available' : 'Not Available'}
                </span>
                <button
                  onClick={(e) => toggleSave(e, room.id)}
                  className="btn-motion absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/25 text-white backdrop-blur-sm hover:scale-110 hover:bg-black/40 active:scale-75"
                  title="Save room"
                >
                  <Heart
                    className={`h-4 w-4 transition-transform ${saved[room.id] ? 'fill-brand-500 text-brand-500 motion-pop' : 'text-white'}`}
                  />
                </button>
              </div>

              <div className="mt-3 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[15px] font-semibold text-ink-900">{room.name}</h2>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-500">
                    <User className="h-3.5 w-3.5" /> 1 person
                  </span>
                </div>
                <p className="truncate text-sm text-ink-500">
                  {(room.amenities || []).slice(0, 3).join(' · ') || 'Private single-bed room'}
                </p>
                <p className="pt-1 text-[15px] text-ink-900">
                  <span className="font-bold underline underline-offset-2">
                    ₹{Number(room.monthlyPrice).toLocaleString()}
                  </span>{' '}
                  <span className="text-ink-500 font-normal">month</span>
                </p>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Airbnb-style Listing Detail Modal */}
      {selectedRoom && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={closeModal}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative">
              <img
                src={(selectedRoom.imageUrls && selectedRoom.imageUrls[0]) || '/images/room-single.svg'}
                alt={selectedRoom.name}
                className="h-64 sm:h-72 w-full object-cover"
              />
              <button
                onClick={closeModal}
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white text-ink-900 shadow-md transition hover:scale-105"
              >
                <X className="h-4 w-4" />
              </button>
              <span
                className={`absolute left-4 top-4 rounded-full px-3.5 py-1 text-xs font-bold shadow-md ${
                  selectedRoom.available
                    ? 'bg-emerald-600 text-white'
                    : 'bg-red-600 text-white'
                }`}
              >
                {selectedRoom.available ? 'Available' : 'Not Available'}
              </span>
            </div>

            <div className="p-6 sm:p-8 grid gap-6 md:grid-cols-12">
              <div className="md:col-span-7 space-y-5">
                <div>
                  <h2 className="text-2xl font-bold text-ink-900">{selectedRoom.name}</h2>
                  <p className="mt-1 text-sm text-ink-500">Private single room · 1 person occupancy</p>
                </div>
                <p className="border-t border-neutral-200 pt-4 text-sm text-ink-700 leading-relaxed">
                  {selectedRoom.description}
                </p>
                <div className="border-t border-neutral-200 pt-4">
                  <h3 className="text-sm font-bold text-ink-900 mb-3">What this room offers</h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(selectedRoom.amenities || []).map((a) => (
                      <div key={a} className="flex items-center gap-2 text-xs font-medium text-ink-700">
                        <CheckCircle2 className="h-4 w-4 text-ink-700 shrink-0" />
                        <span>{a}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Airbnb Sticky Reserve Card */}
              <div className="md:col-span-5">
                <div className="rounded-2xl border border-neutral-200 p-5 shadow-card space-y-4">
                  <div>
                    <p className="text-2xl font-bold text-ink-900">
                      ₹{Number(selectedRoom.monthlyPrice).toLocaleString()}{' '}
                      <span className="text-sm font-normal text-ink-500">month</span>
                    </p>
                    <p className="mt-1 text-xs text-ink-500">
                      Security deposit: ₹{Number(selectedRoom.securityDeposit).toLocaleString()}
                    </p>
                  </div>
                  <Link to="/signup" className="btn-primary w-full py-3">
                    Apply to Join
                  </Link>
                  <Link to="/contact" className="btn-secondary w-full py-3">
                    <Phone className="h-4 w-4" /> Contact Owner
                  </Link>
                  <p className="text-center text-[11px] text-ink-500">
                    No payment until owner approves your account.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
