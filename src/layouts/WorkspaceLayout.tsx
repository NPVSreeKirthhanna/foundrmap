import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bookmark,
  ChevronRight,
  Compass,
  Database,
  LayoutDashboard,
  Mail,
  Menu,
  Send,
  Settings,
  ShieldCheck,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import { useWorkspace } from '@/src/hooks/useWorkspaceData';

const NAV_ITEMS = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/profile', label: 'My Profile', icon: UserCheck },
  { to: '/app/discover', label: 'Discover', icon: Compass },
  { to: '/app/saved', label: 'Saved Founders', icon: Bookmark },
  { to: '/app/email', label: 'Email Studio', icon: Mail },
  { to: '/app/outreach', label: 'Outreach Tracker', icon: Send },
  { to: '/app/database', label: 'Startup Database', icon: Database },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

function useBreadcrumbs(): Array<{ label: string; to?: string }> {
  const { pathname } = useLocation();
  const segments = pathname.split('/').filter(Boolean);
  const crumbs: Array<{ label: string; to?: string }> = [{ label: 'Workspace', to: '/app' }];

  if (segments.length <= 1) {
    crumbs.push({ label: 'Overview' });
    return crumbs;
  }

  const section = segments[1];
  const map: Record<string, string> = {
    profile: 'My Profile',
    discover: 'Discover',
    saved: 'Saved Founders',
    email: 'Email Studio',
    outreach: 'Outreach Tracker',
    database: 'Startup Database',
    settings: 'Settings',
    founders: 'Founder Profile',
  };

  if (section === 'founders' && segments[2]) {
    crumbs.push({ label: 'Discover', to: '/app/discover' });
    crumbs.push({ label: segments[2] });
    return crumbs;
  }

  crumbs.push({ label: map[section] || section });
  if (segments[2]) {
    crumbs.push({ label: segments[2] });
  }
  return crumbs;
}

export default function WorkspaceLayout() {
  const navigate = useNavigate();
  const {
    startups,
    founders,
    profile,
    profileCompleteness,
    embeddingProgress,
    savedFounders,
  } = useWorkspace();
  const [searchInput, setSearchInput] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const breadcrumbs = useBreadcrumbs();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    navigate(q ? `/app/discover?q=${encodeURIComponent(q)}` : '/app/discover');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#FAF9F6] border-r border-[#E5E4DF]">
      <div>
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E4DF]">
          <Link to="/" className="font-display text-lg font-bold tracking-tight text-[#14452F]">
            FoundrMap
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden rounded-md p-1 text-[#5C615D] hover:bg-[#F3F2EE]"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Workspace navigation" className="p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#E8F0EB] text-[#14452F]'
                      : 'text-[#5C615D] hover:bg-[#F3F2EE] hover:text-[#181A18]'
                  }`
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.to === '/app/saved' && savedFounders.length > 0 && (
                  <span className="font-mono text-xs text-[#5C615D] tabular-nums">
                    {savedFounders.length}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#E5E4DF] p-4 space-y-3 text-xs">
        <div>
          <div className="flex items-center justify-between text-[#5C615D]">
            <span>Profile completeness</span>
            <span className="font-mono font-medium text-[#181A18] tabular-nums">
              {profileCompleteness}%
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E4DF]">
            <div
              className="h-full bg-[#14452F] transition-all duration-200"
              style={{ width: `${profileCompleteness}%` }}
            />
          </div>
        </div>

        <div className="border-t border-[#E5E4DF] pt-3 space-y-1 text-[#5C615D]">
          <div className="flex items-center justify-between">
            <span>Dataset</span>
            <span className="font-mono text-[#181A18] tabular-nums">
              {startups.length} · {founders.length}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Engine</span>
            <span className="truncate max-w-[125px] text-right font-mono text-[#181A18]">
              {embeddingProgress.status === 'ready' ? 'MiniLM ONNX' : 'TF-IDF Ready'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#181A18] flex">
      {/* Desktop persistent sidebar (236px) */}
      <aside className="hidden lg:block w-[236px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/30"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-[250px] h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-[#E5E4DF] bg-[#FAF9F6]/95 px-4 lg:px-8 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-md p-1.5 text-[#5C615D] hover:bg-[#F3F2EE]"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
              {breadcrumbs.map((crumb, idx) => (
                <div key={`${crumb.label}-${idx}`} className="flex items-center gap-1.5 min-w-0">
                  {idx > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#5C615D]" />}
                  {crumb.to && idx < breadcrumbs.length - 1 ? (
                    <Link
                      to={crumb.to}
                      className="text-[#5C615D] hover:text-[#181A18] truncate"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="font-medium text-[#181A18] truncate">{crumb.label}</span>
                  )}
                </div>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <form onSubmit={handleSearchSubmit} className="hidden md:block relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5C615D]" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search startups or founders..."
                aria-label="Global workspace search"
                className="w-56 xl:w-64 rounded-lg border border-[#E5E4DF] bg-white py-1.5 pl-8 pr-3 text-xs text-[#181A18] placeholder:text-[#5C615D] focus:border-[#14452F] focus:outline-none"
              />
            </form>

            <div
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#CFE0D5] bg-[#E8F0EB] px-2.5 py-1 text-xs font-medium text-[#14452F] whitespace-nowrap shrink-0"
              title="Real founders are never emailed. Self-addressed test mode only."
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Assignment Test Mode</span>
            </div>

            <Link
              to="/app/profile"
              className="inline-flex items-center gap-2 rounded-lg border border-[#E5E4DF] bg-white px-3 py-1.5 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE] whitespace-nowrap shrink-0"
            >
              <span>{profile.name.trim() ? profile.name.split(' ')[0] : 'Set Up Profile'}</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
