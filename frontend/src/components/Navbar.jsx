import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, UserCircle2 } from 'lucide-react';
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
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [menuOpen]);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/');
  };

  return (
    <header className={`sticky top-0 z-40 bg-white ${user ? '' : 'border-b border-neutral-200'}`}>
      <div className={`mx-auto flex ${isOwnerConsole ? 'h-14 w-full px-4 sm:px-6' : 'h-20 max-w-7xl px-4 sm:px-6 lg:px-8'} items-center justify-between gap-4`}>
        {/* Left: Atulyam Logo */}
        <Link to="/" className="flex items-center gap-2 shrink-0 group btn-motion">
          <img
            src="/images/atulyam-logo.png"
            alt="Atulyam PG"
            className={`${isOwnerConsole ? 'h-9 w-9' : 'h-11 w-11'} rounded-xl object-cover shadow-sm transition-transform duration-300 ease-out group-hover:scale-105 group-hover:-rotate-2`}
          />
          <span className={`${isOwnerConsole ? 'text-lg' : 'text-xl'} font-extrabold tracking-tight text-ink-900 transition-colors group-hover:text-brand-600`}>
            Atulyam
          </span>
        </Link>

        {/* Center: Iconic Floating Pill Navigation Bar (hidden once logged in) */}
        {!user && (
          <nav className="hidden items-center divide-x divide-neutral-200 rounded-full border border-neutral-200 bg-white px-2 py-1.5 shadow-pill transition-shadow duration-200 hover:shadow-card md:flex">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `btn-motion px-4 py-1.5 text-sm font-semibold rounded-full ${
                    isActive
                      ? 'bg-brand-50 text-brand-600'
                      : 'text-ink-900 hover:bg-neutral-100 hover:text-brand-600'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        )}

        {/* Right: Login button when logged out; menu + profile pill when logged in */}
        {!isOwnerConsole && (
          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <>
                <NotificationBell />
                <div className="relative" ref={menuRef}>
                  <button
                    type="button"
                    onClick={() => setMenuOpen((open) => !open)}
                    aria-label="Open account menu"
                    aria-expanded={menuOpen}
                    className="btn-motion inline-flex items-center gap-2.5 rounded-full border border-neutral-300 bg-white py-1.5 pl-3 pr-1.5 shadow-sm hover:border-ink-900 hover:shadow-md"
                  >
                    <Menu className="h-4 w-4 text-ink-700" />
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink-700 text-white">
                      <UserCircle2 className="h-5 w-5" />
                    </span>
                  </button>

                  {menuOpen && (
                    <div className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-neutral-200 bg-white py-1.5 shadow-lg">
                      <div className="border-b border-neutral-100 px-4 py-2.5">
                        <p className="truncate text-sm font-bold text-ink-900">{user.name || (user.role === 'OWNER' ? 'Owner' : 'Resident')}</p>
                        <p className="truncate text-xs text-ink-500">{user.email}</p>
                      </div>
                      <Link
                        to={user.role === 'OWNER' ? '/owner' : '/resident'}
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-ink-900 transition hover:bg-neutral-50"
                      >
                        <UserCircle2 className="h-4 w-4 text-ink-500" />
                        <span>{user.role === 'OWNER' ? 'Owner Console' : 'Resident Dashboard'}</span>
                      </Link>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-medium text-ink-700 transition hover:bg-neutral-50 hover:text-ink-900"
                      >
                        <LogOut className="h-4 w-4 text-ink-500" />
                        <span>Log out</span>
                      </button>
                    </div>
                  )}
                </div>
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
                  className="inline-flex items-center rounded-full border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-ink-900 shadow-sm transition hover:bg-neutral-50 hover:shadow-md"
                >
                  Login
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
