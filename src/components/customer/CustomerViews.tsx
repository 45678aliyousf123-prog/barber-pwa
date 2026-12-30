import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Bell,
  Calendar,
  Camera,
  Check,
  Clock,
  Gift,
  Heart,
  Image as ImageIcon,
  LogOut,
  MapPin,
  MessageCircle,
  Navigation,
  Newspaper,
  Phone,
  Scissors,
  Search,
  Send,
  Star,
  Tag,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import type {
  AppNotification,
  AppSettings,
  Appointment,
  BarberProfile,
  LoyaltyCard,
  LoyaltyTransaction,
  Message,
  Post,
  Promotion,
  Reward,
  SafeUser,
  Service,
  TimeSlot,
  WorkingDay,
} from '../../../shared/types';
import { api, uploadImageFile } from '../../lib/api';
import {
  detectNearestLocation,
  formatDateAr,
  formatDateTimeAr,
  formatPhoneForTel,
  formatPrice,
  formatTime12Ar,
  HERO_IMAGE,
  locationFull,
  locationShort,
  sanitizeExternalUrl,
  STATUS_LABELS,
  STATUS_TEXT_CLASS,
} from '../../lib/format';
import { BranchMapCard } from '../shared/MapAndCall';
import {
  EmptyState,
  LoyaltyCardVisual,
  ModalSheet,
  PWAInstallButton,
  SafeImage,
} from '../ui/Primitives';

export type CustomerSection =
  | 'home'
  | 'booking'
  | 'loyalty'
  | 'offers'
  | 'posts'
  | 'messages'
  | 'barber-info'
  | 'profile'
  | 'notifications';

interface DateOption {
  date: string;
  dayOfWeek: number;
  dayLabel: string;
  enabled: boolean;
  isToday: boolean;
  blockedReason: string | null;
}

export const CustomerHomeView: React.FC<{
  user: SafeUser;
  barberProfile: BarberProfile;
  settings: AppSettings;
  upcomingAppointment: Appointment | null;
  activePromoCount: number;
  unreadMessages: number;
  onNavigate: (sec: CustomerSection) => void;
}> = ({
  user,
  barberProfile,
  upcomingAppointment,
  activePromoCount,
  unreadMessages,
  onNavigate,
}) => {
  const barberLoc = barberProfile.currentLocation;
  const userLoc = user.location;
  const sameLocation = !userLoc || userLoc === barberLoc;
  const statusSentence = sameLocation
    ? `الحلاق ${barberProfile.displayName} متواجد الآن في ${locationShort(barberLoc)}.`
    : `الحلاق غير متواجد حالياً في ${locationShort(userLoc)} — متواجد الآن في ${locationShort(barberLoc)}.`;

  const navItems: Array<{
    key: CustomerSection;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'booking',
      title: 'حجز موعد',
      subtitle: 'الخدمات والأيام السبعة',
      icon: <Calendar className="h-5 w-5" />,
    },
    {
      key: 'loyalty',
      title: 'بطاقة الحلاقة المجانية',
      subtitle: 'تابع نقاطك ومكافآتك',
      icon: <Gift className="h-5 w-5" />,
    },
    {
      key: 'offers',
      title: 'العروض',
      subtitle: activePromoCount > 0 ? `${activePromoCount} عرض فعّال الآن` : 'الخصومات والمناسبات',
      icon: <Tag className="h-5 w-5" />,
    },
    {
      key: 'posts',
      title: 'المنشورات',
      subtitle: 'أحدث القصات والأخبار',
      icon: <Newspaper className="h-5 w-5" />,
    },
    {
      key: 'messages',
      title: 'مراسلة الحلاق',
      subtitle: unreadMessages > 0 ? `${unreadMessages} رسائل غير مقروءة` : 'محادثة خاصة مباشرة',
      icon: <MessageCircle className="h-5 w-5" />,
    },
    {
      key: 'barber-info',
      title: 'معلومات الحلاق',
      subtitle: 'أوقات الدوام والخريطة',
      icon: <MapPin className="h-5 w-5" />,
    },
    {
      key: 'profile',
      title: 'حسابي',
      subtitle: 'الموقع والإعدادات والسجل',
      icon: <UserIcon className="h-5 w-5" />,
    },
  ];

  return (
    <div className="space-y-6 animate-fade-rise">
      {/* Luxury Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[#c9a24b]/25 bg-[#0f0f13] text-[#f2efe8]">
        <SafeImage
          src={HERO_IMAGE}
          alt={barberProfile.displayName}
          className="absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0c] via-[#0a0a0c]/70 to-[#0a0a0c]/45" />

        <div className="relative z-10 p-6 sm:p-9 lg:p-11 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-xl">
            <p className="text-xs text-[#e0be6d] tracking-wide">
              مرحباً {user.firstName} · موقعك: {locationShort(user.location)}
            </p>
            <h1 className="font-display-ar text-4xl sm:text-5xl font-bold leading-tight gold-shimmer-text">
              {barberProfile.displayName}
            </h1>
            <p
              className={`text-sm sm:text-base font-medium leading-relaxed ${
                sameLocation ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {statusSentence}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('booking')}
            className="min-h-[48px] px-7 py-3 rounded-xl bg-gradient-to-l from-[#e0be6d] to-[#b18b38] text-[#0a0a0c] text-sm font-bold hover:brightness-105 active:scale-[0.99] transition shrink-0 whitespace-nowrap"
          >
            احجز موعدك الآن
          </button>
        </div>
      </section>

      {/* Upcoming Appointment Strip */}
      {upcomingAppointment && (
        <section className="rounded-2xl surface-card border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-[#5c5a55] dark:text-[#b2b7c3]">
              <span>موعدك القادم</span>
              <span aria-hidden="true">·</span>
              <span className={STATUS_TEXT_CLASS[upcomingAppointment.status]}>
                {STATUS_LABELS[upcomingAppointment.status]}
              </span>
            </div>
            <h3 className="text-base font-bold">{upcomingAppointment.serviceName}</h3>
            <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3] tabular-nums">
              {formatDateAr(upcomingAppointment.date)} · {formatTime12Ar(upcomingAppointment.startTime)} · {locationShort(upcomingAppointment.location)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('booking')}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-[#c9a24b]/40 text-xs font-bold text-[#8a6a1e] dark:text-[#e0be6d] hover:bg-[#c9a24b]/10 whitespace-nowrap shrink-0"
          >
            عرض التفاصيل
          </button>
        </section>
      )}

      {/* Navigation Sections Grid */}
      <section className="space-y-3">
        <h2 className="font-display-ar text-2xl font-bold">الأقسام الرئيسية</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onNavigate(item.key)}
              className="group text-right rounded-2xl surface-card border p-4 sm:p-5 flex flex-col justify-between gap-4 min-h-[116px] hover:border-[#c9a24b]/55 active:scale-[0.99] transition"
            >
              <div className="h-10 w-10 rounded-xl bg-[#c9a24b]/12 text-[#8a6a1e] dark:text-[#e0be6d] flex items-center justify-center group-hover:bg-[#c9a24b]/20 transition-colors">
                {item.icon}
              </div>
              <div>
                <div className="text-sm sm:text-base font-bold leading-snug">
                  {item.title}
                </div>
                <div className="mt-0.5 text-xs text-[#5c5a55] dark:text-[#b2b7c3] truncate">
                  {item.subtitle}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

export const CustomerBookingView: React.FC<{
  user: SafeUser;
  services: Service[];
  settings: AppSettings;
  barberProfile: BarberProfile;
  onUserUpdate: (u: SafeUser) => void;
  onToast: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}> = ({ user, services, settings, barberProfile, onUserUpdate, onToast }) => {
  const [tab, setTab] = useState<'new' | 'mine'>('new');
  const [search, setSearch] = useState('');
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);

  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [dates, setDates] = useState<DateOption[]>([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [activePromo, setActivePromo] = useState<Promotion | null>(null);
  const [selectedTime, setSelectedTime] = useState('');
  const [notes, setNotes] = useState('');
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [confirmedApt, setConfirmedApt] = useState<Appointment | null>(null);

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loadingApts, setLoadingApts] = useState(false);

  // Review modal
  const [reviewApt, setReviewApt] = useState<Appointment | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');

  const loadDates = useCallback(async () => {
    const res = await api<{ dates: DateOption[] }>('/api/appointments/dates');
    setDates(res.dates);
    const firstEnabled = res.dates.find((d) => d.enabled) || res.dates[0];
    if (firstEnabled && !selectedDate) {
      setSelectedDate(firstEnabled.date);
    }
  }, [selectedDate]);

  const loadMyAppointments = useCallback(async () => {
    setLoadingApts(true);
    try {
      const res = await api<{ appointments: Appointment[] }>('/api/appointments');
      setAppointments(res.appointments);
    } finally {
      setLoadingApts(false);
    }
  }, []);

  useEffect(() => {
    void loadDates();
    void loadMyAppointments();
  }, [loadDates, loadMyAppointments]);

  const loadAvailability = useCallback(async (srvId: string, dt: string) => {
    if (!srvId || !dt) return;
    setLoadingSlots(true);
    setSelectedTime('');
    try {
      const res = await api<{ slots: TimeSlot[]; promotion: Promotion | null }>(
        `/api/appointments/availability?serviceId=${encodeURIComponent(srvId)}&date=${encodeURIComponent(dt)}`
      );
      setSlots(res.slots);
      setActivePromo(res.promotion);
    } catch {
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }, []);

  useEffect(() => {
    if (selectedService && selectedDate) {
      void loadAvailability(selectedService.id, selectedDate);
    }
  }, [selectedService, selectedDate, loadAvailability]);

  const toggleFav = async (serviceId: string) => {
    try {
      const res = await api<{ user: SafeUser }>(`/api/services/${serviceId}/favorite`, {
        method: 'POST',
      });
      onUserUpdate(res.user);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر التحديث.', 'error');
    }
  };

  const handleBook = async () => {
    if (!selectedService || !selectedDate || !selectedTime) return;
    setBookingBusy(true);
    try {
      const res = await api<{ appointment: Appointment }>('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({
          serviceId: selectedService.id,
          date: selectedDate,
          startTime: selectedTime,
          notes,
        }),
      });
      setConfirmedApt(res.appointment);
      setNotes('');
      setSelectedTime('');
      void loadAvailability(selectedService.id, selectedDate);
      void loadMyAppointments();
      onToast('تم إرسال طلب حجز الموعد بنجاح.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر تأكيد الحجز.', 'error');
      void loadAvailability(selectedService.id, selectedDate);
    } finally {
      setBookingBusy(false);
    }
  };

  const handleCancel = async (id: string) => {
    try {
      await api(`/api/appointments/${id}/cancel`, { method: 'POST' });
      onToast('تم إلغاء الموعد بنجاح.', 'success');
      void loadMyAppointments();
      if (selectedService && selectedDate) {
        void loadAvailability(selectedService.id, selectedDate);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر إلغاء الموعد.', 'error');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewApt) return;
    try {
      await api(`/api/appointments/${reviewApt.id}/review`, {
        method: 'POST',
        body: JSON.stringify({ rating: reviewRating, review: reviewText }),
      });
      setReviewApt(null);
      setReviewText('');
      onToast('شكراً لتقييمك! تم الحفظ بنجاح.', 'success');
      void loadMyAppointments();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر إرسال التقييم.', 'error');
    }
  };

  const activeServices = services.filter((s) => {
    if (!s.active) return false;
    if (showFavoritesOnly && !user.favoriteServiceIds.includes(s.id)) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-6 animate-fade-rise">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display-ar text-3xl font-bold">حجز موعد</h1>
          <p className="text-sm text-[#5c5a55] dark:text-[#b2b7c3]">
            موقع الحلاق الحالي: <strong className="text-[#8a6a1e] dark:text-[#e0be6d]">{locationFull(barberProfile.currentLocation)}</strong>
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-black/5 dark:bg-white/[0.06]">
          <button
            type="button"
            onClick={() => setTab('new')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap ${
              tab === 'new'
                ? 'bg-[#c9a24b] text-[#0a0a0c]'
                : 'text-[#5c5a55] dark:text-[#d5d9e2]'
            }`}
          >
            حجز جديد
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('mine');
              void loadMyAppointments();
            }}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap ${
              tab === 'mine'
                ? 'bg-[#c9a24b] text-[#0a0a0c]'
                : 'text-[#5c5a55] dark:text-[#d5d9e2]'
            }`}
          >
            مواعيدي ({appointments.length})
          </button>
        </div>
      </div>

      {tab === 'new' && (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Step 1: Services */}
          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute right-3.5 top-3 h-4 w-4 text-black/40 dark:text-white/40" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ابحث عن خدمة حلاقة..."
                  className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#141418] pr-10 pl-4 py-2.5 text-sm focus:border-[#c9a24b] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowFavoritesOnly((v) => !v)}
                className={`min-h-[42px] px-3.5 rounded-xl border flex items-center gap-1.5 text-xs font-medium whitespace-nowrap transition ${
                  showFavoritesOnly
                    ? 'border-[#c9a24b] bg-[#c9a24b]/15 text-[#8a6a1e] dark:text-[#e0be6d]'
                    : 'border-black/15 dark:border-white/15 text-[#5c5a55] dark:text-[#b2b7c3]'
                }`}
              >
                <Heart className={`h-4 w-4 ${showFavoritesOnly ? 'fill-current' : ''}`} />
                المفضلة
              </button>
            </div>

            {activeServices.length === 0 ? (
              <EmptyState
                icon={<Scissors className="h-8 w-8" />}
                title="لا توجد خدمات مطابقة"
                description="جرّب مسح نص البحث أو عرض جميع الخدمات المتاحة."
              />
            ) : (
              <div className="space-y-3">
                {activeServices.map((srv) => {
                  const selected = selectedService?.id === srv.id;
                  const fav = user.favoriteServiceIds.includes(srv.id);
                  return (
                    <div
                      key={srv.id}
                      onClick={() => setSelectedService(srv)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setSelectedService(srv);
                      }}
                      className={`rounded-2xl border overflow-hidden transition cursor-pointer flex items-stretch ${
                        selected
                          ? 'border-[#c9a24b] bg-[#c9a24b]/[0.08]'
                          : 'surface-card hover:border-[#c9a24b]/45'
                      }`}
                    >
                      <SafeImage
                        src={srv.imageUrl}
                        alt={srv.name}
                        className="w-24 sm:w-28 object-cover shrink-0"
                        fallbackLabel={srv.name}
                      />
                      <div className="flex-1 p-4 flex flex-col justify-between min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm sm:text-base font-bold truncate">{srv.name}</h3>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void toggleFav(srv.id);
                            }}
                            aria-label="إضافة للمفضلة"
                            className="p-1.5 rounded-lg text-[#b2b7c3] hover:text-[#e0be6d]"
                          >
                            <Heart className={`h-4 w-4 ${fav ? 'fill-[#c9a24b] text-[#c9a24b]' : ''}`} />
                          </button>
                        </div>
                        <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3] line-clamp-2 mt-1">
                          {srv.description}
                        </p>
                        <div className="mt-3 flex items-center gap-3 text-xs tabular-nums">
                          <span className="font-bold text-[#8a6a1e] dark:text-[#e0be6d]">
                            {formatPrice(srv.price, settings.currency)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#5c5a55] dark:text-[#b2b7c3]">
                            {srv.durationMinutes} دقيقة
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Step 2 & 3: 7-Day Calendar & Slots */}
          <div className="lg:col-span-6 space-y-5">
            {!selectedService ? (
              <EmptyState
                icon={<Calendar className="h-8 w-8" />}
                title="اختر خدمة الحلاقة أولاً"
                description="بعد اختيار الخدمة ستظهر لك الأيام السبعة القادمة والأوقات المتاحة بدقة."
              />
            ) : (
              <div className="rounded-3xl surface-card border p-5 space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3]">الخدمة المختارة</p>
                    <h3 className="text-lg font-bold">{selectedService.name}</h3>
                  </div>
                  <div className="text-left tabular-nums">
                    {activePromo ? (
                      <>
                        <p className="text-xs line-through text-[#8c92a0]">
                          {formatPrice(selectedService.price, settings.currency)}
                        </p>
                        <p className="text-base font-bold text-[#8a6a1e] dark:text-[#e0be6d]">
                          {formatPrice(
                            Math.round(selectedService.price * (1 - activePromo.discountPercent / 100)),
                            settings.currency
                          )}
                        </p>
                      </>
                    ) : (
                      <p className="text-base font-bold text-[#8a6a1e] dark:text-[#e0be6d]">
                        {formatPrice(selectedService.price, settings.currency)}
                      </p>
                    )}
                    <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3]">
                      {selectedService.durationMinutes} دقيقة
                    </p>
                  </div>
                </div>

                {activePromo && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-xl px-3.5 py-2">
                    عرض مطبّق تلقائياً: {activePromo.title} (خصم {activePromo.discountPercent}%)
                  </p>
                )}

                {/* Rolling 7 Calendar Days */}
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#5c5a55] dark:text-[#b2b7c3]">
                    اختر اليوم (الأيام السبعة القادمة)
                  </p>
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                    {dates.map((d) => {
                      const active = selectedDate === d.date;
                      const dayNum = d.date.slice(8, 10);
                      return (
                        <button
                          key={d.date}
                          type="button"
                          disabled={!d.enabled}
                          onClick={() => setSelectedDate(d.date)}
                          className={`min-w-[74px] min-h-[70px] rounded-2xl border px-3 py-2 flex flex-col items-center justify-center gap-0.5 transition shrink-0 ${
                            active
                              ? 'border-[#c9a24b] bg-[#c9a24b] text-[#0a0a0c] font-bold'
                              : d.enabled
                              ? 'border-black/15 dark:border-white/15 hover:border-[#c9a24b]/60'
                              : 'border-black/5 dark:border-white/5 opacity-40 cursor-not-allowed'
                          }`}
                        >
                          <span className="text-[11px]">{d.isToday ? 'اليوم' : d.dayLabel}</span>
                          <span className="text-lg font-bold tabular-nums">{dayNum}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Available Time Slots */}
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#5c5a55] dark:text-[#b2b7c3]">
                    الأوقات المتاحة
                  </p>
                  {loadingSlots ? (
                    <p className="text-sm text-[#5c5a55] dark:text-[#b2b7c3] py-6 text-center">
                      جارٍ فحص التوفر من الخادم...
                    </p>
                  ) : slots.filter((s) => s.available).length === 0 ? (
                    <p className="text-sm text-[#5c5a55] dark:text-[#b2b7c3] py-6 text-center rounded-xl bg-black/[0.03] dark:bg-white/[0.03]">
                      لا توجد أوقات متاحة في هذا اليوم. يرجى اختيار يوم آخر.
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-60 overflow-y-auto pl-1">
                      {slots
                        .filter((s) => s.available)
                        .map((slot) => {
                          const active = selectedTime === slot.startTime;
                          return (
                            <button
                              key={slot.startTime}
                              type="button"
                              onClick={() => setSelectedTime(slot.startTime)}
                              className={`min-h-[42px] rounded-xl border text-xs font-bold tabular-nums transition ${
                                active
                                  ? 'border-[#c9a24b] bg-[#c9a24b] text-[#0a0a0c]'
                                  : 'border-black/15 dark:border-white/15 hover:border-[#c9a24b]/60'
                              }`}
                            >
                              {formatTime12Ar(slot.startTime)}
                            </button>
                          );
                        })}
                    </div>
                  )}
                </div>

                {selectedTime && (
                  <div className="space-y-3 pt-2 border-t border-black/10 dark:border-white/10">
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="ملاحظة إضافية للحلاق (اختياري)..."
                      className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#19191f] px-4 py-2.5 text-sm focus:border-[#c9a24b] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={bookingBusy}
                      onClick={() => void handleBook()}
                      className="w-full min-h-[50px] rounded-xl bg-gradient-to-l from-[#e0be6d] to-[#b18b38] text-[#0a0a0c] font-bold text-sm disabled:opacity-60 transition"
                    >
                      {bookingBusy
                        ? 'جارٍ تثبيت الحجز...'
                        : `تأكيد الحجز · ${formatTime12Ar(selectedTime)}`}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'mine' && (
        <div className="space-y-3">
          {loadingApts ? (
            <p className="text-sm text-center py-8 text-[#5c5a55] dark:text-[#b2b7c3]">
              جارٍ تحميل مواعيدك...
            </p>
          ) : appointments.length === 0 ? (
            <EmptyState
              icon={<Calendar className="h-8 w-8" />}
              title="لا توجد مواعيد حتى الآن"
              description="اختر الخدمة المناسبة واحجز أول موعد لك خلال ثوانٍ."
              action={
                <button
                  type="button"
                  onClick={() => setTab('new')}
                  className="px-5 py-2.5 rounded-xl bg-[#c9a24b] text-[#0a0a0c] text-sm font-bold"
                >
                  حجز موعد جديد
                </button>
              }
            />
          ) : (
            appointments.map((apt) => (
              <div
                key={apt.id}
                className="rounded-2xl surface-card border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`font-bold ${STATUS_TEXT_CLASS[apt.status]}`}>
                      {STATUS_LABELS[apt.status]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#5c5a55] dark:text-[#b2b7c3] tabular-nums">
                      {formatDateAr(apt.date)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#5c5a55] dark:text-[#b2b7c3] tabular-nums">
                      {formatTime12Ar(apt.startTime)} - {formatTime12Ar(apt.endTime)}
                    </span>
                  </div>
                  <h3 className="text-base font-bold">{apt.serviceName}</h3>
                  <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3] tabular-nums">
                    {formatPrice(apt.finalPrice, settings.currency)} · {apt.durationMinutes} دقيقة · {locationShort(apt.location)}
                  </p>
                  {apt.rating && (
                    <div className="flex items-center gap-1 pt-1 text-[#c9a24b] text-xs">
                      {Array.from({ length: apt.rating }).map((_, i) => (
                        <Star key={i} className="h-3.5 w-3.5 fill-current" />
                      ))}
                      {apt.review && (
                        <span className="mr-2 text-[#5c5a55] dark:text-[#b2b7c3]">{apt.review}</span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {(apt.status === 'pending' || apt.status === 'confirmed') && (
                    <button
                      type="button"
                      onClick={() => void handleCancel(apt.id)}
                      className="min-h-[40px] px-4 py-2 rounded-xl border border-rose-500/40 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                    >
                      إلغاء الموعد
                    </button>
                  )}
                  {apt.status === 'completed' && !apt.rating && (
                    <button
                      type="button"
                      onClick={() => {
                        setReviewApt(apt);
                        setReviewRating(5);
                        setReviewText('');
                      }}
                      className="min-h-[40px] px-4 py-2 rounded-xl border border-[#c9a24b]/45 text-xs font-bold text-[#8a6a1e] dark:text-[#e0be6d] hover:bg-[#c9a24b]/10"
                    >
                      تقييم التجربة
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Confirmation Summary Modal */}
      <ModalSheet
        open={Boolean(confirmedApt)}
        title="تأكيد الحجز"
        onClose={() => setConfirmedApt(null)}
      >
        {confirmedApt && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 text-emerald-600 dark:text-emerald-400">
              <div className="h-10 w-10 rounded-full bg-emerald-500/15 flex items-center justify-center">
                <Check className="h-5 w-5" />
              </div>
              <p className="text-sm font-bold">تم تسجيل موعدك بنجاح</p>
            </div>
            <dl className="space-y-2.5 text-sm border-y border-black/10 dark:border-white/10 py-4">
              <div className="flex justify-between">
                <dt className="text-[#5c5a55] dark:text-[#b2b7c3]">الاسم</dt>
                <dd className="font-bold">{confirmedApt.customerName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#5c5a55] dark:text-[#b2b7c3]">الخدمة</dt>
                <dd className="font-bold">{confirmedApt.serviceName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#5c5a55] dark:text-[#b2b7c3]">السعر</dt>
                <dd className="font-bold tabular-nums">
                  {formatPrice(confirmedApt.finalPrice, settings.currency)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#5c5a55] dark:text-[#b2b7c3]">التاريخ</dt>
                <dd className="font-bold tabular-nums">{formatDateAr(confirmedApt.date)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#5c5a55] dark:text-[#b2b7c3]">الوقت</dt>
                <dd className="font-bold tabular-nums">
                  {formatTime12Ar(confirmedApt.startTime)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#5c5a55] dark:text-[#b2b7c3]">الحالة</dt>
                <dd className="font-bold text-amber-600 dark:text-amber-400">
                  {STATUS_LABELS[confirmedApt.status]}
                </dd>
              </div>
            </dl>
            <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3]">
              ملاحظة: تُضاف نقاط الولاء لحسابك تلقائياً بعد إتمام الموعد من قِبل الحلاق.
            </p>
            <button
              type="button"
              onClick={() => {
                setConfirmedApt(null);
                setTab('mine');
              }}
              className="w-full min-h-[46px] rounded-xl bg-[#c9a24b] text-[#0a0a0c] font-bold text-sm"
            >
              عرض مواعيدي
            </button>
          </div>
        )}
      </ModalSheet>

      {/* Review Modal */}
      <ModalSheet
        open={Boolean(reviewApt)}
        title="تقييم تجربة الحلاقة"
        onClose={() => setReviewApt(null)}
      >
        <form onSubmit={handleSubmitReview} className="space-y-4">
          <div className="flex items-center justify-center gap-2 py-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setReviewRating(n)}
                className="p-2"
                aria-label={`${n} نجوم`}
              >
                <Star
                  className={`h-8 w-8 transition ${
                    n <= reviewRating ? 'fill-[#c9a24b] text-[#c9a24b]' : 'text-black/20 dark:text-white/20'
                  }`}
                />
              </button>
            ))}
          </div>
          <textarea
            rows={3}
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            placeholder="شاركنا رأيك في الخدمة (اختياري)..."
            className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#19191f] p-3 text-sm focus:border-[#c9a24b] focus:outline-none"
          />
          <button
            type="submit"
            className="w-full min-h-[46px] rounded-xl bg-[#c9a24b] text-[#0a0a0c] font-bold text-sm"
          >
            إرسال التقييم
          </button>
        </form>
      </ModalSheet>
    </div>
  );
};

export const CustomerLoyaltyView: React.FC<{ user: SafeUser }> = ({ user }) => {
  const [card, setCard] = useState<LoyaltyCard | null>(null);
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [txs, setTxs] = useState<LoyaltyTransaction[]>([]);
  const [settings, setSettings] = useState({ loyaltyEnabled: true, loyaltyRequiredPoints: 4 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void api<{
      card: LoyaltyCard;
      rewards: Reward[];
      transactions: LoyaltyTransaction[];
      settings: { loyaltyEnabled: boolean; loyaltyRequiredPoints: number };
    }>('/api/loyalty/me')
      .then((res) => {
        setCard(res.card);
        setRewards(res.rewards);
        setTxs(res.transactions);
        setSettings(res.settings);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <p className="py-12 text-center text-sm text-[#5c5a55] dark:text-[#b2b7c3]">جارٍ تحميل بطاقة الولاء...</p>;
  }

  const earnedCount = rewards.filter((r) => r.status === 'earned').length;

  return (
    <div className="space-y-6 animate-fade-rise max-w-2xl">
      <div>
        <h1 className="font-display-ar text-3xl font-bold">بطاقة الحلاقة المجانية</h1>
        <p className="text-sm text-[#5c5a55] dark:text-[#b2b7c3]">
          تحصل على نقطة واحدة بعد كل موعد مكتمل. عند بلوغ {settings.loyaltyRequiredPoints} نقاط تحصل على حلاقة مجانية تلقائياً.
        </p>
      </div>

      <LoyaltyCardVisual
        customerName={user.fullName}
        points={card?.points || 0}
        requiredPoints={settings.loyaltyRequiredPoints}
        enabled={settings.loyaltyEnabled}
        earnedRewardsCount={earnedCount}
      />

      {/* Rewards */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold">مكافآتي</h2>
        {rewards.length === 0 ? (
          <EmptyState
            icon={<Award className="h-7 w-7" />}
            title="لا توجد مكافآت مستحقة بعد"
            description="أكمل مواعيد الحلاقة الخاصة بك لتظهر مكافآتك المجانية هنا."
          />
        ) : (
          <div className="space-y-2">
            {rewards.map((r) => (
              <div
                key={r.id}
                className="rounded-2xl surface-card border p-4 flex items-center justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-bold">{r.title}</p>
                  <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3] tabular-nums">
                    تاريخ الاستحقاق: {formatDateTimeAr(r.earnedAt)}
                  </p>
                </div>
                <span
                  className={`text-xs font-bold ${
                    r.status === 'earned'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-[#8c92a0]'
                  }`}
                >
                  {r.status === 'earned' ? 'جاهزة للاستخدام' : 'تم الاستبدال'}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Transactions */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold">سجل النقاط</h2>
        {txs.length === 0 ? (
          <p className="text-sm text-[#5c5a55] dark:text-[#b2b7c3]">
            لا توجد حركات نقاط مسجلة حتى الآن.
          </p>
        ) : (
          <div className="divide-y divide-black/10 dark:divide-white/10 rounded-2xl surface-card border overflow-hidden">
            {txs.map((t) => (
              <div key={t.id} className="p-4 flex items-center justify-between gap-4 text-sm">
                <div>
                  <p className="font-medium">{t.reason}</p>
                  <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3] tabular-nums">
                    {formatDateTimeAr(t.createdAt)} · {t.actorName}
                  </p>
                </div>
                <span
                  className={`font-bold tabular-nums shrink-0 ${
                    t.delta > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {t.delta > 0 ? `+${t.delta}` : t.delta}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export const CustomerOffersView: React.FC<{ services: Service[] }> = ({ services }) => {
  const [offers, setOffers] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void api<{ promotions: Promotion[] }>('/api/promotions')
      .then((res) => setOffers(res.promotions))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6 animate-fade-rise">
      <div>
        <h1 className="font-display-ar text-3xl font-bold">العروض والخصومات</h1>
        <p className="text-sm text-[#5c5a55] dark:text-[#b2b7c3]">
          تُطبَّق العروض السارية تلقائياً عند حجز المواعيد المشمولة.
        </p>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-[#5c5a55] dark:text-[#b2b7c3]">جارٍ تحميل العروض...</p>
      ) : offers.length === 0 ? (
        <EmptyState
          icon={<Tag className="h-8 w-8" />}
          title="لا توجد عروض فعّالة حالياً"
          description="سيصلك إشعار فوري فور نشر الحلاق أي عرض أو خصم جديد."
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {offers.map((o) => {
            const targetNames =
              o.serviceIds.length === 0
                ? 'جميع الخدمات'
                : o.serviceIds
                    .map((id) => services.find((s) => s.id === id)?.name)
                    .filter(Boolean)
                    .join('، ');
            return (
              <div key={o.id} className="rounded-3xl surface-card border overflow-hidden flex flex-col">
                {o.imageUrl && (
                  <SafeImage
                    src={o.imageUrl}
                    alt={o.title}
                    className="h-44 w-full object-cover"
                    fallbackLabel={o.title}
                  />
                )}
                <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold text-[#8a6a1e] dark:text-[#e0be6d] tabular-nums">
                      خصم {o.discountPercent}% · {targetNames}
                    </p>
                    <h3 className="text-lg font-bold">{o.title}</h3>
                    <p className="text-sm text-[#5c5a55] dark:text-[#b2b7c3]">{o.description}</p>
                  </div>
                  <p className="pt-3 text-xs text-[#5c5a55] dark:text-[#8c92a0] tabular-nums border-t border-black/10 dark:border-white/10">
                    صالح من {formatDateAr(o.startDate)} حتى {formatDateAr(o.endDate)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const CustomerPostsView: React.FC<{
  user: SafeUser;
  onToast: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}> = ({ user, onToast }) => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  const loadPosts = useCallback(async () => {
    try {
      const res = await api<{ posts: Post[] }>('/api/posts');
      setPosts(res.posts);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  const toggleLike = async (postId: string) => {
    try {
      const res = await api<{ post: Post }>(`/api/posts/${postId}/like`, { method: 'POST' });
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر تسجيل الإعجاب.', 'error');
    }
  };

  const addComment = async (postId: string) => {
    const content = (commentDrafts[postId] || '').trim();
    if (!content) return;
    try {
      await api(`/api/posts/${postId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content }),
      });
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
      void loadPosts();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر إرسال التعليق.', 'error');
    }
  };

  const deleteComment = async (postId: string, commentId: string) => {
    try {
      await api(`/api/posts/${postId}/comments/${commentId}`, { method: 'DELETE' });
      void loadPosts();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر حذف التعليق.', 'error');
    }
  };

  return (
    <div className="space-y-6 animate-fade-rise max-w-2xl">
      <div>
        <h1 className="font-display-ar text-3xl font-bold">المنشورات</h1>
        <p className="text-sm text-[#5c5a55] dark:text-[#b2b7c3]">
          أحدث الأعمال والصور والفيديوهات من الحلاق.
        </p>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-[#5c5a55] dark:text-[#b2b7c3]">جارٍ التحميل...</p>
      ) : posts.length === 0 ? (
        <EmptyState
          icon={<Newspaper className="h-8 w-8" />}
          title="لا توجد منشورات بعد"
          description="عند نشر الحلاق لأعمال جديدة ستظهر هنا مباشرة."
        />
      ) : (
        <div className="space-y-5">
          {posts.map((post) => {
            const liked = post.likes.includes(user.id);
            const safeVideo = sanitizeExternalUrl(post.videoUrl);
            return (
              <article key={post.id} className="rounded-3xl surface-card border overflow-hidden">
                <div className="p-4 flex items-center gap-3">
                  <SafeImage
                    src={post.authorAvatar}
                    alt={post.authorName}
                    className="h-10 w-10 rounded-full object-cover border border-[#c9a24b]/30"
                  />
                  <div>
                    <h3 className="text-sm font-bold">{post.authorName}</h3>
                    <p className="text-xs text-[#5c5a55] dark:text-[#8c92a0] tabular-nums">
                      {formatDateTimeAr(post.createdAt)}
                    </p>
                  </div>
                </div>

                {post.content && (
                  <p className="px-4 pb-3 text-sm leading-relaxed whitespace-pre-wrap">
                    {post.content}
                  </p>
                )}

                {post.images.length > 0 && (
                  <div className={`grid gap-1 ${post.images.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    {post.images.map((img, i) => (
                      <SafeImage
                        key={i}
                        src={img}
                        alt={`صورة ${i + 1}`}
                        className="w-full max-h-96 object-cover"
                      />
                    ))}
                  </div>
                )}

                {safeVideo && (
                  <div className="px-4 py-3">
                    <a
                      href={safeVideo}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-[#8a6a1e] dark:text-[#e0be6d] underline underline-offset-4"
                    >
                      مشاهدة الفيديو المرفق
                    </a>
                  </div>
                )}

                <div className="px-4 py-3 border-t border-black/10 dark:border-white/10 flex items-center gap-5 text-xs">
                  <button
                    type="button"
                    onClick={() => void toggleLike(post.id)}
                    className={`min-h-[36px] inline-flex items-center gap-1.5 font-bold transition ${
                      liked ? 'text-rose-500' : 'text-[#5c5a55] dark:text-[#b2b7c3] hover:text-rose-500'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} />
                    <span className="tabular-nums">{post.likes.length}</span>
                  </button>
                  <span className="text-[#5c5a55] dark:text-[#b2b7c3] tabular-nums">
                    {post.comments.length} تعليق
                  </span>
                </div>

                <div className="px-4 pb-4 space-y-2.5">
                  {post.comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl bg-black/[0.03] dark:bg-white/[0.04] px-3 py-2 text-xs flex items-start justify-between gap-2"
                    >
                      <div>
                        <span className="font-bold">
                          {c.userName}
                          {c.userRole === 'barber' ? ' · الحلاق' : ''}
                        </span>
                        <p className="mt-0.5 text-[#3c3a36] dark:text-[#d5d9e2]">{c.content}</p>
                      </div>
                      {(c.userId === user.id || user.role === 'barber') && (
                        <button
                          type="button"
                          onClick={() => void deleteComment(post.id, c.id)}
                          aria-label="حذف التعليق"
                          className="text-black/40 dark:text-white/40 hover:text-rose-500 p-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={commentDrafts[post.id] || ''}
                      onChange={(e) =>
                        setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void addComment(post.id);
                        }
                      }}
                      placeholder="اكتب تعليقاً..."
                      className="flex-1 rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#19191f] px-3.5 py-2 text-xs focus:border-[#c9a24b] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void addComment(post.id)}
                      className="min-h-[36px] px-3.5 rounded-xl bg-[#c9a24b] text-[#0a0a0c] text-xs font-bold"
                    >
                      إرسال
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const CustomerMessagesView: React.FC<{
  barberProfile: BarberProfile;
  onToast: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}> = ({ barberProfile, onToast }) => {
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const loadMessages = useCallback(async () => {
    try {
      const res = await api<{ conversationId: string; messages: Message[] }>(
        '/api/conversations/mine/messages'
      );
      setConversationId(res.conversationId);
      setMessages(res.messages);
    } catch {
      // ignore transient poll errors
    }
  }, []);

  useEffect(() => {
    void loadMessages();
    const timer = setInterval(() => void loadMessages(), 4000);
    return () => clearInterval(timer);
  }, [loadMessages]);

  const sendMessage = async (imageUrl?: string | null) => {
    if (!conversationId) return;
    if (!text.trim() && !imageUrl) return;
    setSending(true);
    try {
      await api(`/api/conversations/${conversationId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ text, imageUrl }),
      });
      setText('');
      await loadMessages();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر إرسال الرسالة.', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadImageFile(file);
      await sendMessage(url);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر إرفاق الصورة.', 'error');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-4 animate-fade-rise max-w-2xl">
      <div className="flex items-center gap-3">
        <SafeImage
          src={barberProfile.avatarUrl}
          alt={barberProfile.displayName}
          className="h-11 w-11 rounded-full object-cover border border-[#c9a24b]/40"
        />
        <div>
          <h1 className="font-display-ar text-2xl font-bold">{barberProfile.displayName}</h1>
          <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3]">محادثة خاصة وآمنة</p>
        </div>
      </div>

      <div className="rounded-3xl surface-card border flex flex-col h-[60vh] min-h-[420px] overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 ? (
            <div className="h-full flex items-center justify-center text-center text-sm text-[#5c5a55] dark:text-[#8c92a0] px-6">
              ابدأ محادثتك الخاصة مع الحلاق للاستفسار عن أي قصة أو موعد.
            </div>
          ) : (
            messages.map((m) => {
              const mine = m.senderRole === 'customer';
              return (
                <div key={m.id} className={`flex ${mine ? 'justify-start' : 'justify-end'}`}>
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm space-y-1.5 ${
                      mine
                        ? 'bg-[#c9a24b] text-[#0a0a0c] rounded-br-sm'
                        : 'bg-black/5 dark:bg-white/10 text-[#181715] dark:text-[#f2efe8] rounded-bl-sm'
                    }`}
                  >
                    {m.imageUrl && (
                      <SafeImage
                        src={m.imageUrl}
                        alt="مرفق"
                        className="max-h-60 rounded-xl object-cover"
                      />
                    )}
                    {m.text && <p className="whitespace-pre-wrap">{m.text}</p>}
                    <p
                      className={`text-[10px] tabular-nums ${
                        mine ? 'text-black/65' : 'text-black/50 dark:text-white/50'
                      }`}
                    >
                      {formatDateTimeAr(m.createdAt)} {mine ? (m.readByBarber ? '· مقروءة' : '· أُرسلت') : ''}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="p-3 border-t border-black/10 dark:border-white/10 flex items-center gap-2">
          <label
            aria-label="إرفاق صورة"
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-black/15 dark:border-white/15 cursor-pointer hover:border-[#c9a24b]"
          >
            <ImageIcon className="h-4 w-4" />
            <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void handleImagePick(e)} />
          </label>
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendMessage();
              }
            }}
            placeholder="اكتب رسالتك..."
            className="flex-1 min-h-[42px] rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#19191f] px-4 text-sm focus:border-[#c9a24b] focus:outline-none"
          />
          <button
            type="button"
            disabled={sending}
            onClick={() => void sendMessage()}
            aria-label="إرسال"
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-[#c9a24b] text-[#0a0a0c] disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export const CustomerBarberInfoView: React.FC<{
  barberProfile: BarberProfile;
  workingHours: WorkingDay[];
  settings: AppSettings;
  userLocation: 'homs' | 'qadmus' | null;
}> = ({ barberProfile, workingHours, settings, userLocation }) => {
  const [mapBranch, setMapBranch] = useState<'homs' | 'qadmus'>(
    userLocation || barberProfile.currentLocation
  );
  const tel = formatPhoneForTel(barberProfile.publicPhone || '');

  return (
    <div className="space-y-6 animate-fade-rise">
      <div className="rounded-3xl surface-card border p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5">
        <SafeImage
          src={barberProfile.avatarUrl}
          alt={barberProfile.displayName}
          className="h-24 w-24 rounded-2xl object-cover border border-[#c9a24b]/35 shrink-0"
        />
        <div className="space-y-2 flex-1">
          <h1 className="font-display-ar text-3xl font-bold gold-shimmer-text">
            {barberProfile.displayName}
          </h1>
          <p className="text-sm text-[#5c5a55] dark:text-[#b2b7c3] leading-relaxed">
            {barberProfile.bio}
          </p>
          <p className="text-xs text-[#8a6a1e] dark:text-[#e0be6d]">
            الموقع الحالي: {locationFull(barberProfile.currentLocation)}
          </p>
        </div>
        {tel && (
          <a
            href={`tel:${tel}`}
            className="min-h-[46px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#e0be6d] to-[#b18b38] px-5 py-2.5 text-sm font-bold text-[#0a0a0c] whitespace-nowrap"
          >
            <Phone className="h-4 w-4" />
            اتصل بالحلاق
          </a>
        )}
      </div>

      {/* Working Hours & Cancellation Policy */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-3xl surface-card border p-5 space-y-3">
          <div className="flex items-center gap-2 font-bold text-base">
            <Clock className="h-4 w-4 text-[#c9a24b]" />
            <span>أوقات الدوام</span>
          </div>
          <div className="divide-y divide-black/10 dark:divide-white/10 text-sm">
            {workingHours.map((day) => (
              <div key={day.dayOfWeek} className="py-2.5 flex items-center justify-between gap-4">
                <span className="font-medium">{day.dayLabel}</span>
                {day.enabled ? (
                  <span className="text-xs tabular-nums text-[#5c5a55] dark:text-[#d5d9e2]">
                    {formatTime12Ar(day.openTime)} – {formatTime12Ar(day.closeTime)}
                  </span>
                ) : (
                  <span className="text-xs text-rose-600 dark:text-rose-400">عطلة</span>
                )}
              </div>
            ))}
          </div>
          <p className="pt-2 text-xs text-[#5c5a55] dark:text-[#8c92a0]">
            سياسة الإلغاء: يمكن للعميل إلغاء الموعد قبل {settings.cancellationHoursLimit} ساعة على الأقل من وقت الحجز.
          </p>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMapBranch('homs')}
              className={`min-h-[42px] flex-1 rounded-xl border text-sm font-bold transition ${
                mapBranch === 'homs'
                  ? 'border-[#c9a24b] bg-[#c9a24b] text-[#0a0a0c]'
                  : 'border-black/15 dark:border-white/15'
              }`}
            >
              موقع حمص
            </button>
            <button
              type="button"
              onClick={() => setMapBranch('qadmus')}
              className={`min-h-[42px] flex-1 rounded-xl border text-sm font-bold transition ${
                mapBranch === 'qadmus'
                  ? 'border-[#c9a24b] bg-[#c9a24b] text-[#0a0a0c]'
                  : 'border-black/15 dark:border-white/15'
              }`}
            >
              موقع القدموس
            </button>
          </div>
          <BranchMapCard barberProfile={barberProfile} selectedLocation={mapBranch} />
        </div>
      </div>
    </div>
  );
};

export const CustomerProfileView: React.FC<{
  user: SafeUser;
  barberProfile: BarberProfile;
  onUserUpdate: (u: SafeUser) => void;
  onLogout: () => void;
  onToast: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}> = ({ user, barberProfile, onUserUpdate, onLogout, onToast }) => {
  const [firstName, setFirstName] = useState(user.firstName);
  const [fatherName, setFatherName] = useState(user.fatherName);
  const [lastName, setLastName] = useState(user.lastName);
  const [username, setUsername] = useState(user.username);
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api<{ user: SafeUser }>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ firstName, fatherName, lastName, username }),
      });
      onUserUpdate(res.user);
      onToast('تم تحديث بيانات حسابك.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر التحديث.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const changeLocation = async (loc: 'homs' | 'qadmus') => {
    try {
      const res = await api<{ user: SafeUser }>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ location: loc }),
      });
      onUserUpdate(res.user);
      onToast(`تم تحديث موقعك إلى ${locationShort(loc)}.`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر تغيير الموقع.', 'error');
    }
  };

  const handleAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadImageFile(file);
      const res = await api<{ user: SafeUser }>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ avatarUrl: url }),
      });
      onUserUpdate(res.user);
      onToast('تم تحديث الصورة الشخصية.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر رفع الصورة.', 'error');
    }
    e.target.value = '';
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api<{ user: SafeUser }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      onUserUpdate(res.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onToast('تم تغيير كلمة المرور بنجاح.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر تغيير كلمة المرور.', 'error');
    }
  };

  const togglePref = async (key: keyof SafeUser['notificationPrefs']) => {
    const next = { ...user.notificationPrefs, [key]: !user.notificationPrefs[key] };
    try {
      const res = await api<{ user: SafeUser }>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ notificationPrefs: next }),
      });
      onUserUpdate(res.user);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر حفظ الإعداد.', 'error');
    }
  };

  const detectGps = () => {
    if (!navigator.geolocation) {
      onToast('المتصفح لا يدعم GPS.', 'info');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nearest = detectNearestLocation(
          pos.coords.latitude,
          pos.coords.longitude,
          barberProfile.locations.homs,
          barberProfile.locations.qadmus
        );
        void changeLocation(nearest);
      },
      () => onToast('تم رفض إذن الموقع، يمكنك الاختيار يدوياً.', 'info')
    );
  };

  const inputCls =
    'w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#19191f] px-4 py-2.5 text-sm focus:border-[#c9a24b] focus:outline-none';

  const prefLabels: Array<{ key: keyof SafeUser['notificationPrefs']; label: string }> = [
    { key: 'locationChanges', label: 'تغيير موقع الحلاق' },
    { key: 'appointments', label: 'تحديثات وتذكيرات المواعيد' },
    { key: 'promotions', label: 'العروض والخصومات الجديدة' },
    { key: 'posts', label: 'المنشورات الجديدة' },
    { key: 'messages', label: 'الرسائل الخاصة' },
    { key: 'loyalty', label: 'نقاط ومكافآت الولاء' },
  ];

  return (
    <div className="space-y-6 animate-fade-rise max-w-3xl">
      <div className="rounded-3xl surface-card border p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="relative">
            <SafeImage
              src={user.avatarUrl}
              alt={user.fullName}
              className="h-20 w-20 rounded-2xl object-cover border border-[#c9a24b]/35"
            />
            <label
              aria-label="تغيير الصورة"
              className="absolute -bottom-1 -left-1 h-8 w-8 rounded-full bg-[#c9a24b] text-[#0a0a0c] flex items-center justify-center cursor-pointer shadow"
            >
              <Camera className="h-4 w-4" />
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void handleAvatar(e)} />
            </label>
          </div>
          <div>
            <h1 className="font-display-ar text-2xl font-bold">{user.fullName}</h1>
            <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3]">@{user.username}</p>
            <p className="text-xs text-[#8a6a1e] dark:text-[#e0be6d] mt-1">
              الموقع المختار: {locationFull(user.location)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onLogout}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-rose-500/40 text-xs font-bold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5 hover:bg-rose-500/10"
          >
            <LogOut className="h-4 w-4" />
            خروج
          </button>
        </div>
      </div>

      {/* Location selector */}
      <div className="rounded-3xl surface-card border p-5 space-y-3">
        <h2 className="text-base font-bold">موقعي الحالي</h2>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => void changeLocation('qadmus')}
            className={`min-h-[48px] rounded-xl border text-sm font-bold transition ${
              user.location === 'qadmus'
                ? 'border-[#c9a24b] bg-[#c9a24b] text-[#0a0a0c]'
                : 'border-black/15 dark:border-white/15'
            }`}
          >
            أنا في القدموس
          </button>
          <button
            type="button"
            onClick={() => void changeLocation('homs')}
            className={`min-h-[48px] rounded-xl border text-sm font-bold transition ${
              user.location === 'homs'
                ? 'border-[#c9a24b] bg-[#c9a24b] text-[#0a0a0c]'
                : 'border-black/15 dark:border-white/15'
            }`}
          >
            أنا في حمص
          </button>
        </div>
        <button
          type="button"
          onClick={detectGps}
          className="text-xs text-[#8a6a1e] dark:text-[#e0be6d] inline-flex items-center gap-1.5 hover:underline"
        >
          <Navigation className="h-3.5 w-3.5" />
          تحديد أقرب موقع تلقائياً عبر GPS
        </button>
      </div>

      {/* Edit Profile */}
      <form onSubmit={saveProfile} className="rounded-3xl surface-card border p-5 space-y-4">
        <h2 className="text-base font-bold">تعديل بيانات الحساب</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="الاسم الأول" className={inputCls} />
          <input value={fatherName} onChange={(e) => setFatherName(e.target.value)} placeholder="اسم الأب" className={inputCls} />
          <input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="الكنية" className={inputCls} />
        </div>
        <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="اسم المستخدم" className={inputCls} />
        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] px-6 rounded-xl bg-[#c9a24b] text-[#0a0a0c] text-sm font-bold disabled:opacity-60"
        >
          {saving ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}
        </button>
      </form>

      {/* Notification Preferences */}
      <div className="rounded-3xl surface-card border p-5 space-y-3">
        <h2 className="text-base font-bold">تفضيلات الإشعارات</h2>
        <div className="divide-y divide-black/10 dark:divide-white/10">
          {prefLabels.map((p) => (
            <label
              key={p.key}
              className="py-3 flex items-center justify-between gap-4 cursor-pointer text-sm"
            >
              <span>{p.label}</span>
              <input
                type="checkbox"
                checked={user.notificationPrefs[p.key]}
                onChange={() => void togglePref(p.key)}
                className="h-5 w-5 accent-[#c9a24b]"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Password */}
      <form onSubmit={handlePassword} className="rounded-3xl surface-card border p-5 space-y-3">
        <h2 className="text-base font-bold">تغيير كلمة المرور</h2>
        <input
          type="password"
          required
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          placeholder="كلمة المرور الحالية"
          className={inputCls}
        />
        <div className="grid sm:grid-cols-2 gap-3">
          <input
            type="password"
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="كلمة المرور الجديدة"
            className={inputCls}
          />
          <input
            type="password"
            required
            minLength={6}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="تأكيد كلمة المرور الجديدة"
            className={inputCls}
          />
        </div>
        <button
          type="submit"
          className="min-h-[44px] px-6 rounded-xl border border-[#c9a24b]/45 text-sm font-bold text-[#8a6a1e] dark:text-[#e0be6d] hover:bg-[#c9a24b]/10"
        >
          تحديث كلمة المرور
        </button>
      </form>
    </div>
  );
};

export const NotificationsView: React.FC<{
  onCountChange: (count: number) => void;
}> = ({ onCountChange }) => {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await api<{ notifications: AppNotification[]; unreadCount: number }>(
        '/api/notifications'
      );
      setItems(res.notifications);
      onCountChange(res.unreadCount);
    } finally {
      setLoading(false);
    }
  }, [onCountChange]);

  useEffect(() => {
    void load();
  }, [load]);

  const markAll = async () => {
    await api('/api/notifications/read-all', { method: 'POST' });
    void load();
  };

  const markOne = async (id: string) => {
    await api(`/api/notifications/${id}/read`, { method: 'POST' });
    void load();
  };

  return (
    <div className="space-y-5 animate-fade-rise max-w-2xl">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display-ar text-3xl font-bold">الإشعارات</h1>
        {items.some((n) => !n.read) && (
          <button
            type="button"
            onClick={() => void markAll()}
            className="text-xs font-bold text-[#8a6a1e] dark:text-[#e0be6d] hover:underline"
          >
            تحديد الكل كمقروء
          </button>
        )}
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-[#5c5a55] dark:text-[#b2b7c3]">جارٍ التحميل...</p>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-8 w-8" />}
          title="لا توجد إشعارات"
          description="ستصلك هنا تنبيهات المواعيد وتغير موقع الحلاق والعروض والمكافآت."
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <div
              key={n.id}
              onClick={() => {
                if (!n.read) void markOne(n.id);
              }}
              className={`rounded-2xl border p-4 cursor-pointer transition ${
                n.read
                  ? 'surface-card opacity-80'
                  : 'border-[#c9a24b]/45 bg-[#c9a24b]/[0.08]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-sm font-bold">{n.title}</h3>
                <span className="text-[11px] text-[#5c5a55] dark:text-[#8c92a0] tabular-nums shrink-0">
                  {formatDateTimeAr(n.createdAt)}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#5c5a55] dark:text-[#d5d9e2] leading-relaxed">
                {n.body}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
