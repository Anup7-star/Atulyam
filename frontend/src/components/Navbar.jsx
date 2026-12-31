import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, ShieldCheck, UserCircle2 } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import NotificationBell from './NotificationBell';

const NAV_ITEMS = [
  { to: '/rooms', label: 'Rooms' },
  { to: '/joining-steps', label: 'Joining Steps' },
  { to: '/rules', label: 'House Rules' },
  { to: '/contact', label: 'Contact' },
  { to: '/location', label: 'Location' },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isOwnerConsole = user?.role === 'OWNER' && pathname === '/owner';

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className={`sticky top-0 z-40 bg-white ${user ? '' : 'border-b border-neutral-200'}`}>
      <div className={`mx-auto flex ${isOwnerConsole ? 'h-14 w-full px-4 sm:px-6' : 'h-20 max-w-7xl px-4 sm:px-6 lg:px-8'} items-center justify-between gap-4`}>
        {/* Left: Atulyam Logo */}
        <Link to="/" className="flex items-center gap-2 shrink-0 group">
          <img
            src="/images/atulyam-logo.png"
            alt="Atulyam PG"
            className={`${isOwnerConsole ? 'h-9 w-9' : 'h-11 w-11'} rounded-xl object-cover shadow-sm transition group-hover:scale-105`}
          />
          <span className={`${isOwnerConsole ? 'text-lg' : 'text-xl'} font-extrabold tracking-tight text-ink-900`}>
            Atulyam
          </span>
        </Link>

        {/* Center: Iconic Floating Pill Navigation Bar (hidden once logged in) */}
        {!user && (
          <nav className="hidden items-center divide-x divide-neutral-200 rounded-full border border-neutral-200 bg-white px-2 py-1.5 shadow-pill transition hover:shadow-card md:flex">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `px-4 py-1.5 text-sm font-semibold transition rounded-full ${
                    isActive
                      ? 'text-brand-500'
                      : 'text-ink-900 hover:text-brand-600'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        )}

        {/* Right: Airbnb-style Profile / Auth Pill (moved into Owner Console header on /owner) */}
        {!isOwnerConsole && (
          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <>
                <NotificationBell />
                <Link
                  to={user.role === 'OWNER' ? '/owner' : '/resident'}
                  className="inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-ink-900 shadow-sm transition hover:shadow-md"
                >
                  {user.role === 'OWNER' ? (
                    <ShieldCheck className="h-4 w-4 text-brand-500" />
                  ) : (
                    <UserCircle2 className="h-4 w-4 text-ink-700" />
                  )}
                  <span>{user.role === 'OWNER' ? 'Owner Portal' : 'Resident'}</span>
                </Link>
                <button
                  onClick={handleLogout}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 text-ink-500 transition hover:bg-neutral-100 hover:text-ink-900"
                  title="Log out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/signup"
                  className="hidden sm:inline-flex rounded-full px-4 py-2 text-sm font-semibold text-ink-900 transition hover:bg-neutral-100"
                >
                  Sign up
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2.5 rounded-full border border-neutral-300 bg-white py-1.5 pl-3 pr-1.5 shadow-sm transition hover:shadow-md"
                >
                  <Menu className="h-4 w-4 text-ink-700" />
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink-700 text-white">
                    <UserCircle2 className="h-5 w-5" />
                  </span>
                </Link>
              </>
            )}
          </div>
        )}
      </div>

      {/* Mobile horizontal category strip (hidden once logged in) */}
      {!user && (
        <nav className="flex gap-2 overflow-x-auto border-t border-neutral-100 px-4 py-2.5 md:hidden">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                isActive
                  ? 'border-ink-900 bg-ink-900 text-white'
                  : 'border-neutral-200 bg-white text-ink-700'
              }`
            }
          >
            Home
          </NavLink>
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? 'border-ink-900 bg-ink-900 text-white'
                    : 'border-neutral-200 bg-white text-ink-700'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      )}
    </header>
  );
}
