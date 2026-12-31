import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ExternalLink, MapPin, Phone } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function LocationPage() {
  const [pgInfo, setPgInfo] = useState(null);

  useEffect(() => {
    apiFetch('/api/public/pg-info').then(setPgInfo).catch(() => setPgInfo(null));
  }, []);

  const address = pgInfo?.address || 'Behind Indian Express, West Hill, Kozhikode, Kerala 673005';
  const mapEmbedUrl =
    pgInfo?.mapEmbedUrl ||
    'https://www.openstreetmap.org/export/embed.html?bbox=75.753%2C11.285%2C75.769%2C11.298&layer=mapnik&marker=11.2916%2C75.7609';
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 hover:text-ink-900">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
      </Link>

      <div className="mt-4">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink-900">Location</h1>
        <p className="mt-1 text-sm text-ink-500">Find Atulyam PG on the map below.</p>
      </div>

      <div className="mt-8 card-surface overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-200 p-6">
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-500">
              <MapPin className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-ink-900">{pgInfo?.name || 'Atulyam Paying Guest'}</h2>
              <p className="mt-1 text-sm text-ink-700 leading-relaxed">{address}</p>
            </div>
          </div>

          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noreferrer"
            className="btn-primary !py-2.5 !px-4 text-xs shrink-0"
          >
            Open in Google Maps <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <iframe
          title="Atulyam PG Map"
          src={mapEmbedUrl}
          className="h-[420px] w-full border-0"
          loading="lazy"
        />
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/contact" className="btn-secondary">
          <Phone className="h-4 w-4 text-brand-500" /> Contact Owner
        </Link>
        <Link to="/rooms" className="btn-secondary">
          Explore Rooms
        </Link>
      </div>
    </div>
  );
}
