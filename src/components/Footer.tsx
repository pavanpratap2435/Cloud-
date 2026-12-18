interface FooterProps {
  onNavigate: (path: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const link = (label: string, path: string) => (
    <a
      href={path}
      onClick={(e) => {
        e.preventDefault();
        onNavigate(path);
      }}
      className="text-sm text-slate-600 transition-colors hover:text-blue-700"
    >
      {label}
    </a>
  );

  return (
    <footer className="mt-20 border-t border-slate-200 bg-white py-12">
      <div className="mx-auto max-w-[1200px] px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-1">
            <div className="font-display text-lg font-extrabold text-blue-700">
              TravelGo
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Unified travel booking for intercity buses, trains, flights, and
              curated hotel stays.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-slate-900">Travel</h4>
            <div className="mt-3 flex flex-col gap-2">
              {link('Bus Tickets', '/buses')}
              {link('Train Tickets', '/trains')}
              {link('Flight Tickets', '/flights')}
              {link('Hotel Rooms', '/hotels')}
              {link('Route Map Explorer', '/routes')}
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-slate-900">Account</h4>
            <div className="mt-3 flex flex-col gap-2">
              {link('Sign In', '/login')}
              {link('Create Account', '/register')}
              {link('My Bookings', '/my-bookings')}
              {link('Profile Settings', '/profile')}
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-slate-900">Company</h4>
            <div className="mt-3 flex flex-col gap-2">
              {link('About TravelGo', '/about')}
              {link('Contact Support', '/contact')}
              <span className="text-sm text-slate-500">
                support@travelgo.example
              </span>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500">
          <span>&copy; 2026 TravelGo Cloud Booking Platform.</span>
          <span>
            Demo inventory and simulated checkout active for academic evaluation.
          </span>
        </div>
      </div>
    </footer>
  );
}
