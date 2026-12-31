import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, Copy, Mail, MapPin, Phone, User } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function ContactPage() {
  const [pgInfo, setPgInfo] = useState(null);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    apiFetch('/api/public/pg-info').then(setPgInfo).catch(() => setPgInfo(null));
  }, []);

  const ownerName = pgInfo?.ownerName || 'Atulyam PG Owner';
  const phone = pgInfo?.phone || '+91 98765 43210';
  const email = pgInfo?.ownerEmail || 'anups241207@gmail.com';

  const copyText = async (label, value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      setTimeout(() => setCopied(''), 2000);
    } catch {
      // ignore
    }
  };

  const rows = [
    {
      label: 'Owner Name',
      value: ownerName,
      icon: User,
      href: null,
    },
    {
      label: 'Phone Number',
      value: phone,
      icon: Phone,
      href: `tel:${phone.replace(/\s+/g, '')}`,
    },
    {
      label: 'Email',
      value: email,
      icon: Mail,
      href: `mailto:${email}`,
    },
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 hover:text-ink-900">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
      </Link>

      <div className="mt-4">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink-900">Contact</h1>
        <p className="mt-1 text-sm text-ink-500">
          Reach out directly to the PG owner for room availability or enquiries.
        </p>
      </div>

      <div className="mt-8 card-surface divide-y divide-neutral-200 overflow-hidden">
        {rows.map(({ label, value, icon: Icon, href }) => (
          <div key={label} className="flex items-center justify-between gap-4 p-6">
            <div className="flex items-center gap-4 min-w-0">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-500">
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">{label}</p>
                {href ? (
                  <a
                    href={href}
                    className="mt-0.5 block truncate text-lg font-bold text-ink-900 hover:text-brand-600 transition"
                  >
                    {value}
                  </a>
                ) : (
                  <p className="mt-0.5 truncate text-lg font-bold text-ink-900">{value}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => copyText(label, value)}
              className="btn-secondary !py-2 !px-3 text-xs shrink-0"
              title={`Copy ${label}`}
            >
              {copied === label ? (
                <>
                  <Check className="h-3.5 w-3.5 text-brand-500" /> Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy
                </>
              )}
            </button>
          </div>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/location" className="btn-secondary">
          <MapPin className="h-4 w-4 text-brand-500" /> View Location &amp; Map
        </Link>
        <Link to="/rooms" className="btn-primary">
          Explore Rooms
        </Link>
      </div>
    </div>
  );
}
