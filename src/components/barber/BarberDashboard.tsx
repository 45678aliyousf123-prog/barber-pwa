import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  BarChart3,
  Calendar,
  Camera,
  Check,
  Clock,
  Gift,
  Image as ImageIcon,
  LayoutDashboard,
  MapPin,
  MessageCircle,
  Newspaper,
  Pencil,
  Plus,
  Scissors,
  Send,
  Settings,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  AppSettings,
  Appointment,
  AppointmentStatus,
  BarberProfile,
  BlockedSlot,
  ConversationSummary,
  CustomerAdminRow,
  DashboardStats,
  LocationKey,
  LoyaltyCard,
  LoyaltyTransaction,
  Message,
  Post,
  Promotion,
  Reward,
  SafeUser,
  Service,
  WorkingDay,
} from '../../../shared/types';
import { api, uploadImageFile } from '../../lib/api';
import {
  formatDateAr,
  formatDateTimeAr,
  formatPrice,
  formatTime12Ar,
  locationShort,
  STATUS_LABELS,
  STATUS_TEXT_CLASS,
} from '../../lib/format';
import { BranchMapCard } from '../shared/MapAndCall';
import { EmptyState, ModalSheet, SafeImage } from '../ui/Primitives';

export type BarberTab =
  | 'overview'
  | 'appointments'
  | 'services'
  | 'customers'
  | 'loyalty'
  | 'promotions'
  | 'posts'
  | 'messages'
  | 'schedule'
  | 'profile';

export const BARBER_NAV_ITEMS: Array<{ key: BarberTab; label: string; icon: React.ReactNode }> = [
  { key: 'overview', label: 'الرئيسية', icon: <LayoutDashboard className="h-4 w-4" /> },
  { key: 'appointments', label: 'المواعيد', icon: <Calendar className="h-4 w-4" /> },
  { key: 'services', label: 'الخدمات', icon: <Scissors className="h-4 w-4" /> },
  { key: 'customers', label: 'العملاء', icon: <Users className="h-4 w-4" /> },
  { key: 'loyalty', label: 'الولاء', icon: <Gift className="h-4 w-4" /> },
  { key: 'promotions', label: 'العروض', icon: <Tag className="h-4 w-4" /> },
  { key: 'posts', label: 'المنشورات', icon: <Newspaper className="h-4 w-4" /> },
  { key: 'messages', label: 'الرسائل', icon: <MessageCircle className="h-4 w-4" /> },
  { key: 'schedule', label: 'الدوام والعطل', icon: <Clock className="h-4 w-4" /> },
  { key: 'profile', label: 'إعدادات الصالون', icon: <Settings className="h-4 w-4" /> },
];

export const BarberDashboard: React.FC<{
  tab: BarberTab;
  user: SafeUser;
  barberProfile: BarberProfile;
  settings: AppSettings;
  workingHours: WorkingDay[];
  services: Service[];
  onRefreshBootstrap: () => Promise<void>;
  onSelectTab: (t: BarberTab) => void;
  onToast: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}> = ({
  tab,
  barberProfile,
  settings,
  workingHours,
  services,
  onRefreshBootstrap,
  onSelectTab,
  onToast,
}) => {
  const [locBusy, setLocBusy] = useState(false);

  const switchLocation = async (loc: LocationKey) => {
    if (barberProfile.currentLocation === loc) return;
    setLocBusy(true);
    try {
      await api('/api/barber/location', {
        method: 'PATCH',
        body: JSON.stringify({ location: loc }),
      });
      await onRefreshBootstrap();
      onToast(`تم تحديث موقعك إلى ${locationShort(loc)} وإشعار العملاء.`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر تغيير الموقع.', 'error');
    } finally {
      setLocBusy(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-rise">
      {/* Prominent Top Location Switcher */}
      <section className="rounded-3xl border border-[#c9a24b]/35 bg-gradient-to-l from-[#181511] via-[#121216] to-[#0c0c10] p-4 sm:p-5 text-[#f2efe8]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs text-[#e0be6d]">التحكم السريع بموقعك الحالي</p>
            <h2 className="font-display-ar text-2xl font-bold">
              متواجد الآن في: {locationShort(barberProfile.currentLocation)}
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:min-w-[280px]">
            <button
              type="button"
              disabled={locBusy}
              onClick={() => void switchLocation('homs')}
              className={`min-h-[50px] rounded-2xl border text-base font-bold transition ${
                barberProfile.currentLocation === 'homs'
                  ? 'border-[#e0be6d] bg-gradient-to-l from-[#e0be6d] to-[#b18b38] text-[#0a0a0c]'
                  : 'border-white/20 bg-white/5 text-[#d5d9e2] hover:border-[#c9a24b]/60'
              }`}
            >
              حمص
            </button>
            <button
              type="button"
              disabled={locBusy}
              onClick={() => void switchLocation('qadmus')}
              className={`min-h-[50px] rounded-2xl border text-base font-bold transition ${
                barberProfile.currentLocation === 'qadmus'
                  ? 'border-[#e0be6d] bg-gradient-to-l from-[#e0be6d] to-[#b18b38] text-[#0a0a0c]'
                  : 'border-white/20 bg-white/5 text-[#d5d9e2] hover:border-[#c9a24b]/60'
              }`}
            >
              القدموس
            </button>
          </div>
        </div>
      </section>

      {tab === 'overview' && (
        <OverviewPanel
          settings={settings}
          onNavigate={onSelectTab}
          onToast={onToast}
        />
      )}
      {tab === 'appointments' && (
        <AppointmentsPanel settings={settings} onToast={onToast} />
      )}
      {tab === 'services' && (
        <ServicesPanel
          services={services}
          settings={settings}
          onChanged={onRefreshBootstrap}
          onToast={onToast}
        />
      )}
      {tab === 'customers' && <CustomersPanel onToast={onToast} />}
      {tab === 'loyalty' && (
        <LoyaltyPanel
          settings={settings}
          onSettingsChanged={onRefreshBootstrap}
          onToast={onToast}
        />
      )}
      {tab === 'promotions' && (
        <PromotionsPanel services={services} onToast={onToast} />
      )}
      {tab === 'posts' && <PostsPanel onToast={onToast} />}
      {tab === 'messages' && <BarberMessagesPanel onToast={onToast} />}
      {tab === 'schedule' && (
        <SchedulePanel
          workingHours={workingHours}
          settings={settings}
          onSaved={onRefreshBootstrap}
          onToast={onToast}
        />
      )}
      {tab === 'profile' && (
        <BarberProfilePanel
          barberProfile={barberProfile}
          onSaved={onRefreshBootstrap}
          onToast={onToast}
        />
      )}
    </div>
  );
};

// ============================================================
// OVERVIEW PANEL
// ============================================================
const OverviewPanel: React.FC<{
  settings: AppSettings;
  onNavigate: (t: BarberTab) => void;
  onToast: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}> = ({ settings, onNavigate, onToast }) => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [upcoming, setUpcoming] = useState<Appointment[]>([]);

  const load = useCallback(async () => {
    const [sRes, aRes] = await Promise.all([
      api<{ stats: DashboardStats }>('/api/barber/stats'),
      api<{ appointments: Appointment[] }>('/api/appointments'),
    ]);
    setStats(sRes.stats);
    setUpcoming(
      aRes.appointments
        .filter((a) => a.status === 'pending' || a.status === 'confirmed')
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))
        .slice(0, 6)
    );
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const updateStatus = async (id: string, status: AppointmentStatus) => {
    try {
      await api(`/api/appointments/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      onToast(
        status === 'completed' ? 'تم إتمام الموعد ومنح نقطة الولاء تلقائياً.' : 'تم تحديث الحالة.',
        'success'
      );
      void load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر التحديث.', 'error');
    }
  };

  if (!stats) {
    return <p className="py-10 text-center text-sm text-[#5c5a55] dark:text-[#b2b7c3]">جارٍ تحميل الإحصائيات...</p>;
  }

  const maxRev = Math.max(1, ...stats.monthlySeries.map((m) => m.revenue));

  const kpis = [
    { label: 'إجمالي العملاء', value: stats.totalCustomers },
    { label: 'مواعيد اليوم', value: stats.todayAppointments },
    { label: 'قيد الانتظار', value: stats.pendingAppointments },
    { label: 'المكتملة', value: stats.completedAppointments },
    { label: 'الملغاة', value: stats.cancelledAppointments },
    { label: 'إجمالي الإيرادات', value: formatPrice(stats.totalRevenue, settings.currency) },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-2xl surface-card border p-4 space-y-1">
            <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3]">{k.label}</p>
            <p className="text-xl font-bold tabular-nums text-[#8a6a1e] dark:text-[#e0be6d] truncate">
              {k.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Monthly Revenue Chart */}
        <div className="lg:col-span-7 rounded-3xl surface-card border p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold">
              <BarChart3 className="h-4 w-4 text-[#c9a24b]" />
              <span>الإيرادات الشهرية (آخر 6 أشهر)</span>
            </div>
            <span className="text-xs text-[#5c5a55] dark:text-[#b2b7c3] tabular-nums">
              هذا الشهر: {formatPrice(stats.monthlyRevenue, settings.currency)}
            </span>
          </div>
          <div className="flex items-end justify-between gap-3 h-44 pt-4">
            {stats.monthlySeries.map((m) => {
              const pct = Math.max(4, Math.round((m.revenue / maxRev) * 100));
              return (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <span className="text-[10px] tabular-nums text-[#5c5a55] dark:text-[#b2b7c3]">
                    {m.completed}
                  </span>
                  <div
                    className="w-full max-w-[42px] rounded-t-lg bg-gradient-to-t from-[#9f7b2d] to-[#e0be6d] transition-all"
                    style={{ height: `${m.revenue > 0 ? pct : 4}%`, opacity: m.revenue > 0 ? 1 : 0.25 }}
                    title={`${m.month}: ${formatPrice(m.revenue, settings.currency)}`}
                  />
                  <span className="text-[11px] tabular-nums text-[#5c5a55] dark:text-[#8c92a0]">
                    {m.month.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Popular Services */}
        <div className="lg:col-span-5 rounded-3xl surface-card border p-5 space-y-4">
          <h3 className="font-bold">الخدمات الأكثر طلباً</h3>
          {stats.popularServices.length === 0 ? (
            <p className="text-sm text-[#5c5a55] dark:text-[#8c92a0] py-6">
              ستظهر الإحصائيات تلقائياً بعد إتمام أول موعد.
            </p>
          ) : (
            <div className="divide-y divide-black/10 dark:divide-white/10">
              {stats.popularServices.map((s) => (
                <div key={s.serviceName} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium truncate">{s.serviceName}</span>
                  <span className="text-xs tabular-nums text-[#5c5a55] dark:text-[#d5d9e2] shrink-0">
                    {s.count} موعد · {formatPrice(s.revenue, settings.currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Upcoming Appointments */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-lg">المواعيد القادمة</h3>
          <button
            type="button"
            onClick={() => onNavigate('appointments')}
            className="text-xs font-bold text-[#8a6a1e] dark:text-[#e0be6d] hover:underline"
          >
            إدارة جميع المواعيد
          </button>
        </div>
        {upcoming.length === 0 ? (
          <EmptyState
            icon={<Calendar className="h-7 w-7" />}
            title="لا توجد مواعيد قادمة"
            description="ستظهر حجوزات العملاء الجديدة هنا فوراً."
          />
        ) : (
          <div className="space-y-2.5">
            {upcoming.map((a) => (
              <div
                key={a.id}
                className="rounded-2xl surface-card border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className={`font-bold ${STATUS_TEXT_CLASS[a.status]}`}>
                      {STATUS_LABELS[a.status]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums text-[#5c5a55] dark:text-[#b2b7c3]">
                      {formatDateAr(a.date)} · {formatTime12Ar(a.startTime)}
                    </span>
                  </div>
                  <p className="text-sm font-bold">
                    {a.customerName} — {a.serviceName}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {a.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => void updateStatus(a.id, 'confirmed')}
                      className="min-h-[38px] px-3.5 rounded-xl border border-sky-500/40 text-xs font-bold text-sky-600 dark:text-sky-400"
                    >
                      تأكيد
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void updateStatus(a.id, 'completed')}
                    className="min-h-[38px] px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                  >
                    إتمام
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================
// APPOINTMENTS PANEL
// ============================================================
const AppointmentsPanel: React.FC<{
  settings: AppSettings;
  onToast: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}> = ({ settings, onToast }) => {
  const [items, setItems] = useState<Appointment[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [search, setSearch] = useState('');
  const [reschedApt, setReschedApt] = useState<Appointment | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter) params.set('status', statusFilter);
    if (dateFilter) params.set('date', dateFilter);
    if (search.trim()) params.set('q', search.trim());
    const res = await api<{ appointments: Appointment[] }>(`/api/appointments?${params.toString()}`);
    setItems(res.appointments);
  }, [statusFilter, dateFilter, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const setStatus = async (id: string, status: AppointmentStatus) => {
    try {
      const res = await api<{ awardedNow: boolean; rewardEarned: Reward | null }>(
        `/api/appointments/${id}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        }
      );
      if (res.rewardEarned) {
        onToast('تم إتمام الموعد ومنح العميل مكافأة حلاقة مجانية!', 'success');
      } else if (res.awardedNow) {
        onToast('تم إتمام الموعد وإضافة نقطة ولاء واحدة للعميل.', 'success');
      } else {
        onToast('تم تحديث حالة الموعد.', 'success');
      }
      void load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر التحديث.', 'error');
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reschedApt) return;
    try {
      await api(`/api/appointments/${reschedApt.id}/reschedule`, {
        method: 'PATCH',
        body: JSON.stringify({ date: newDate, startTime: newTime }),
      });
      setReschedApt(null);
      onToast('تمت إعادة جدولة الموعد بنجاح.', 'success');
      void load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر إعادة الجدولة.', 'error');
    }
  };

  const inputCls =
    'rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#19191f] px-3.5 py-2.5 text-sm focus:border-[#c9a24b] focus:outline-none';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="بحث باسم العميل أو الخدمة..."
          className={`${inputCls} flex-1 min-w-[200px]`}
        />
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className={inputCls}
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={inputCls}
        >
          <option value="">كل الحالات</option>
          <option value="pending">قيد الانتظار</option>
          <option value="confirmed">مؤكد</option>
          <option value="completed">مكتمل</option>
          <option value="cancelled">ملغي</option>
        </select>
        {(dateFilter || statusFilter || search) && (
          <button
            type="button"
            onClick={() => {
              setDateFilter('');
              setStatusFilter('');
              setSearch('');
            }}
            className="text-xs text-[#8a6a1e] dark:text-[#e0be6d] px-2"
          >
            مسح التصفية
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<Calendar className="h-8 w-8" />}
          title="لا توجد مواعيد مطابقة"
          description="جرّب تغيير خيارات البحث أو التاريخ."
        />
      ) : (
        <div className="space-y-3">
          {items.map((a) => (
            <div key={a.id} className="rounded-2xl surface-card border p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`font-bold ${STATUS_TEXT_CLASS[a.status]}`}>
                      {STATUS_LABELS[a.status]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums text-[#5c5a55] dark:text-[#b2b7c3]">
                      {formatDateAr(a.date)} · {formatTime12Ar(a.startTime)} - {formatTime12Ar(a.endTime)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{locationShort(a.location)}</span>
                  </div>
                  <h3 className="text-base font-bold">
                    {a.customerName} <span className="text-xs font-normal text-[#8c92a0]">(@{a.customerUsername})</span>
                  </h3>
                  <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3] tabular-nums">
                    {a.serviceName} · {formatPrice(a.finalPrice, settings.currency)} · {a.durationMinutes} دقيقة
                    {a.loyaltyAwarded ? ' · مُنحت نقطة ولاء' : ''}
                  </p>
                  {a.notes && <p className="text-xs text-[#8a6a1e] dark:text-[#e0be6d]">ملاحظة: {a.notes}</p>}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {a.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => void setStatus(a.id, 'confirmed')}
                      className="min-h-[38px] px-3.5 rounded-xl border border-sky-500/40 text-xs font-bold text-sky-600 dark:text-sky-400"
                    >
                      تأكيد
                    </button>
                  )}
                  {(a.status === 'pending' || a.status === 'confirmed') && (
                    <>
                      <button
                        type="button"
                        onClick={() => void setStatus(a.id, 'completed')}
                        className="min-h-[38px] px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                      >
                        مكتمل
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReschedApt(a);
                          setNewDate(a.date);
                          setNewTime(a.startTime);
                        }}
                        className="min-h-[38px] px-3 rounded-xl border border-black/15 dark:border-white/15 text-xs font-bold"
                      >
                        تغيير الوقت
                      </button>
                      <button
                        type="button"
                        onClick={() => void setStatus(a.id, 'cancelled')}
                        className="min-h-[38px] px-3 rounded-xl border border-rose-500/40 text-xs font-bold text-rose-600 dark:text-rose-400"
                      >
                        إلغاء
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ModalSheet
        open={Boolean(reschedApt)}
        title="إعادة جدولة الموعد"
        onClose={() => setReschedApt(null)}
      >
        <form onSubmit={handleReschedule} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-bold">التاريخ الجديد</label>
            <input type="date" required value={newDate} onChange={(e) => setNewDate(e.target.value)} className={`w-full ${inputCls}`} />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold">الوقت الجديد</label>
            <input type="time" required value={newTime} onChange={(e) => setNewTime(e.target.value)} className={`w-full ${inputCls}`} />
          </div>
          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-[#c9a24b] text-[#0a0a0c] font-bold text-sm">
            حفظ الوقت الجديد
          </button>
        </form>
      </ModalSheet>
    </div>
  );
};

// ============================================================
// SERVICES PANEL
// ============================================================
const ServicesPanel: React.FC<{
  services: Service[];
  settings: AppSettings;
  onChanged: () => Promise<void>;
  onToast: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}> = ({ services, settings, onChanged, onToast }) => {
  const [editing, setEditing] = useState<Service | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('25000');
  const [durationMinutes, setDurationMinutes] = useState('30');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [active, setActive] = useState(true);

  const openNew = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setPrice('25000');
    setDurationMinutes('30');
    setImageUrl(null);
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (s: Service) => {
    setEditing(s);
    setName(s.name);
    setDescription(s.description);
    setPrice(String(s.price));
    setDurationMinutes(String(s.durationMinutes));
    setImageUrl(s.imageUrl);
    setActive(s.active);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await api(`/api/services/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name,
            description,
            price: Number(price),
            durationMinutes: Number(durationMinutes),
            imageUrl,
            active,
          }),
        });
        onToast('تم تحديث الخدمة بنجاح.', 'success');
      } else {
        await api('/api/services', {
          method: 'POST',
          body: JSON.stringify({
            name,
            description,
            price: Number(price),
            durationMinutes: Number(durationMinutes),
            imageUrl,
            active,
          }),
        });
        onToast('تمت إضافة الخدمة الجديدة.', 'success');
      }
      setModalOpen(false);
      await onChanged();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر الحفظ.', 'error');
    }
  };

  const remove = async (id: string) => {
    try {
      await api(`/api/services/${id}`, { method: 'DELETE' });
      onToast('تم حذف الخدمة.', 'success');
      await onChanged();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر الحذف.', 'error');
    }
  };

  const toggleActive = async (s: Service) => {
    try {
      await api(`/api/services/${s.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !s.active }),
      });
      await onChanged();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر التحديث.', 'error');
    }
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadImageFile(file);
      setImageUrl(url);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر رفع الصورة.', 'error');
    }
    e.target.value = '';
  };

  const inputCls =
    'w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#19191f] px-4 py-2.5 text-sm focus:border-[#c9a24b] focus:outline-none';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display-ar text-2xl font-bold">إدارة الخدمات</h2>
        <button
          type="button"
          onClick={openNew}
          className="min-h-[42px] px-4 rounded-xl bg-[#c9a24b] text-[#0a0a0c] text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Plus className="h-4 w-4" />
          إضافة خدمة
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        {services.map((s) => (
          <div key={s.id} className={`rounded-2xl surface-card border overflow-hidden flex ${s.active ? '' : 'opacity-60'}`}>
            <SafeImage src={s.imageUrl} alt={s.name} className="w-24 object-cover shrink-0" fallbackLabel={s.name} />
            <div className="flex-1 p-4 flex flex-col justify-between min-w-0">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-sm truncate">{s.name}</h3>
                  <span className="text-[11px] font-bold text-[#8a6a1e] dark:text-[#e0be6d] shrink-0">
                    {s.active ? 'مفعّلة' : 'موقوفة'}
                  </span>
                </div>
                <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3] line-clamp-2 mt-1">{s.description}</p>
                <p className="text-xs tabular-nums mt-2 font-bold">
                  {formatPrice(s.price, settings.currency)} · {s.durationMinutes} دقيقة
                </p>
              </div>
              <div className="flex items-center gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => openEdit(s)}
                  className="min-h-[34px] px-3 rounded-lg border border-black/15 dark:border-white/15 text-xs inline-flex items-center gap-1"
                >
                  <Pencil className="h-3.5 w-3.5" /> تعديل
                </button>
                <button
                  type="button"
                  onClick={() => void toggleActive(s)}
                  className="min-h-[34px] px-3 rounded-lg border border-black/15 dark:border-white/15 text-xs"
                >
                  {s.active ? 'تعطيل' : 'تفعيل'}
                </button>
                <button
                  type="button"
                  onClick={() => void remove(s.id)}
                  aria-label="حذف"
                  className="min-h-[34px] px-2.5 rounded-lg text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <ModalSheet
        open={modalOpen}
        title={editing ? 'تعديل خدمة' : 'إضافة خدمة جديدة'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم الخدمة" className={inputCls} />
          <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="وصف الخدمة" className={inputCls} />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs">السعر ({settings.currency})</label>
              <input type="number" min={0} required value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} />
            </div>
            <div className="space-y-1">
              <label className="text-xs">المدة (دقيقة)</label>
              <input type="number" min={5} max={240} required value={durationMinutes} onChange={(e) => setDurationMinutes(e.target.value)} className={inputCls} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <ImageIcon className="h-4 w-4 text-[#c9a24b]" />
            <span>{imageUrl ? 'تغيير صورة الخدمة' : 'رفع صورة للخدمة (اختياري)'}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void onFile(e)} />
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-[#c9a24b]" />
            الخدمة متاحة للحجز
          </label>
          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-[#c9a24b] text-[#0a0a0c] font-bold text-sm">
            حفظ الخدمة
          </button>
        </form>
      </ModalSheet>
    </div>
  );
};

// ============================================================
// CUSTOMERS PANEL
// ============================================================
const CustomersPanel: React.FC<{
  onToast: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}> = ({ onToast }) => {
  const [customers, setCustomers] = useState<CustomerAdminRow[]>([]);
  const [search, setSearch] = useState('');
  const [adjustTarget, setAdjustTarget] = useState<CustomerAdminRow | null>(null);
  const [delta, setDelta] = useState('1');
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    const res = await api<{ customers: CustomerAdminRow[] }>(
      `/api/barber/customers?q=${encodeURIComponent(search.trim())}`
    );
    setCustomers(res.customers);
  }, [search]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleSuspend = async (c: CustomerAdminRow) => {
    try {
      await api(`/api/barber/customers/${c.id}/suspend`, {
        method: 'PATCH',
        body: JSON.stringify({ suspended: !c.suspended }),
      });
      onToast(c.suspended ? 'تم تفعيل حساب العميل.' : 'تم تعليق حساب العميل.', 'success');
      void load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر التحديث.', 'error');
    }
  };

  const submitAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    try {
      await api('/api/barber/loyalty/adjust', {
        method: 'POST',
        body: JSON.stringify({
          customerId: adjustTarget.id,
          delta: Number(delta),
          reason,
        }),
      });
      setAdjustTarget(null);
      setReason('');
      onToast('تم تعديل نقاط الولاء وتسجيل العملية في السجل.', 'success');
      void load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر التعديل.', 'error');
    }
  };

  const inputCls =
    'w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#19191f] px-4 py-2.5 text-sm focus:border-[#c9a24b] focus:outline-none';

  return (
    <div className="space-y-4">
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="بحث عن عميل بالاسم أو اسم المستخدم..."
        className={inputCls}
      />

      {customers.length === 0 ? (
        <EmptyState
          icon={<Users className="h-8 w-8" />}
          title="لا يوجد عملاء مسجلون بعد"
          description="عندما يسجّل أول عميل حساباً سيظهر هنا مع نقاطه وسجل مواعيده."
        />
      ) : (
        <div className="space-y-3">
          {customers.map((c) => (
            <div key={c.id} className="rounded-2xl surface-card border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-sm">{c.fullName}</h3>
                  {c.suspended && <span className="text-xs font-bold text-rose-500">معلّق</span>}
                </div>
                <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3] tabular-nums">
                  @{c.username} · {locationShort(c.location)} · {c.completedAppointments} مكتمل · {c.loyaltyPoints} نقطة
                  {c.pendingRewards > 0 ? ` · ${c.pendingRewards} مكافأة` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setAdjustTarget(c);
                    setDelta('1');
                    setReason('');
                  }}
                  className="min-h-[38px] px-3.5 rounded-xl border border-[#c9a24b]/40 text-xs font-bold text-[#8a6a1e] dark:text-[#e0be6d]"
                >
                  تعديل النقاط
                </button>
                <button
                  type="button"
                  onClick={() => void toggleSuspend(c)}
                  className="min-h-[38px] px-3 rounded-xl border border-rose-500/40 text-xs font-bold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1"
                >
                  <Ban className="h-3.5 w-3.5" />
                  {c.suspended ? 'تفعيل' : 'تعليق'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ModalSheet
        open={Boolean(adjustTarget)}
        title={`تعديل نقاط ${adjustTarget?.fullName || ''}`}
        onClose={() => setAdjustTarget(null)}
      >
        <form onSubmit={submitAdjust} className="space-y-3.5">
          <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3]">
            استخدم رقماً موجباً للإضافة (مثل 1) أو سالباً للخصم (مثل -1).
          </p>
          <input type="number" required value={delta} onChange={(e) => setDelta(e.target.value)} className={inputCls} />
          <input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="سبب التعديل (إلزامي للسجل التدقيقي)" className={inputCls} />
          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-[#c9a24b] text-[#0a0a0c] font-bold text-sm">
            حفظ التعديل
          </button>
        </form>
      </ModalSheet>
    </div>
  );
};

// ============================================================
// LOYALTY MANAGEMENT PANEL
// ============================================================
const LoyaltyPanel: React.FC<{
  settings: AppSettings;
  onSettingsChanged: () => Promise<void>;
  onToast: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}> = ({ settings, onSettingsChanged, onToast }) => {
  const [enabled, setEnabled] = useState(settings.loyaltyEnabled);
  const [reqPoints, setReqPoints] = useState(String(settings.loyaltyRequiredPoints));
  const [cards, setCards] = useState<LoyaltyCard[]>([]);
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [txs, setTxs] = useState<LoyaltyTransaction[]>([]);

  const load = useCallback(async () => {
    const res = await api<{
      cards: LoyaltyCard[];
      rewards: Reward[];
      transactions: LoyaltyTransaction[];
      settings: { loyaltyEnabled: boolean; loyaltyRequiredPoints: number };
    }>('/api/barber/loyalty');
    setCards(res.cards);
    setRewards(res.rewards);
    setTxs(res.transactions);
    setEnabled(res.settings.loyaltyEnabled);
    setReqPoints(String(res.settings.loyaltyRequiredPoints));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api('/api/barber/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          loyaltyEnabled: enabled,
          loyaltyRequiredPoints: Number(reqPoints),
        }),
      });
      await onSettingsChanged();
      onToast('تم تحديث إعدادات بطاقة الولاء.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر الحفظ.', 'error');
    }
  };

  const redeem = async (id: string) => {
    try {
      await api(`/api/barber/rewards/${id}/redeem`, { method: 'POST' });
      onToast('تم تسجيل استبدال المكافأة المجانية.', 'success');
      void load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر الاستبدال.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={saveSettings} className="rounded-3xl surface-card border p-5 space-y-4 max-w-xl">
        <h2 className="font-display-ar text-2xl font-bold">إعدادات برنامج الولاء</h2>
        <label className="flex items-center justify-between text-sm cursor-pointer">
          <span>تفعيل برنامج بطاقة الحلاقة المجانية</span>
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="h-5 w-5 accent-[#c9a24b]" />
        </label>
        <div className="space-y-1">
          <label className="text-xs font-bold">عدد القصات المكتملة للحصول على حلاقة مجانية</label>
          <input
            type="number"
            min={1}
            max={50}
            value={reqPoints}
            onChange={(e) => setReqPoints(e.target.value)}
            className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#19191f] px-4 py-2.5 text-sm"
          />
        </div>
        <button type="submit" className="min-h-[44px] px-6 rounded-xl bg-[#c9a24b] text-[#0a0a0c] text-sm font-bold">
          حفظ الإعدادات
        </button>
      </form>

      {/* Rewards */}
      <div className="space-y-3">
        <h3 className="font-bold text-lg">مكافآت العملاء ({rewards.length})</h3>
        {rewards.length === 0 ? (
          <p className="text-sm text-[#5c5a55] dark:text-[#8c92a0]">لا توجد مكافآت مستحقة حالياً.</p>
        ) : (
          <div className="space-y-2">
            {rewards.map((r) => (
              <div key={r.id} className="rounded-2xl surface-card border p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold">{r.customerName} — {r.title}</p>
                  <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3] tabular-nums">{formatDateTimeAr(r.earnedAt)}</p>
                </div>
                {r.status === 'earned' ? (
                  <button
                    type="button"
                    onClick={() => void redeem(r.id)}
                    className="min-h-[38px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Check className="h-3.5 w-3.5" /> تسجيل الاستبدال
                  </button>
                ) : (
                  <span className="text-xs text-[#8c92a0]">مُستبدلة</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Points summary */}
      {cards.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-bold text-lg">أرصدة العملاء</h3>
          <div className="divide-y divide-black/10 dark:divide-white/10 rounded-2xl surface-card border overflow-hidden">
            {cards.map((c) => (
              <div key={c.customerId} className="p-4 flex items-center justify-between gap-3 text-sm">
                <span>{c.customerName} <span className="text-xs text-[#8c92a0]">(@{c.customerUsername})</span></span>
                <span className="font-bold tabular-nums text-[#8a6a1e] dark:text-[#e0be6d]">
                  {c.points} نقطة · {c.totalCompletedHaircuts} مكتملة
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Audit Log */}
      {txs.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-bold text-lg">السجل التدقيقي للنقاط</h3>
          <div className="divide-y divide-black/10 dark:divide-white/10 rounded-2xl surface-card border overflow-hidden">
            {txs.slice(0, 20).map((t) => (
              <div key={t.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-bold">{t.customerName} — {t.reason}</p>
                  <p className="text-[#5c5a55] dark:text-[#8c92a0] tabular-nums">
                    {formatDateTimeAr(t.createdAt)} · بواسطة {t.actorName}
                  </p>
                </div>
                <span className={`font-bold tabular-nums ${t.delta > 0 ? 'text-emerald-500' : 'text-amber-500'}`}>
                  {t.delta > 0 ? `+${t.delta}` : t.delta}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================
// PROMOTIONS PANEL
// ============================================================
const PromotionsPanel: React.FC<{
  services: Service[];
  onToast: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}> = ({ services, onToast }) => {
  const [offers, setOffers] = useState<Promotion[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [discountPercent, setDiscountPercent] = useState('20');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await api<{ promotions: Promotion[] }>('/api/promotions?all=1');
    setOffers(res.promotions);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api('/api/promotions', {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          discountPercent: Number(discountPercent),
          startDate,
          endDate,
          serviceIds,
          imageUrl,
        }),
      });
      setTitle('');
      setDescription('');
      setImageUrl(null);
      setServiceIds([]);
      onToast('تم نشر العرض وإشعار العملاء.', 'success');
      void load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر نشر العرض.', 'error');
    }
  };

  const remove = async (id: string) => {
    await api(`/api/promotions/${id}`, { method: 'DELETE' });
    void load();
  };

  const toggleSrv = (id: string) => {
    setServiceIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setImageUrl(await uploadImageFile(file));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر رفع الصورة.', 'error');
    }
    e.target.value = '';
  };

  const inputCls =
    'w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#19191f] px-4 py-2.5 text-sm focus:border-[#c9a24b] focus:outline-none';

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      <form onSubmit={create} className="lg:col-span-5 rounded-3xl surface-card border p-5 space-y-3.5 h-fit">
        <h2 className="font-display-ar text-2xl font-bold">نشر عرض جديد</h2>
        <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="عنوان العرض (مثال: خصم 20% على القصات)" className={inputCls} />
        <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="تفاصيل العرض" className={inputCls} />
        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1">
            <label className="text-[11px]">نسبة الخصم %</label>
            <input type="number" min={1} max={100} required value={discountPercent} onChange={(e) => setDiscountPercent(e.target.value)} className={inputCls} />
          </div>
          <div className="space-y-1">
            <label className="text-[11px]">من تاريخ</label>
            <input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputCls} />
          </div>
          <div className="space-y-1">
            <label className="text-[11px]">إلى تاريخ</label>
            <input type="date" required value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputCls} />
          </div>
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-bold">الخدمات المشمولة (اتركها فارغة لكل الخدمات)</p>
          <div className="flex flex-wrap gap-2">
            {services.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => toggleSrv(s.id)}
                className={`px-3 py-1.5 rounded-lg border text-xs transition ${
                  serviceIds.includes(s.id)
                    ? 'border-[#c9a24b] bg-[#c9a24b] text-[#0a0a0c] font-bold'
                    : 'border-black/15 dark:border-white/15'
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>
        <label className="inline-flex items-center gap-2 text-xs cursor-pointer text-[#8a6a1e] dark:text-[#e0be6d]">
          <ImageIcon className="h-4 w-4" />
          <span>{imageUrl ? 'تغيير الصورة الترويجية' : 'إرفاق صورة ترويجية (اختياري)'}</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void onFile(e)} />
        </label>
        <button type="submit" className="w-full min-h-[46px] rounded-xl bg-[#c9a24b] text-[#0a0a0c] font-bold text-sm">
          نشر العرض
        </button>
      </form>

      <div className="lg:col-span-7 space-y-3">
        <h3 className="font-bold text-lg">العروض المنشورة ({offers.length})</h3>
        {offers.length === 0 ? (
          <EmptyState icon={<Tag className="h-8 w-8" />} title="لا توجد عروض" description="أضف أول عرض لجذب العملاء وإشعارهم فوراً." />
        ) : (
          offers.map((o) => (
            <div key={o.id} className="rounded-2xl surface-card border p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-[#8a6a1e] dark:text-[#e0be6d] tabular-nums">
                  خصم {o.discountPercent}% · {o.startDate} → {o.endDate}
                </p>
                <h4 className="font-bold">{o.title}</h4>
                <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3]">{o.description}</p>
              </div>
              <button type="button" onClick={() => void remove(o.id)} aria-label="حذف" className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-lg">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// ============================================================
// POSTS PANEL
// ============================================================
const PostsPanel: React.FC<{
  onToast: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}> = ({ onToast }) => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [content, setContent] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState('');
  const [publishing, setPublishing] = useState(false);

  const load = useCallback(async () => {
    const res = await api<{ posts: Post[] }>('/api/posts');
    setPosts(res.posts);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const onFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    for (const file of files.slice(0, 6)) {
      try {
        const url = await uploadImageFile(file);
        setImages((prev) => [...prev, url]);
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'تعذر رفع الصورة.', 'error');
      }
    }
    e.target.value = '';
  };

  const publish = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishing(true);
    try {
      await api('/api/posts', {
        method: 'POST',
        body: JSON.stringify({ content, images, videoUrl: videoUrl.trim() || null }),
      });
      setContent('');
      setImages([]);
      setVideoUrl('');
      onToast('تم نشر المنشور وإشعار العملاء.', 'success');
      void load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر النشر.', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const removePost = async (id: string) => {
    await api(`/api/posts/${id}`, { method: 'DELETE' });
    void load();
  };

  const removeComment = async (postId: string, commentId: string) => {
    await api(`/api/posts/${postId}/comments/${commentId}`, { method: 'DELETE' });
    void load();
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <form onSubmit={publish} className="rounded-3xl surface-card border p-5 space-y-3.5">
        <h2 className="font-display-ar text-2xl font-bold">نشر منشور جديد</h2>
        <textarea
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="شارك العملاء أحدث القصات أو الأخبار..."
          className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#19191f] p-3.5 text-sm focus:border-[#c9a24b] focus:outline-none"
        />
        <input
          type="url"
          value={videoUrl}
          onChange={(e) => setVideoUrl(e.target.value)}
          placeholder="رابط فيديو اختياري (https://...)"
          className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#19191f] px-4 py-2.5 text-sm focus:border-[#c9a24b] focus:outline-none"
        />
        {images.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {images.map((img, i) => (
              <div key={i} className="relative h-20 w-20 rounded-xl overflow-hidden border border-[#c9a24b]/30">
                <SafeImage src={img} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                  className="absolute top-1 left-1 bg-black/70 text-white rounded-full p-0.5"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between gap-3">
          <label className="min-h-[42px] px-4 rounded-xl border border-black/15 dark:border-white/15 inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
            <ImageIcon className="h-4 w-4 text-[#c9a24b]" />
            إضافة صور
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(e) => void onFiles(e)} />
          </label>
          <button type="submit" disabled={publishing} className="min-h-[42px] px-6 rounded-xl bg-[#c9a24b] text-[#0a0a0c] text-sm font-bold disabled:opacity-60">
            {publishing ? 'جارٍ النشر...' : 'نشر'}
          </button>
        </div>
      </form>

      <div className="space-y-4">
        {posts.map((p) => (
          <div key={p.id} className="rounded-2xl surface-card border p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[#5c5a55] dark:text-[#8c92a0] tabular-nums">{formatDateTimeAr(p.createdAt)}</p>
                <p className="text-sm mt-1 whitespace-pre-wrap">{p.content}</p>
              </div>
              <button type="button" onClick={() => void removePost(p.id)} aria-label="حذف المنشور" className="text-rose-500 p-2 rounded-lg hover:bg-rose-500/10">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            {p.images.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {p.images.map((img, i) => (
                  <SafeImage key={i} src={img} alt="" className="h-28 w-full object-cover rounded-xl" />
                ))}
              </div>
            )}
            <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3] tabular-nums">
              {p.likes.length} إعجاب · {p.comments.length} تعليق
            </p>
            {p.comments.length > 0 && (
              <div className="space-y-1.5 border-t border-black/10 dark:border-white/10 pt-2">
                {p.comments.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-2 text-xs">
                    <span><strong>{c.userName}:</strong> {c.content}</span>
                    <button type="button" onClick={() => void removeComment(p.id, c.id)} className="text-rose-500">حذف</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================
// BARBER MESSAGES PANEL
// ============================================================
const BarberMessagesPanel: React.FC<{
  onToast: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}> = ({ onToast }) => {
  const [convs, setConvs] = useState<ConversationSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');

  const loadConvs = useCallback(async () => {
    const res = await api<{ conversations: ConversationSummary[] }>('/api/conversations');
    setConvs(res.conversations);
    if (!activeId && res.conversations[0]) {
      setActiveId(res.conversations[0].id);
    }
  }, [activeId]);

  const loadMsgs = useCallback(async (id: string) => {
    const res = await api<{ messages: Message[] }>(`/api/conversations/${id}/messages`);
    setMessages(res.messages);
  }, []);

  useEffect(() => {
    void loadConvs();
    const t = setInterval(() => void loadConvs(), 5000);
    return () => clearInterval(t);
  }, [loadConvs]);

  useEffect(() => {
    if (!activeId) return;
    void loadMsgs(activeId);
    const t = setInterval(() => void loadMsgs(activeId), 4000);
    return () => clearInterval(t);
  }, [activeId, loadMsgs]);

  const send = async (imageUrl?: string | null) => {
    if (!activeId || (!text.trim() && !imageUrl)) return;
    try {
      await api(`/api/conversations/${activeId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ text, imageUrl }),
      });
      setText('');
      await loadMsgs(activeId);
      await loadConvs();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر الإرسال.', 'error');
    }
  };

  const onImg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await send(await uploadImageFile(file));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر رفع الصورة.', 'error');
    }
    e.target.value = '';
  };

  if (convs.length === 0) {
    return (
      <EmptyState
        icon={<MessageCircle className="h-8 w-8" />}
        title="لا توجد محادثات بعد"
        description="عندما يراسلك أحد العملاء ستظهر محادثته الخاصة هنا."
      />
    );
  }

  return (
    <div className="grid lg:grid-cols-12 gap-4">
      <div className="lg:col-span-4 rounded-3xl surface-card border overflow-hidden divide-y divide-black/10 dark:divide-white/10 max-h-[60vh] overflow-y-auto">
        {convs.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setActiveId(c.id)}
            className={`w-full text-right p-4 transition ${
              activeId === c.id ? 'bg-[#c9a24b]/15' : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.03]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-sm truncate">{c.customerName}</span>
              {c.unreadCount > 0 && (
                <span className="text-xs font-bold text-[#8a6a1e] dark:text-[#e0be6d] tabular-nums">
                  {c.unreadCount} جديد
                </span>
              )}
            </div>
            <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3] truncate mt-1">{c.lastMessageText}</p>
          </button>
        ))}
      </div>

      <div className="lg:col-span-8 rounded-3xl surface-card border flex flex-col h-[60vh] min-h-[420px] overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((m) => {
            const mine = m.senderRole === 'barber';
            return (
              <div key={m.id} className={`flex ${mine ? 'justify-start' : 'justify-end'}`}>
                <div className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm space-y-1 ${mine ? 'bg-[#c9a24b] text-[#0a0a0c]' : 'bg-black/5 dark:bg-white/10'}`}>
                  {m.imageUrl && <SafeImage src={m.imageUrl} alt="" className="max-h-56 rounded-xl object-cover" />}
                  {m.text && <p className="whitespace-pre-wrap">{m.text}</p>}
                  <p className={`text-[10px] tabular-nums ${mine ? 'text-black/65' : 'text-black/50 dark:text-white/50'}`}>
                    {formatDateTimeAr(m.createdAt)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
        <div className="p-3 border-t border-black/10 dark:border-white/10 flex items-center gap-2">
          <label className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-black/15 dark:border-white/15 cursor-pointer">
            <ImageIcon className="h-4 w-4" />
            <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void onImg(e)} />
          </label>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            placeholder="اكتب ردك..."
            className="flex-1 min-h-[42px] rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#19191f] px-4 text-sm focus:border-[#c9a24b] focus:outline-none"
          />
          <button type="button" onClick={() => void send()} className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-[#c9a24b] text-[#0a0a0c]">
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================
// SCHEDULE & BLOCKED SLOTS PANEL
// ============================================================
const SchedulePanel: React.FC<{
  workingHours: WorkingDay[];
  settings: AppSettings;
  onSaved: () => Promise<void>;
  onToast: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}> = ({ workingHours, settings, onSaved, onToast }) => {
  const [days, setDays] = useState<WorkingDay[]>(workingHours);
  const [slotInterval, setSlotInterval] = useState(String(settings.slotIntervalMinutes));
  const [cancelHours, setCancelHours] = useState(String(settings.cancellationHoursLimit));
  const [currency, setCurrency] = useState(settings.currency);
  const [blocks, setBlocks] = useState<BlockedSlot[]>([]);

  const [bDate, setBDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [bFullDay, setBFullDay] = useState(true);
  const [bStart, setBStart] = useState('14:00');
  const [bEnd, setBEnd] = useState('16:00');
  const [bReason, setBReason] = useState('عطلة استثنائية');

  const loadBlocks = useCallback(async () => {
    const res = await api<{ blockedSlots: BlockedSlot[] }>('/api/barber/blocked-slots');
    setBlocks(res.blockedSlots);
  }, []);

  useEffect(() => {
    void loadBlocks();
  }, [loadBlocks]);

  const updateDay = (idx: number, patch: Partial<WorkingDay>) => {
    setDays((prev) => prev.map((d, i) => (i === idx ? { ...d, ...patch } : d)));
  };

  const saveAll = async () => {
    try {
      await api('/api/barber/working-hours', {
        method: 'PUT',
        body: JSON.stringify({ workingHours: days }),
      });
      await api('/api/barber/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          slotIntervalMinutes: Number(slotInterval),
          cancellationHoursLimit: Number(cancelHours),
          currency,
        }),
      });
      await onSaved();
      onToast('تم حفظ جدول الدوام وسياسة الحجز.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر الحفظ.', 'error');
    }
  };

  const addBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api('/api/barber/blocked-slots', {
        method: 'POST',
        body: JSON.stringify({
          date: bDate,
          fullDay: bFullDay,
          startTime: bStart,
          endTime: bEnd,
          reason: bReason,
        }),
      });
      onToast('تمت إضافة فترة الإغلاق.', 'success');
      void loadBlocks();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذرت الإضافة.', 'error');
    }
  };

  const removeBlock = async (id: string) => {
    await api(`/api/barber/blocked-slots/${id}`, { method: 'DELETE' });
    void loadBlocks();
  };

  const inputCls =
    'rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#19191f] px-3 py-2 text-xs focus:border-[#c9a24b] focus:outline-none';

  return (
    <div className="space-y-6">
      <div className="rounded-3xl surface-card border p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display-ar text-2xl font-bold">أيام وساعات العمل</h2>
          <button type="button" onClick={() => void saveAll()} className="min-h-[42px] px-5 rounded-xl bg-[#c9a24b] text-[#0a0a0c] text-xs font-bold">
            حفظ الجدول
          </button>
        </div>

        <div className="grid sm:grid-cols-3 gap-3 pb-3 border-b border-black/10 dark:border-white/10">
          <div className="space-y-1">
            <label className="text-xs">الفاصل بين المواعيد (دقيقة)</label>
            <input type="number" min={5} max={120} value={slotInterval} onChange={(e) => setSlotInterval(e.target.value)} className={`w-full ${inputCls}`} />
          </div>
          <div className="space-y-1">
            <label className="text-xs">مهلة الإلغاء للعميل (ساعة)</label>
            <input type="number" min={0} max={72} value={cancelHours} onChange={(e) => setCancelHours(e.target.value)} className={`w-full ${inputCls}`} />
          </div>
          <div className="space-y-1">
            <label className="text-xs">العملة</label>
            <input value={currency} onChange={(e) => setCurrency(e.target.value)} className={`w-full ${inputCls}`} />
          </div>
        </div>

        <div className="divide-y divide-black/10 dark:divide-white/10">
          {days.map((d, idx) => (
            <div key={d.dayOfWeek} className="py-3 flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-2 w-24 font-bold cursor-pointer">
                <input type="checkbox" checked={d.enabled} onChange={(e) => updateDay(idx, { enabled: e.target.checked })} className="h-4 w-4 accent-[#c9a24b]" />
                {d.dayLabel}
              </label>
              {d.enabled && (
                <>
                  <span>من</span>
                  <input type="time" value={d.openTime} onChange={(e) => updateDay(idx, { openTime: e.target.value })} className={inputCls} />
                  <span>إلى</span>
                  <input type="time" value={d.closeTime} onChange={(e) => updateDay(idx, { closeTime: e.target.value })} className={inputCls} />
                  <span className="text-[#8c92a0]">استراحة:</span>
                  <input type="time" value={d.breakStart} onChange={(e) => updateDay(idx, { breakStart: e.target.value })} className={inputCls} />
                  <span>-</span>
                  <input type="time" value={d.breakEnd} onChange={(e) => updateDay(idx, { breakEnd: e.target.value })} className={inputCls} />
                </>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Blocked slots / Holidays */}
      <div className="rounded-3xl surface-card border p-5 space-y-4">
        <h3 className="font-bold text-lg">العطل والأوقات غير المتاحة الاستثنائية</h3>
        <form onSubmit={addBlock} className="flex flex-wrap items-end gap-3">
          <input type="date" required value={bDate} onChange={(e) => setBDate(e.target.value)} className={inputCls} />
          <label className="flex items-center gap-1.5 text-xs pb-2">
            <input type="checkbox" checked={bFullDay} onChange={(e) => setBFullDay(e.target.checked)} className="h-4 w-4 accent-[#c9a24b]" />
            يوم كامل
          </label>
          {!bFullDay && (
            <>
              <input type="time" value={bStart} onChange={(e) => setBStart(e.target.value)} className={inputCls} />
              <input type="time" value={bEnd} onChange={(e) => setBEnd(e.target.value)} className={inputCls} />
            </>
          )}
          <input value={bReason} onChange={(e) => setBReason(e.target.value)} placeholder="السبب" className={`${inputCls} flex-1 min-w-[160px]`} />
          <button type="submit" className="min-h-[38px] px-4 rounded-xl bg-[#c9a24b] text-[#0a0a0c] text-xs font-bold">
            حظر الوقت
          </button>
        </form>

        {blocks.length > 0 && (
          <div className="divide-y divide-black/10 dark:divide-white/10">
            {blocks.map((b) => (
              <div key={b.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <span className="tabular-nums">
                  <strong>{b.date}</strong> · {b.fullDay ? 'يوم كامل' : `${b.startTime} - ${b.endTime}`} · {b.reason}
                </span>
                <button type="button" onClick={() => void removeBlock(b.id)} className="text-rose-500">حذف</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================
// BARBER PROFILE & BRANCH LOCATIONS
// ============================================================
const BarberProfilePanel: React.FC<{
  barberProfile: BarberProfile;
  onSaved: () => Promise<void>;
  onToast: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}> = ({ barberProfile, onSaved, onToast }) => {
  const [displayName, setDisplayName] = useState(barberProfile.displayName);
  const [bio, setBio] = useState(barberProfile.bio);
  const [publicPhone, setPublicPhone] = useState(barberProfile.publicPhone);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(barberProfile.avatarUrl);
  const [homsAddr, setHomsAddr] = useState(barberProfile.locations.homs.address);
  const [homsLat, setHomsLat] = useState(String(barberProfile.locations.homs.latitude));
  const [homsLon, setHomsLon] = useState(String(barberProfile.locations.homs.longitude));
  const [qadAddr, setQadAddr] = useState(barberProfile.locations.qadmus.address);
  const [qadLat, setQadLat] = useState(String(barberProfile.locations.qadmus.latitude));
  const [qadLon, setQadLon] = useState(String(barberProfile.locations.qadmus.longitude));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api('/api/barber/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName,
          bio,
          publicPhone,
          avatarUrl,
          locations: {
            homs: { address: homsAddr, latitude: Number(homsLat), longitude: Number(homsLon) },
            qadmus: { address: qadAddr, latitude: Number(qadLat), longitude: Number(qadLon) },
          },
        }),
      });
      await onSaved();
      onToast('تم تحديث ملف الصالون وإحداثيات الفروع.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر الحفظ.', 'error');
    }
  };

  const onAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setAvatarUrl(await uploadImageFile(file));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر رفع الصورة.', 'error');
    }
    e.target.value = '';
  };

  const inputCls =
    'w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#19191f] px-4 py-2.5 text-sm focus:border-[#c9a24b] focus:outline-none';

  return (
    <div className="space-y-6 max-w-3xl">
      <form onSubmit={save} className="rounded-3xl surface-card border p-6 space-y-5">
        <div className="flex items-center gap-4">
          <div className="relative">
            <SafeImage src={avatarUrl} alt={displayName} className="h-20 w-20 rounded-2xl object-cover border border-[#c9a24b]/35" />
            <label className="absolute -bottom-1 -left-1 h-8 w-8 rounded-full bg-[#c9a24b] text-[#0a0a0c] flex items-center justify-center cursor-pointer">
              <Camera className="h-4 w-4" />
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void onAvatar(e)} />
            </label>
          </div>
          <div>
            <h2 className="font-display-ar text-2xl font-bold">بيانات الحلاق والصالون</h2>
            <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3]">
              رقم التواصل اختياري ويُستخدم فقط لزر "اتصل بالحلاق" لدى العملاء.
            </p>
          </div>
        </div>

        <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="الاسم الظاهر" className={inputCls} />
        <textarea rows={2} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="نبذة عن الصالون" className={inputCls} />
        <div className="space-y-1">
          <label className="text-xs font-bold">رقم الهاتف العام للاتصال (اختياري — اتركه فارغاً لإخفاء الزر)</label>
          <input value={publicPhone} onChange={(e) => setPublicPhone(e.target.value)} placeholder="مثال: +9639XXXXXXXX" className={inputCls} dir="ltr" />
        </div>

        <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-black/10 dark:border-white/10">
          <div className="space-y-2">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-[#c9a24b]" /> موقع حمص (السكن الجامعي)
            </h3>
            <input value={homsAddr} onChange={(e) => setHomsAddr(e.target.value)} placeholder="العنوان" className={inputCls} />
            <div className="grid grid-cols-2 gap-2">
              <input value={homsLat} onChange={(e) => setHomsLat(e.target.value)} placeholder="Latitude" className={inputCls} dir="ltr" />
              <input value={homsLon} onChange={(e) => setHomsLon(e.target.value)} placeholder="Longitude" className={inputCls} dir="ltr" />
            </div>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-[#c9a24b]" /> موقع القدموس
            </h3>
            <input value={qadAddr} onChange={(e) => setQadAddr(e.target.value)} placeholder="العنوان" className={inputCls} />
            <div className="grid grid-cols-2 gap-2">
              <input value={qadLat} onChange={(e) => setQadLat(e.target.value)} placeholder="Latitude" className={inputCls} dir="ltr" />
              <input value={qadLon} onChange={(e) => setQadLon(e.target.value)} placeholder="Longitude" className={inputCls} dir="ltr" />
            </div>
          </div>
        </div>

        <button type="submit" className="min-h-[46px] px-7 rounded-xl bg-[#c9a24b] text-[#0a0a0c] font-bold text-sm">
          حفظ جميع الإعدادات
        </button>
      </form>

      <BranchMapCard barberProfile={barberProfile} selectedLocation={barberProfile.currentLocation} />
    </div>
  );
};
