import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BedDouble,
  BookOpenCheck,
  CheckCircle2,
  ClipboardList,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { apiFetch } from '../api/client';

export default function HomePage() {
  const [rooms, setRooms] = useState([]);

  useEffect(() => {
    apiFetch('/api/public/rooms')
      .then((data) => setRooms(data || []))
      .catch(() => setRooms([]));
  }, []);

  const openCount = rooms.length ? rooms.reduce((sum, r) => sum + (r.availableBeds || 0), 0) : 5;
  const totalCount = rooms.length ? rooms.reduce((sum, r) => sum + (r.totalBeds || 0), 0) : 5;
  const priceText = rooms.length
    ? `₹${Math.min(...rooms.map((r) => Number(r.monthlyPrice))).toLocaleString()}`
    : '₹12,000';

  const quickPages = [
    {
      to: '/rooms',
      title: 'Single Bed Rooms',
      icon: BedDouble,
    },
    {
      to: '/joining-steps',
      title: 'Joining Procedure',
      icon: ClipboardList,
    },
    {
      to: '/rules',
      title: 'House Rules & Terms',
      icon: BookOpenCheck,
    },
    {
      to: '/contact',
      title: 'Contact Owner',
      icon: Phone,
    },
    {
      to: '/location',
      title: 'Location & Map',
      icon: MapPin,
    },
  ];

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7">
            <h1 className="text-4xl font-extrabold tracking-tight text-ink-900 sm:text-5xl leading-[1.08]">
              PG for <span className="text-brand-500">Working Men</span>
            </h1>
            <p className="mt-4 max-w-2xl text-sm text-ink-500 sm:text-base leading-relaxed">
              Single Room For working Men Behind Indian Express in Westhill
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/rooms" className="btn-primary !px-6 !py-3">
                Explore Rooms <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/login" className="btn-secondary !px-6 !py-3">
                Owner / Customer Login
              </Link>
              <Link to="/contact" className="btn-secondary !px-6 !py-3">
                <Phone className="h-4 w-4 text-brand-500" /> Contact
              </Link>
              <Link to="/location" className="btn-secondary !px-6 !py-3">
                <MapPin className="h-4 w-4 text-brand-500" /> Location
              </Link>
            </div>
          </div>

          {/* Featured Preview Card */}
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-3xl border border-neutral-200 bg-white p-2.5 shadow-card">
              <img
                src="/images/room-single.svg"
                alt="Atulyam PG Single Bed Room"
                className="h-60 w-full rounded-2xl object-cover"
              />
              <div className="grid grid-cols-3 gap-2 p-3 text-center">
                <div className="rounded-2xl bg-neutral-50 border border-neutral-100 p-3">
                  <p className="text-lg font-extrabold text-ink-900">
                    {openCount} / {totalCount}
                  </p>
                  <p className="text-[11px] font-medium text-ink-500">Rooms Open</p>
                </div>
                <div className="rounded-2xl bg-brand-50 border border-brand-100 p-3">
                  <p className="text-lg font-extrabold text-brand-600">{priceText}</p>
                  <p className="text-[11px] font-medium text-ink-500">Per Month</p>
                </div>
                <div className="rounded-2xl bg-neutral-50 border border-neutral-100 p-3">
                  <p className="flex justify-center text-ink-900">
                    <ShieldCheck className="h-5 w-5 text-brand-500" />
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-ink-500">Verified</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Clickable Page Cards */}
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {quickPages.map(({ to, title, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="group flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-5 transition hover:border-brand-500 hover:shadow-card"
            >
              <div>
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-500 transition group-hover:bg-brand-500 group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </span>
                <h2 className="mt-4 text-base font-bold text-ink-900">{title}</h2>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand-600">
                Open page{' '}
                <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>

        <div className="mt-9 flex items-center justify-center gap-2 text-xs text-ink-500">
          <CheckCircle2 className="h-4 w-4 text-brand-500" />
          <span>Owner-approved access control · AES-256 encrypted ID storage · QR rent confirmation</span>
        </div>
      </div>
    </div>
  );
}
