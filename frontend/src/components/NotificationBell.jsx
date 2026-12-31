import { useEffect, useState } from 'react';
import { Bell, Check } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState([]);

  const load = async () => {
    try {
      const data = await apiFetch('/api/notifications');
      setUnread(data.unreadCount || 0);
      setItems(data.items || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    load();
    const id = setInterval(load, 25000);
    return () => clearInterval(id);
  }, []);

  const markRead = async (notifId) => {
    await apiFetch(`/api/notifications/${notifId}/read`, { method: 'PATCH' });
    load();
  };

  return (
    <div className="relative">
      <button
        onClick={() => {
          setOpen((v) => !v);
          if (!open) load();
        }}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200 bg-white text-ink-700 hover:bg-neutral-50"
        title="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xl z-50">
          <div className="flex items-center justify-between border-b border-neutral-100 px-4 py-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-ink-500">Notifications</span>
            <span className="text-xs text-brand-600 font-semibold">{unread} unread</span>
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-neutral-100">
            {items.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-ink-500">No notifications yet.</p>
            ) : (
              items.slice(0, 12).map((n) => (
                <div
                  key={n.id}
                  className={`px-4 py-3 text-xs ${n.read ? 'bg-white' : 'bg-brand-50/50'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-ink-900">{n.title}</p>
                    {!n.read && (
                      <button
                        onClick={() => markRead(n.id)}
                        className="text-emerald-600 hover:text-emerald-700"
                        title="Mark as read"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-ink-500">{n.body}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
