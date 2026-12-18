import { useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { api } from './lib/api';
import { AboutPage, ContactPage } from './pages/AboutContactPages';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { BookingDetailsPage } from './pages/BookingDetailsPage';
import { BusesPage } from './pages/BusesPage';
import { DashboardPage } from './pages/DashboardPage';
import { FlightsPage } from './pages/FlightsPage';
import { HomePage } from './pages/HomePage';
import { HotelsPage } from './pages/HotelsPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { PaymentPage } from './pages/PaymentPage';
import { ProfilePage } from './pages/ProfilePage';
import { TrainsPage } from './pages/TrainsPage';
import { GoogleMapRoutePanel } from './components/GoogleMapRoutePanel';
import type { InventoryItem, UserProfile } from './types';

export default function App() {
  const [locationUrl, setLocationUrl] = useState(
    () => window.location.pathname + window.location.search
  );
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [hotels, setHotels] = useState<InventoryItem[]>([]);

  useEffect(() => {
    const onPopState = () => {
      setLocationUrl(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    Promise.all([
      api.getMe().then((res) => setUser(res.user)).catch(() => setUser(null)),
      api
        .listInventory('hotel')
        .then((res) => setHotels(res.items))
        .catch(() => setHotels([])),
    ]).finally(() => setAuthReady(true));
  }, []);

  const navigate = (path: string) => {
    if (path !== locationUrl) {
      window.history.pushState({}, '', path);
      setLocationUrl(path);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    navigate('/');
  };

  const [pathname, searchStr = ''] = locationUrl.split('?');
  const query = new URLSearchParams(searchStr);

  const bookingMatch = pathname.match(/^\/booking\/([^/]+)$/);
  const paymentMatch = pathname.match(/^\/payment\/([^/]+)$/);

  const renderPage = () => {
    if (!authReady) {
      return (
        <div className="py-16 text-center text-sm text-slate-500">
          Loading TravelGo...
        </div>
      );
    }

    if (pathname === '/') {
      return <HomePage hotels={hotels} onNavigate={navigate} />;
    }
    if (pathname === '/login') {
      if (user) {
        return (
          <DashboardPage
            user={user}
            onNavigate={navigate}
            onLogout={handleLogout}
          />
        );
      }
      return (
        <LoginPage
          onSuccess={(u) => {
            setUser(u);
            navigate('/dashboard');
          }}
          onNavigate={navigate}
        />
      );
    }
    if (pathname === '/register') {
      if (user) {
        return (
          <DashboardPage
            user={user}
            onNavigate={navigate}
            onLogout={handleLogout}
          />
        );
      }
      return (
        <RegisterPage
          onSuccess={(u) => {
            setUser(u);
            navigate('/dashboard');
          }}
          onNavigate={navigate}
        />
      );
    }
    if (pathname === '/dashboard') {
      if (!user) {
        return (
          <LoginPage
            onSuccess={(u) => {
              setUser(u);
              navigate('/dashboard');
            }}
            onNavigate={navigate}
          />
        );
      }
      return (
        <DashboardPage
          user={user}
          onNavigate={navigate}
          onLogout={handleLogout}
        />
      );
    }
    if (pathname === '/buses') {
      return (
        <BusesPage user={user} initialQuery={query} onNavigate={navigate} />
      );
    }
    if (pathname === '/trains') {
      return (
        <TrainsPage user={user} initialQuery={query} onNavigate={navigate} />
      );
    }
    if (pathname === '/flights') {
      return (
        <FlightsPage user={user} initialQuery={query} onNavigate={navigate} />
      );
    }
    if (pathname === '/hotels') {
      return (
        <HotelsPage user={user} initialQuery={query} onNavigate={navigate} />
      );
    }
    if (bookingMatch) {
      if (!user) {
        return (
          <LoginPage
            onSuccess={(u) => {
              setUser(u);
            }}
            onNavigate={navigate}
          />
        );
      }
      return (
        <BookingDetailsPage
          bookingId={bookingMatch[1]}
          onNavigate={navigate}
        />
      );
    }
    if (pathname === '/my-bookings') {
      if (!user) {
        return (
          <LoginPage
            onSuccess={(u) => {
              setUser(u);
              navigate('/my-bookings');
            }}
            onNavigate={navigate}
          />
        );
      }
      return <MyBookingsPage onNavigate={navigate} />;
    }
    if (pathname === '/profile') {
      if (!user) {
        return (
          <LoginPage
            onSuccess={(u) => {
              setUser(u);
              navigate('/profile');
            }}
            onNavigate={navigate}
          />
        );
      }
      return <ProfilePage user={user} onUserUpdate={setUser} />;
    }
    if (paymentMatch) {
      if (!user) {
        return (
          <LoginPage
            onSuccess={(u) => {
              setUser(u);
            }}
            onNavigate={navigate}
          />
        );
      }
      return (
        <PaymentPage
          bookingId={paymentMatch[1]}
          onNavigate={navigate}
        />
      );
    }
    if (pathname === '/routes') {
      return <GoogleMapRoutePanel />;
    }
    if (pathname === '/about') {
      return <AboutPage />;
    }
    if (pathname === '/contact') {
      return <ContactPage />;
    }

    return <HomePage hotels={hotels} onNavigate={navigate} />;
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar currentPath={pathname} user={user} onNavigate={navigate} />
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-6 py-8">
        {renderPage()}
      </main>
      <Footer onNavigate={navigate} />
    </div>
  );
}
