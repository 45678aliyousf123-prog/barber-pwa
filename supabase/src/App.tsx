import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Calendar,
  Gift,
  Home,
  LogOut,
  MessageCircle,
  Scissors,
  User as UserIcon,
  WifiOff,
} from 'lucide-react';
import type {
  Appointment,
  ConversationSummary,
  LocationKey,
  Promotion,
  PublicBootstrap,
  SafeUser,
} from '../shared/types';
import { api, setMemoryToken } from './lib/api';
import { APP_ICON_IMAGE } from './lib/format';
import {
  AuthScreen,
  ForceChangePasswordScreen,
  LocationSelectionScreen,
} from './components/AuthScreen';
import {
  CustomerBarberInfoView,
  CustomerBookingView,
  CustomerHomeView,
  CustomerLoyaltyView,
  CustomerMessagesView,
  CustomerOffersView,
  CustomerPostsView,
  CustomerProfileView,
  NotificationsView,
  type CustomerSection,
} from './components/customer/CustomerViews';
import {
  BARBER_NAV_ITEMS,
  BarberDashboard,
  type BarberTab,
} from './components/barber/BarberDashboard';
import { SafeImage, ThemeToggle, ToastBanner } from './components/ui/Primitives';

export default function App() {
  const [dark, setDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('ahmed_barber_theme');
      return saved ? saved === 'dark' : true;
    } catch {
      return true;
    }
  });

  const [online, setOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [booting, setBooting] = useState(true);
  const [bootstrap, setBootstrap] = useState<PublicBootstrap | null>(null);
  const [user, setUser] = useState<SafeUser | null>(null);

  const [customerSection, setCustomerSection] = useState<CustomerSection>('home');
  const [barberTab, setBarberTab] = useState<BarberTab>('overview');
  const [barberShowNotifications, setBarberShowNotifications] = useState(false);

  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [upcomingApt, setUpcomingApt] = useState<Appointment | null>(null);
  const [activePromoCount, setActivePromoCount] = useState(0);

  const [toast, setToast] = useState<{ msg: string; kind: 'success' | 'error' | 'info' } | null>(
    null
  );

  const showToast = useCallback((msg: string, kind: 'success' | 'error' | 'info' = 'info') => {
    setToast({ msg, kind });
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('ahmed_barber_theme', dark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [dark]);

  useEffect(() => {
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const loadBootstrap = useCallback(async () => {
    const b = await api<PublicBootstrap>('/api/bootstrap');
    setBootstrap(b);
  }, []);

  const init = useCallback(async () => {
    try {
      const [b, me] = await Promise.all([
        api<PublicBootstrap>('/api/bootstrap'),
        api<{ user: SafeUser | null }>('/api/auth/me'),
      ]);
      setBootstrap(b);
      setUser(me.user);
    } catch {
      showToast('تعذر الاتصال بالخادم، يرجى إعادة المحاولة.', 'error');
    } finally {
      setBooting(false);
    }
  }, [showToast]);

  useEffect(() => {
    void init();
  }, [init]);

  // Background poll for notifications, unread messages, and live barber location
  const refreshLiveMeta = useCallback(async () => {
    if (!user) return;
    try {
      const [nRes, cRes, bRes] = await Promise.all([
        api<{ unreadCount: number }>('/api/notifications'),
        api<{ conversations: ConversationSummary[] }>('/api/conversations'),
        api<PublicBootstrap>('/api/bootstrap'),
      ]);
      setUnreadNotifications(nRes.unreadCount);
      setUnreadMessages(cRes.conversations.reduce((s, c) => s + c.unreadCount, 0));
      setBootstrap(bRes);

      if (user.role === 'customer') {
        const [aRes, pRes] = await Promise.all([
          api<{ appointments: Appointment[] }>('/api/appointments'),
          api<{ promotions: Promotion[] }>('/api/promotions'),
        ]);
        const next = aRes.appointments
          .filter((a) => a.status === 'pending' || a.status === 'confirmed')
          .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))[0];
        setUpcomingApt(next || null);
        setActivePromoCount(pRes.promotions.length);
      }
    } catch {
      // ignore transient poll failures
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    void refreshLiveMeta();
    const timer = setInterval(() => void refreshLiveMeta(), 12000);
    return () => clearInterval(timer);
  }, [user, refreshLiveMeta]);

  const handleLogout = async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setMemoryToken(null);
    setUser(null);
    setCustomerSection('home');
    setBarberTab('overview');
    setBarberShowNotifications(false);
  };

  const handleSelectInitialLocation = async (loc: LocationKey) => {
    const res = await api<{ user: SafeUser }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify({ location: loc }),
    });
    setUser(res.user);
    showToast(`تم حفظ موقعك بنجاح (${loc === 'homs' ? 'حمص' : 'القدموس'}).`, 'success');
  };

  if (booting || !bootstrap) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#0a0a0c] text-[#f2efe8] gap-5 p-6">
        <SafeImage
          src={APP_ICON_IMAGE}
          alt="أحمد سامر سليمان"
          className="h-24 w-24 rounded-3xl object-cover border border-[#c9a24b]/40 shadow-2xl"
        />
        <div className="text-center space-y-1.5">
          <h1 className="font-display-ar text-3xl font-bold gold-shimmer-text">
            أحمد سامر سليمان
          </h1>
          <p className="text-xs text-[#b2b7c3] tracking-widest">BARBER SHOP</p>
        </div>
        <div className="h-1 w-32 rounded-full bg-white/10 overflow-hidden mt-2">
          <div className="h-full w-1/2 rounded-full bg-[#c9a24b] animate-pulse" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <ToastBanner
          message={toast?.msg || null}
          kind={toast?.kind}
          onDismiss={() => setToast(null)}
        />
        <AuthScreen
          barberSetupRequired={bootstrap.barberSetupRequired}
          barberProfile={bootstrap.barberProfile}
          dark={dark}
          onToggleDark={() => setDark((d) => !d)}
          onAuthenticated={(u) => setUser(u)}
          onBarberClaimed={() => void loadBootstrap()}
          onToast={showToast}
        />
      </>
    );
  }

  if (user.mustChangePassword) {
    return (
      <ForceChangePasswordScreen
        user={user}
        onChanged={(u) => {
          setUser(u);
          showToast('تم تحديث كلمة المرور بنجاح.', 'success');
        }}
        onLogout={() => void handleLogout()}
      />
    );
  }

  if (user.role === 'customer' && !user.location) {
    return (
      <>
        <ToastBanner
          message={toast?.msg || null}
          kind={toast?.kind}
          onDismiss={() => setToast(null)}
        />
        <LocationSelectionScreen
          barberProfile={bootstrap.barberProfile}
          onSelect={handleSelectInitialLocation}
          onToast={showToast}
        />
      </>
    );
  }

  // ============================================================
  // BARBER ADMIN SHELL
  // ============================================================
  if (user.role === 'barber') {
    return (
      <div className="min-h-screen bg-[#f6f4ef] dark:bg-[#0a0a0c] text-[#181715] dark:text-[#f2efe8]">
        <ToastBanner
          message={toast?.msg || null}
          kind={toast?.kind}
          onDismiss={() => setToast(null)}
        />

        {!online && (
          <div className="bg-amber-600 text-white text-xs py-2 px-4 flex items-center justify-center gap-2">
            <WifiOff className="h-3.5 w-3.5" />
            أنت غير متصل بالإنترنت حالياً
          </div>
        )}

        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 bg-[#fbfaf7]/92 dark:bg-[#0e0e12]/92 backdrop-blur-md border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Scissors className="h-5 w-5 text-[#c9a24b] shrink-0" />
            <span className="font-display-ar text-lg sm:text-xl font-bold gold-shimmer-text whitespace-nowrap truncate">
              {bootstrap.barberProfile.displayName}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setBarberShowNotifications((v) => !v)}
              aria-label="الإشعارات"
              className="relative min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-black/10 dark:border-white/12 bg-white dark:bg-[#19191f]"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-[#c9a24b] text-[#0a0a0c] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotifications}
                </span>
              )}
            </button>
            <ThemeToggle dark={dark} onToggle={() => setDark((d) => !d)} />
            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="تسجيل الخروج"
              className="min-h-[42px] px-3 rounded-xl border border-black/10 dark:border-white/12 bg-white dark:bg-[#19191f] text-xs font-bold inline-flex items-center gap-1.5 hover:border-rose-500/40"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">خروج</span>
            </button>
          </div>
        </header>

        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:flex flex-col w-60 shrink-0 p-4 gap-1 border-l border-black/10 dark:border-white/10 min-h-[calc(100vh-3.5rem)]">
            {BARBER_NAV_ITEMS.map((item) => {
              const active = !barberShowNotifications && barberTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setBarberShowNotifications(false);
                    setBarberTab(item.key);
                  }}
                  className={`min-h-[44px] px-4 rounded-xl flex items-center justify-between gap-3 text-sm font-medium transition whitespace-nowrap ${
                    active
                      ? 'bg-[#c9a24b] text-[#0a0a0c] font-bold'
                      : 'text-[#5c5a55] dark:text-[#d5d9e2] hover:bg-black/5 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.key === 'messages' && unreadMessages > 0 && (
                    <span className="text-[11px] font-bold tabular-nums">{unreadMessages}</span>
                  )}
                </button>
              );
            })}
          </aside>

          {/* Mobile Horizontal Nav */}
          <nav className="lg:hidden flex gap-1.5 overflow-x-auto no-scrollbar px-4 py-2.5 border-b border-black/10 dark:border-white/10 bg-[#fbfaf7] dark:bg-[#0e0e12]">
            {BARBER_NAV_ITEMS.map((item) => {
              const active = !barberShowNotifications && barberTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setBarberShowNotifications(false);
                    setBarberTab(item.key);
                  }}
                  className={`min-h-[38px] px-3.5 rounded-xl flex items-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition ${
                    active
                      ? 'bg-[#c9a24b] text-[#0a0a0c]'
                      : 'bg-black/5 dark:bg-white/[0.06] text-[#5c5a55] dark:text-[#d5d9e2]'
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Main Content */}
          <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-12 min-w-0">
            {barberShowNotifications ? (
              <NotificationsView onCountChange={setUnreadNotifications} />
            ) : (
              <BarberDashboard
                tab={barberTab}
                user={user}
                barberProfile={bootstrap.barberProfile}
                settings={bootstrap.settings}
                workingHours={bootstrap.workingHours}
                services={bootstrap.services}
                onRefreshBootstrap={loadBootstrap}
                onSelectTab={setBarberTab}
                onToast={showToast}
              />
            )}
          </main>
        </div>
      </div>
    );
  }

  // ============================================================
  // CUSTOMER SHELL
  // ============================================================
  const bottomTabs: Array<{ key: CustomerSection; label: string; icon: React.ReactNode }> = [
    { key: 'home', label: 'الرئيسية', icon: <Home className="h-5 w-5" /> },
    { key: 'booking', label: 'حجز', icon: <Calendar className="h-5 w-5" /> },
    { key: 'loyalty', label: 'الولاء', icon: <Gift className="h-5 w-5" /> },
    { key: 'messages', label: 'الرسائل', icon: <MessageCircle className="h-5 w-5" /> },
    { key: 'profile', label: 'حسابي', icon: <UserIcon className="h-5 w-5" /> },
  ];

  const desktopNav: Array<{ key: CustomerSection; label: string }> = [
    { key: 'home', label: 'الرئيسية' },
    { key: 'booking', label: 'حجز موعد' },
    { key: 'loyalty', label: 'الولاء' },
    { key: 'offers', label: 'العروض' },
    { key: 'posts', label: 'المنشورات' },
  ];

  return (
    <div className="min-h-screen bg-[#f6f4ef] dark:bg-[#0a0a0c] text-[#181715] dark:text-[#f2efe8]">
      <ToastBanner
        message={toast?.msg || null}
        kind={toast?.kind}
        onDismiss={() => setToast(null)}
      />

      {!online && (
        <div className="bg-amber-600 text-white text-xs py-2 px-4 flex items-center justify-center gap-2">
          <WifiOff className="h-3.5 w-3.5" />
          أنت غير متصل بالإنترنت حالياً
        </div>
      )}

      {/* Top Bar Contract: 1-line brand — nav links — primary action */}
      <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 bg-[#fbfaf7]/92 dark:bg-[#0e0e12]/92 backdrop-blur-md border-b border-black/10 dark:border-white/10">
        <div className="max-w-7xl mx-auto h-full flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setCustomerSection('home')}
            className="font-display-ar text-lg sm:text-xl font-bold gold-shimmer-text whitespace-nowrap shrink-0"
          >
            {bootstrap.barberProfile.displayName}
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5c5a55] dark:text-[#d5d9e2]">
            {desktopNav.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setCustomerSection(item.key)}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  customerSection === item.key
                    ? 'text-[#8a6a1e] dark:text-[#e0be6d] font-bold'
                    : 'hover:text-[#181715] dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCustomerSection('notifications')}
              aria-label="الإشعارات"
              className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-black/10 dark:border-white/12 bg-white dark:bg-[#19191f]"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-[#c9a24b] text-[#0a0a0c] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotifications}
                </span>
              )}
            </button>
            <ThemeToggle dark={dark} onToggle={() => setDark((d) => !d)} />
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 pb-24 md:pb-12">
        {customerSection === 'home' && (
          <CustomerHomeView
            user={user}
            barberProfile={bootstrap.barberProfile}
            settings={bootstrap.settings}
            upcomingAppointment={upcomingApt}
            activePromoCount={activePromoCount}
            unreadMessages={unreadMessages}
            onNavigate={setCustomerSection}
          />
        )}
        {customerSection === 'booking' && (
          <CustomerBookingView
            user={user}
            services={bootstrap.services}
            settings={bootstrap.settings}
            barberProfile={bootstrap.barberProfile}
            onUserUpdate={setUser}
            onToast={showToast}
          />
        )}
        {customerSection === 'loyalty' && <CustomerLoyaltyView user={user} />}
        {customerSection === 'offers' && (
          <CustomerOffersView services={bootstrap.services} />
        )}
        {customerSection === 'posts' && (
          <CustomerPostsView user={user} onToast={showToast} />
        )}
        {customerSection === 'messages' && (
          <CustomerMessagesView
            barberProfile={bootstrap.barberProfile}
            onToast={showToast}
          />
        )}
        {customerSection === 'barber-info' && (
          <CustomerBarberInfoView
            barberProfile={bootstrap.barberProfile}
            workingHours={bootstrap.workingHours}
            settings={bootstrap.settings}
            userLocation={user.location}
          />
        )}
        {customerSection === 'profile' && (
          <CustomerProfileView
            user={user}
            barberProfile={bootstrap.barberProfile}
            onUserUpdate={setUser}
            onLogout={() => void handleLogout()}
            onToast={showToast}
          />
        )}
        {customerSection === 'notifications' && (
          <NotificationsView onCountChange={setUnreadNotifications} />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (thumb-zone ergonomics, compact height <= 64px) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#fbfaf7]/95 dark:bg-[#0e0e12]/95 backdrop-blur-md border-t border-black/10 dark:border-white/10 pb-safe">
        <div className="grid grid-cols-5 h-16 items-center">
          {bottomTabs.map((t) => {
            const active = customerSection === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setCustomerSection(t.key)}
                className={`relative h-full flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                  active
                    ? 'text-[#8a6a1e] dark:text-[#e0be6d] font-bold'
                    : 'text-[#5c5a55] dark:text-[#8c92a0]'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
                {t.key === 'messages' && unreadMessages > 0 && (
                  <span className="absolute top-2 right-1/2 translate-x-4 h-3.5 min-w-[14px] px-1 rounded-full bg-[#c9a24b] text-[#0a0a0c] text-[9px] font-bold flex items-center justify-center tabular-nums">
                    {unreadMessages}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
