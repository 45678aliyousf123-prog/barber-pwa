import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import type {
  Appointment,
  AppointmentStatus,
  BlockedSlot,
  CustomerAdminRow,
  DashboardStats,
  LocationKey,
  LoyaltyTransaction,
  Message,
  Post,
  PostComment,
  Promotion,
  PublicBootstrap,
  Reward,
  Service,
  TimeSlot,
  WorkingDay,
} from './shared/types.js';
import {
  clearSessionCookie,
  csrfGuard,
  extractToken,
  hashPassword,
  setSessionCookie,
  signSession,
  verifyPassword,
  verifySessionToken,
} from './server/auth.js';
import {
  addDaysToDateStr,
  buildConversationSummaries,
  createNotification,
  dayOfWeekForDateStr,
  DEFAULT_NOTIFICATION_PREFS,
  getLocalNow,
  getState,
  minutesToTime,
  saveUploadedImage,
  syncEnvBarberAccount,
  timeToMinutes,
  toSafeUser,
  UPLOADS_DIR,
  validateSafeMediaUrl,
  withTransaction,
  type DatabaseState,
  type StoredUser,
} from './server/db.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '8mb' }));
app.use('/api', csrfGuard);

// Sync optional BARBER_ADMIN_INITIAL_PASSWORD on boot
syncEnvBarberAccount();

function getAuthUser(req: express.Request): StoredUser | null {
  const { token } = extractToken(req);
  const payload = verifySessionToken(token);
  if (!payload) return null;
  const state = getState();
  const user = state.users.find((u) => u.id === payload.uid);
  if (!user) return null;
  if (user.tokenVersion !== payload.ver) return null;
  if (user.suspended) return null;
  return user;
}

function requireAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول للمتابعة.' });
    return;
  }
  (req as express.Request & { authUser?: StoredUser }).authUser = user;
  next();
}

function requireBarber(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول للمتابعة.' });
    return;
  }
  if (user.role !== 'barber') {
    res.status(403).json({ error: 'هذه الصلاحية مخصصة لحساب الحلاق فقط.' });
    return;
  }
  (req as express.Request & { authUser?: StoredUser }).authUser = user;
  next();
}

function getReqUser(req: express.Request): StoredUser {
  return (req as express.Request & { authUser: StoredUser }).authUser;
}

function sanitizeUsername(input: unknown): string {
  if (typeof input !== 'string') return '';
  return input.trim().replace(/\s+/g, '');
}

function isValidDateStr(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isValidTimeStr(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{2}:\d{2}$/.test(value)) return false;
  const [h, m] = value.split(':').map(Number);
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

function locationLabel(loc: LocationKey): string {
  return loc === 'homs' ? 'حمص' : 'القدموس';
}

function locationFullLabel(loc: LocationKey): string {
  return loc === 'homs' ? 'السكن الجامعي (حمص)' : 'القدموس';
}

function getActivePromotionForService(
  state: DatabaseState,
  serviceId: string,
  dateStr: string
): Promotion | null {
  const matching = state.promotions
    .filter(
      (p) =>
        p.active &&
        p.startDate <= dateStr &&
        p.endDate >= dateStr &&
        (p.serviceIds.length === 0 || p.serviceIds.includes(serviceId))
    )
    .sort((a, b) => b.discountPercent - a.discountPercent);
  return matching[0] || null;
}

function computeAvailableSlots(
  state: DatabaseState,
  service: Service,
  dateStr: string
): TimeSlot[] {
  const { dateStr: todayStr, minutesNow } = getLocalNow(state.settings.timezone);
  if (dateStr < todayStr) return [];

  const dow = dayOfWeekForDateStr(dateStr);
  const workingDay = state.workingHours.find((w) => w.dayOfWeek === dow);
  if (!workingDay || !workingDay.enabled) return [];

  const openMin = timeToMinutes(workingDay.openTime);
  const closeMin = timeToMinutes(workingDay.closeTime);
  if (openMin < 0 || closeMin <= openMin) return [];

  const fullDayBlocked = state.blockedSlots.some((b) => b.date === dateStr && b.fullDay);
  if (fullDayBlocked) return [];

  const duration = service.durationMinutes;
  const interval = Math.max(5, Math.min(120, state.settings.slotIntervalMinutes || 15));

  const breakStart = workingDay.breakStart ? timeToMinutes(workingDay.breakStart) : -1;
  const breakEnd = workingDay.breakEnd ? timeToMinutes(workingDay.breakEnd) : -1;

  const activeAppointments = state.appointments.filter(
    (a) => a.date === dateStr && (a.status === 'pending' || a.status === 'confirmed')
  );
  const dayBlocks = state.blockedSlots.filter((b) => b.date === dateStr && !b.fullDay);

  const slots: TimeSlot[] = [];
  for (let start = openMin; start + duration <= closeMin; start += interval) {
    const end = start + duration;
    let available = true;
    let reason: string | undefined;

    if (dateStr === todayStr && start <= minutesNow) {
      available = false;
      reason = 'وقت ماضٍ';
    }

    if (available && breakStart >= 0 && breakEnd > breakStart) {
      if (start < breakEnd && breakStart < end) {
        available = false;
        reason = 'فترة استراحة';
      }
    }

    if (available) {
      for (const blk of dayBlocks) {
        const bs = timeToMinutes(blk.startTime);
        const be = timeToMinutes(blk.endTime);
        if (bs >= 0 && be > bs && start < be && bs < end) {
          available = false;
          reason = blk.reason || 'وقت غير متاح';
          break;
        }
      }
    }

    if (available) {
      for (const apt of activeAppointments) {
        const as = timeToMinutes(apt.startTime);
        const ae = timeToMinutes(apt.endTime);
        if (as >= 0 && ae > as && start < ae && as < end) {
          available = false;
          reason = 'محجوز';
          break;
        }
      }
    }

    slots.push({
      startTime: minutesToTime(start),
      endTime: minutesToTime(end),
      available,
      reason,
    });
  }

  return slots;
}

function generateUpcomingReminders(state: DatabaseState, userId: string): void {
  const { dateStr, minutesNow } = getLocalNow(state.settings.timezone);
  const windowMin = Math.max(15, state.settings.reminderMinutesBefore || 60);
  const userApts = state.appointments.filter(
    (a) =>
      a.customerId === userId &&
      a.date === dateStr &&
      (a.status === 'pending' || a.status === 'confirmed')
  );
  for (const apt of userApts) {
    const startMin = timeToMinutes(apt.startTime);
    const diff = startMin - minutesNow;
    if (diff > 0 && diff <= windowMin) {
      createNotification(state, {
        userId,
        category: 'appointment',
        title: 'تذكير بموعد الحلاقة',
        body: `موعدك لخدمة "${apt.serviceName}" اليوم الساعة ${apt.startTime} في ${locationLabel(apt.location)}.`,
        dedupKey: `reminder-${apt.id}-${dateStr}`,
      });
    }
  }
}

function computeStats(state: DatabaseState): DashboardStats {
  const { dateStr } = getLocalNow(state.settings.timezone);
  const currentMonth = dateStr.slice(0, 7);

  const customers = state.users.filter((u) => u.role === 'customer');
  const todayAppointments = state.appointments.filter((a) => a.date === dateStr).length;
  const pendingAppointments = state.appointments.filter((a) => a.status === 'pending').length;
  const confirmedAppointments = state.appointments.filter((a) => a.status === 'confirmed').length;
  const completedList = state.appointments.filter((a) => a.status === 'completed');
  const cancelledAppointments = state.appointments.filter((a) => a.status === 'cancelled').length;

  const totalRevenue = completedList.reduce((sum, a) => sum + (a.finalPrice ?? a.price), 0);
  const monthlyCompletedList = completedList.filter((a) => a.date.startsWith(currentMonth));
  const monthlyRevenue = monthlyCompletedList.reduce((sum, a) => sum + (a.finalPrice ?? a.price), 0);

  const serviceMap = new Map<string, { serviceName: string; count: number; revenue: number }>();
  for (const apt of completedList) {
    const existing = serviceMap.get(apt.serviceId) || {
      serviceName: apt.serviceName,
      count: 0,
      revenue: 0,
    };
    existing.count += 1;
    existing.revenue += apt.finalPrice ?? apt.price;
    serviceMap.set(apt.serviceId, existing);
  }
  const popularServices = Array.from(serviceMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const monthlySeriesMap = new Map<string, { month: string; revenue: number; completed: number }>();
  const [yr, mo] = dateStr.split('-').map(Number);
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(yr, mo - 1 - i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    monthlySeriesMap.set(key, { month: key, revenue: 0, completed: 0 });
  }
  for (const apt of completedList) {
    const mKey = apt.date.slice(0, 7);
    const entry = monthlySeriesMap.get(mKey);
    if (entry) {
      entry.revenue += apt.finalPrice ?? apt.price;
      entry.completed += 1;
    }
  }

  return {
    totalCustomers: customers.length,
    todayAppointments,
    pendingAppointments,
    confirmedAppointments,
    completedAppointments: completedList.length,
    cancelledAppointments,
    totalRevenue,
    monthlyRevenue,
    monthlyCompleted: monthlyCompletedList.length,
    popularServices,
    monthlySeries: Array.from(monthlySeriesMap.values()),
  };
}

// ============================================================
// SECURE UPLOADED IMAGE SERVING
// ============================================================
app.get('/api/uploads/:filename', (req, res) => {
  const raw = path.basename(req.params.filename || '');
  if (!/^[a-f0-9-]+\.(jpg|png|webp)$/i.test(raw)) {
    res.status(400).json({ error: 'اسم ملف غير صالح.' });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, raw);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(403).json({ error: 'غير مصرح.' });
    return;
  }
  if (!fs.existsSync(resolved)) {
    res.status(404).json({ error: 'الملف غير موجود.' });
    return;
  }
  res.sendFile(resolved);
});

app.post('/api/uploads', requireAuth, (req, res) => {
  try {
    const { dataUrl } = req.body as { dataUrl?: string };
    const url = saveUploadedImage(dataUrl || '');
    res.json({ url });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'فشل رفع الصورة.' });
  }
});

// ============================================================
// PUBLIC BOOTSTRAP
// ============================================================
app.get('/api/bootstrap', (_req, res) => {
  const state = getState();
  const hasBarber = state.users.some((u) => u.role === 'barber');
  const envBarberConfigured = Boolean(process.env.BARBER_ADMIN_INITIAL_PASSWORD?.trim());
  const payload: PublicBootstrap = {
    barberSetupRequired: !hasBarber && !envBarberConfigured,
    envBarberConfigured,
    barberProfile: state.barberProfile,
    settings: state.settings,
    workingHours: state.workingHours,
    services: [...state.services].sort((a, b) => a.sortOrder - b.sortOrder),
  };
  res.json(payload);
});

// ============================================================
// AUTHENTICATION (USERNAME-BASED, NO PHONE, NO SMS, NO OTP)
// ============================================================
app.get('/api/auth/me', (req, res) => {
  const user = getAuthUser(req);
  if (!user) {
    res.json({ user: null });
    return;
  }
  res.json({ user: toSafeUser(user) });
});

app.post('/api/auth/barber-setup', async (req, res) => {
  const { username, password, confirmPassword } = req.body as {
    username?: string;
    password?: string;
    confirmPassword?: string;
  };
  if (process.env.BARBER_ADMIN_INITIAL_PASSWORD?.trim()) {
    res.status(403).json({ error: 'تم إعداد كلمة مرور الحلاق عبر إعدادات الخادم.' });
    return;
  }
  const cleanUser = sanitizeUsername(username || 'ahmed_barber');
  if (cleanUser.length < 3) {
    res.status(400).json({ error: 'اسم المستخدم يجب أن يكون 3 أحرف على الأقل.' });
    return;
  }
  if (!password || password.length < 6) {
    res.status(400).json({ error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.' });
    return;
  }
  if (password !== confirmPassword) {
    res.status(400).json({ error: 'كلمتا المرور غير متطابقتين.' });
    return;
  }

  try {
    const result = await withTransaction((state) => {
      if (state.users.some((u) => u.role === 'barber')) {
        throw new Error('ALREADY_CLAIMED');
      }
      if (state.users.some((u) => u.usernameLower === cleanUser.toLowerCase())) {
        throw new Error('USERNAME_TAKEN');
      }
      const owner: StoredUser = {
        id: 'barber-owner',
        username: cleanUser,
        usernameLower: cleanUser.toLowerCase(),
        passwordHash: hashPassword(password),
        role: 'barber',
        tokenVersion: 1,
        firstName: 'أحمد',
        fatherName: 'سامر',
        lastName: 'سليمان',
        fullName: 'أحمد سامر سليمان',
        location: state.barberProfile.currentLocation,
        avatarUrl: state.barberProfile.avatarUrl,
        suspended: false,
        mustChangePassword: false,
        favoriteServiceIds: [],
        notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS },
        createdAt: new Date().toISOString(),
      };
      state.users.push(owner);
      return owner;
    });

    const token = signSession({ uid: result.id, role: result.role, ver: result.tokenVersion });
    setSessionCookie(res, token);
    res.status(201).json({ user: toSafeUser(result), token });
  } catch (err) {
    if (err instanceof Error && err.message === 'ALREADY_CLAIMED') {
      res.status(409).json({ error: 'تم إعداد حساب الحلاق مسبقاً.' });
      return;
    }
    if (err instanceof Error && err.message === 'USERNAME_TAKEN') {
      res.status(409).json({ error: 'اسم المستخدم محجوز مسبقاً.' });
      return;
    }
    res.status(500).json({ error: 'تعذر إعداد حساب الحلاق.' });
  }
});

app.post('/api/auth/register', async (req, res) => {
  const { firstName, fatherName, lastName, username, password, confirmPassword } = req.body as {
    firstName?: string;
    fatherName?: string;
    lastName?: string;
    username?: string;
    password?: string;
    confirmPassword?: string;
  };

  const fn = (firstName || '').trim();
  const fan = (fatherName || '').trim();
  const ln = (lastName || '').trim();
  const cleanUser = sanitizeUsername(username);

  if (!fn || !fan || !ln) {
    res.status(400).json({ error: 'يرجى إدخال الاسم الأول واسم الأب والكنية.' });
    return;
  }
  if (cleanUser.length < 3 || cleanUser.length > 32) {
    res.status(400).json({ error: 'اسم المستخدم يجب أن يكون بين 3 و32 حرفاً.' });
    return;
  }
  if (!/^[a-zA-Z0-9_.\u0600-\u06FF-]+$/.test(cleanUser)) {
    res.status(400).json({ error: 'اسم المستخدم يجب ألا يحتوي على رموز غير مسموح بها.' });
    return;
  }
  if (!password || password.length < 6) {
    res.status(400).json({ error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.' });
    return;
  }
  if (password !== confirmPassword) {
    res.status(400).json({ error: 'كلمتا المرور غير متطابقتين.' });
    return;
  }

  try {
    const user = await withTransaction((state) => {
      if (state.users.some((u) => u.usernameLower === cleanUser.toLowerCase())) {
        throw new Error('USERNAME_TAKEN');
      }
      const now = new Date().toISOString();
      const newUser: StoredUser = {
        id: `usr-${crypto.randomUUID()}`,
        username: cleanUser,
        usernameLower: cleanUser.toLowerCase(),
        passwordHash: hashPassword(password),
        role: 'customer',
        tokenVersion: 1,
        firstName: fn,
        fatherName: fan,
        lastName: ln,
        fullName: `${fn} ${fan} ${ln}`,
        location: null,
        avatarUrl: null,
        suspended: false,
        mustChangePassword: false,
        favoriteServiceIds: [],
        notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS },
        createdAt: now,
      };
      state.users.push(newUser);

      // Auto-create digital loyalty card on first registration
      state.loyaltyCards.push({
        customerId: newUser.id,
        customerName: newUser.fullName,
        customerUsername: newUser.username,
        points: 0,
        totalCompletedHaircuts: 0,
        totalRewardsEarned: 0,
        updatedAt: now,
      });

      // Notify barber about new customer
      const barber = state.users.find((u) => u.role === 'barber');
      if (barber) {
        createNotification(state, {
          userId: barber.id,
          category: 'appointment',
          title: 'انضمام عميل جديد',
          body: `قام ${newUser.fullName} (@${newUser.username}) بإنشاء حساب جديد.`,
          dedupKey: `new-customer-${newUser.id}`,
        });
      }

      return newUser;
    });

    const token = signSession({ uid: user.id, role: user.role, ver: user.tokenVersion });
    setSessionCookie(res, token);
    res.status(201).json({ user: toSafeUser(user), token });
  } catch (err) {
    if (err instanceof Error && err.message === 'USERNAME_TAKEN') {
      res.status(409).json({ error: 'اسم المستخدم مستخدم مسبقاً، يرجى اختيار اسم آخر.' });
      return;
    }
    res.status(500).json({ error: 'حدث خطأ أثناء إنشاء الحساب.' });
  }
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body as { username?: string; password?: string };
  const cleanUser = sanitizeUsername(username);
  if (!cleanUser || !password) {
    res.status(400).json({ error: 'يرجى إدخال اسم المستخدم وكلمة المرور.' });
    return;
  }

  const state = getState();
  const user = state.users.find((u) => u.usernameLower === cleanUser.toLowerCase());
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' });
    return;
  }
  if (user.suspended) {
    res.status(403).json({ error: 'تم تعليق هذا الحساب مؤقتاً. يرجى التواصل مع الحلاق.' });
    return;
  }

  const token = signSession({ uid: user.id, role: user.role, ver: user.tokenVersion });
  setSessionCookie(res, token);
  res.json({ user: toSafeUser(user), token });
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.post('/api/auth/change-password', requireAuth, async (req, res) => {
  const currentUser = getReqUser(req);
  const { currentPassword, newPassword, confirmPassword } = req.body as {
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
  };
  if (!currentPassword || !verifyPassword(currentPassword, currentUser.passwordHash)) {
    res.status(400).json({ error: 'كلمة المرور الحالية غير صحيحة.' });
    return;
  }
  if (!newPassword || newPassword.length < 6) {
    res.status(400).json({ error: 'كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل.' });
    return;
  }
  if (newPassword !== confirmPassword) {
    res.status(400).json({ error: 'كلمتا المرور غير متطابقتين.' });
    return;
  }

  const updated = await withTransaction((state) => {
    const target = state.users.find((u) => u.id === currentUser.id);
    if (!target) throw new Error('NOT_FOUND');
    target.passwordHash = hashPassword(newPassword);
    target.mustChangePassword = false;
    target.tokenVersion += 1;
    return target;
  });

  const token = signSession({ uid: updated.id, role: updated.role, ver: updated.tokenVersion });
  setSessionCookie(res, token);
  res.json({ user: toSafeUser(updated), token });
});

// ============================================================
// USER PROFILE & LOCATION
// ============================================================
app.patch('/api/profile', requireAuth, async (req, res) => {
  const currentUser = getReqUser(req);
  const {
    firstName,
    fatherName,
    lastName,
    username,
    location,
    avatarUrl,
    notificationPrefs,
  } = req.body as {
    firstName?: string;
    fatherName?: string;
    lastName?: string;
    username?: string;
    location?: LocationKey;
    avatarUrl?: string | null;
    notificationPrefs?: Partial<StoredUser['notificationPrefs']>;
  };

  try {
    const updated = await withTransaction((state) => {
      const target = state.users.find((u) => u.id === currentUser.id);
      if (!target) throw new Error('NOT_FOUND');

      if (username !== undefined) {
        const cleanUser = sanitizeUsername(username);
        if (cleanUser.length < 3 || cleanUser.length > 32) {
          throw new Error('BAD_USERNAME');
        }
        const exists = state.users.some(
          (u) => u.id !== target.id && u.usernameLower === cleanUser.toLowerCase()
        );
        if (exists) throw new Error('USERNAME_TAKEN');
        target.username = cleanUser;
        target.usernameLower = cleanUser.toLowerCase();
      }

      if (firstName !== undefined && firstName.trim()) target.firstName = firstName.trim();
      if (fatherName !== undefined && fatherName.trim()) target.fatherName = fatherName.trim();
      if (lastName !== undefined && lastName.trim()) target.lastName = lastName.trim();
      target.fullName = `${target.firstName} ${target.fatherName} ${target.lastName}`.trim();

      if (location === 'homs' || location === 'qadmus') {
        target.location = location;
      }

      if (avatarUrl !== undefined) {
        target.avatarUrl = avatarUrl ? validateSafeMediaUrl(avatarUrl) : null;
      }

      if (notificationPrefs && typeof notificationPrefs === 'object') {
        target.notificationPrefs = {
          ...target.notificationPrefs,
          locationChanges: Boolean(notificationPrefs.locationChanges ?? target.notificationPrefs.locationChanges),
          appointments: Boolean(notificationPrefs.appointments ?? target.notificationPrefs.appointments),
          promotions: Boolean(notificationPrefs.promotions ?? target.notificationPrefs.promotions),
          posts: Boolean(notificationPrefs.posts ?? target.notificationPrefs.posts),
          messages: Boolean(notificationPrefs.messages ?? target.notificationPrefs.messages),
          loyalty: Boolean(notificationPrefs.loyalty ?? target.notificationPrefs.loyalty),
        };
      }

      // Sync denormalized name on loyalty card / appointments / rewards
      const card = state.loyaltyCards.find((c) => c.customerId === target.id);
      if (card) {
        card.customerName = target.fullName;
        card.customerUsername = target.username;
      }
      return target;
    });

    res.json({ user: toSafeUser(updated) });
  } catch (err) {
    if (err instanceof Error && err.message === 'USERNAME_TAKEN') {
      res.status(409).json({ error: 'اسم المستخدم محجوز مسبقاً.' });
      return;
    }
    if (err instanceof Error && err.message === 'BAD_USERNAME') {
      res.status(400).json({ error: 'اسم المستخدم يجب أن يكون بين 3 و32 حرفاً.' });
      return;
    }
    res.status(500).json({ error: 'تعذر تحديث الملف الشخصي.' });
  }
});

app.post('/api/services/:id/favorite', requireAuth, async (req, res) => {
  const currentUser = getReqUser(req);
  const serviceId = req.params.id;
  const updated = await withTransaction((state) => {
    const target = state.users.find((u) => u.id === currentUser.id);
    if (!target) throw new Error('NOT_FOUND');
    const set = new Set(target.favoriteServiceIds || []);
    if (set.has(serviceId)) {
      set.delete(serviceId);
    } else {
      set.add(serviceId);
    }
    target.favoriteServiceIds = Array.from(set);
    return target;
  });
  res.json({ user: toSafeUser(updated) });
});

// ============================================================
// SERVICES
// ============================================================
app.get('/api/services', (req, res) => {
  const state = getState();
  const user = getAuthUser(req);
  const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const includeInactive = user?.role === 'barber' && req.query.all === '1';

  let list = state.services
    .filter((s) => includeInactive || s.active)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  if (search) {
    list = list.filter(
      (s) =>
        s.name.toLowerCase().includes(search) ||
        s.description.toLowerCase().includes(search)
    );
  }
  res.json({ services: list });
});

app.post('/api/services', requireBarber, async (req, res) => {
  const { name, description, price, durationMinutes, imageUrl, active } = req.body as Partial<Service>;
  if (!name?.trim()) {
    res.status(400).json({ error: 'يرجى إدخال اسم الخدمة.' });
    return;
  }
  const numPrice = Number(price);
  const numDur = Number(durationMinutes);
  if (!Number.isFinite(numPrice) || numPrice < 0) {
    res.status(400).json({ error: 'السعر غير صالح.' });
    return;
  }
  if (!Number.isFinite(numDur) || numDur < 5 || numDur > 240) {
    res.status(400).json({ error: 'المدة يجب أن تكون بين 5 و240 دقيقة.' });
    return;
  }

  const service = await withTransaction((state) => {
    const newSrv: Service = {
      id: `srv-${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      description: (description || '').trim(),
      price: Math.round(numPrice),
      durationMinutes: Math.round(numDur),
      imageUrl: validateSafeMediaUrl(imageUrl),
      active: active !== false,
      sortOrder: state.services.length + 1,
      createdAt: new Date().toISOString(),
    };
    state.services.push(newSrv);
    return newSrv;
  });

  res.status(201).json({ service });
});

app.patch('/api/services/:id', requireBarber, async (req, res) => {
  const id = req.params.id;
  const { name, description, price, durationMinutes, imageUrl, active } = req.body as Partial<Service>;
  try {
    const updated = await withTransaction((state) => {
      const srv = state.services.find((s) => s.id === id);
      if (!srv) throw new Error('NOT_FOUND');
      if (name !== undefined && name.trim()) srv.name = name.trim();
      if (description !== undefined) srv.description = description.trim();
      if (price !== undefined && Number.isFinite(Number(price)) && Number(price) >= 0) {
        srv.price = Math.round(Number(price));
      }
      if (
        durationMinutes !== undefined &&
        Number.isFinite(Number(durationMinutes)) &&
        Number(durationMinutes) >= 5 &&
        Number(durationMinutes) <= 240
      ) {
        srv.durationMinutes = Math.round(Number(durationMinutes));
      }
      if (imageUrl !== undefined) srv.imageUrl = validateSafeMediaUrl(imageUrl);
      if (active !== undefined) srv.active = Boolean(active);
      return srv;
    });
    res.json({ service: updated });
  } catch {
    res.status(404).json({ error: 'الخدمة غير موجودة.' });
  }
});

app.delete('/api/services/:id', requireBarber, async (req, res) => {
  const id = req.params.id;
  await withTransaction((state) => {
    state.services = state.services.filter((s) => s.id !== id);
  });
  res.json({ ok: true });
});

// ============================================================
// AVAILABILITY & BOOKINGS (ATOMIC OVERLAP PROTECTION)
// ============================================================
app.get('/api/appointments/dates', (_req, res) => {
  const state = getState();
  const { dateStr } = getLocalNow(state.settings.timezone);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = addDaysToDateStr(dateStr, i);
    const dow = dayOfWeekForDateStr(d);
    const wh = state.workingHours.find((w) => w.dayOfWeek === dow);
    const blocked = state.blockedSlots.some((b) => b.date === d && b.fullDay);
    return {
      date: d,
      dayOfWeek: dow,
      dayLabel: wh?.dayLabel || '',
      enabled: Boolean(wh?.enabled && !blocked),
      isToday: i === 0,
      blockedReason: blocked ? state.blockedSlots.find((b) => b.date === d && b.fullDay)?.reason || 'عطلة' : null,
    };
  });
  res.json({ dates: days, timezone: state.settings.timezone });
});

app.get('/api/appointments/availability', (req, res) => {
  const serviceId = typeof req.query.serviceId === 'string' ? req.query.serviceId : '';
  const dateStr = typeof req.query.date === 'string' ? req.query.date : '';
  if (!serviceId || !isValidDateStr(dateStr)) {
    res.status(400).json({ error: 'يرجى تحديد الخدمة والتاريخ بشكل صحيح.' });
    return;
  }
  const state = getState();
  const service = state.services.find((s) => s.id === serviceId && s.active);
  if (!service) {
    res.status(404).json({ error: 'الخدمة غير متاحة.' });
    return;
  }
  const slots = computeAvailableSlots(state, service, dateStr);
  const promo = getActivePromotionForService(state, service.id, dateStr);
  res.json({
    slots,
    promotion: promo,
    service,
  });
});

app.get('/api/appointments', requireAuth, (req, res) => {
  const user = getReqUser(req);
  const state = getState();
  if (user.role === 'customer') {
    generateUpcomingReminders(state, user.id);
  }
  const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';
  const dateFilter = typeof req.query.date === 'string' ? req.query.date : '';
  const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

  let list =
    user.role === 'barber'
      ? [...state.appointments]
      : state.appointments.filter((a) => a.customerId === user.id);

  if (statusFilter && ['pending', 'confirmed', 'completed', 'cancelled'].includes(statusFilter)) {
    list = list.filter((a) => a.status === statusFilter);
  }
  if (isValidDateStr(dateFilter)) {
    list = list.filter((a) => a.date === dateFilter);
  }
  if (search) {
    list = list.filter(
      (a) =>
        a.customerName.toLowerCase().includes(search) ||
        a.serviceName.toLowerCase().includes(search) ||
        a.customerUsername.toLowerCase().includes(search)
    );
  }

  list.sort((a, b) => {
    const da = `${a.date} ${a.startTime}`;
    const db = `${b.date} ${b.startTime}`;
    return db.localeCompare(da);
  });

  res.json({ appointments: list });
});

app.post('/api/appointments', requireAuth, async (req, res) => {
  const user = getReqUser(req);
  if (user.role !== 'customer') {
    res.status(403).json({ error: 'إنشاء الحجز متاح لحسابات العملاء.' });
    return;
  }
  const { serviceId, date, startTime, notes } = req.body as {
    serviceId?: string;
    date?: string;
    startTime?: string;
    notes?: string;
  };
  if (!serviceId || !isValidDateStr(date) || !isValidTimeStr(startTime)) {
    res.status(400).json({ error: 'بيانات الحجز غير مكتملة أو غير صالحة.' });
    return;
  }

  try {
    const created = await withTransaction((state) => {
      const service = state.services.find((s) => s.id === serviceId && s.active);
      if (!service) throw new Error('SERVICE_NOT_FOUND');

      const { dateStr: todayStr } = getLocalNow(state.settings.timezone);
      const maxDate = addDaysToDateStr(todayStr, 6);
      if (date < todayStr || date > maxDate) {
        throw new Error('DATE_OUT_OF_RANGE');
      }

      // Re-validate strictly inside atomic lock to prevent simultaneous double bookings
      const slots = computeAvailableSlots(state, service, date);
      const chosen = slots.find((s) => s.startTime === startTime);
      if (!chosen || !chosen.available) {
        throw new Error('SLOT_UNAVAILABLE');
      }

      const startMin = timeToMinutes(startTime);
      const endMin = startMin + service.durationMinutes;
      const endTime = minutesToTime(endMin);

      // Final belt-and-suspenders interval overlap check
      const overlap = state.appointments.some(
        (a) =>
          a.date === date &&
          (a.status === 'pending' || a.status === 'confirmed') &&
          startMin < timeToMinutes(a.endTime) &&
          timeToMinutes(a.startTime) < endMin
      );
      if (overlap) {
        throw new Error('SLOT_UNAVAILABLE');
      }

      const promo = getActivePromotionForService(state, service.id, date);
      const discountPercent = promo ? promo.discountPercent : 0;
      const finalPrice = Math.round(service.price * (1 - discountPercent / 100));
      const now = new Date().toISOString();

      const appointment: Appointment = {
        id: `apt-${crypto.randomUUID().slice(0, 8)}`,
        customerId: user.id,
        customerName: user.fullName,
        customerUsername: user.username,
        serviceId: service.id,
        serviceName: service.name,
        price: service.price,
        durationMinutes: service.durationMinutes,
        location: state.barberProfile.currentLocation,
        date,
        startTime,
        endTime,
        status: 'pending',
        notes: (notes || '').trim().slice(0, 300),
        loyaltyAwarded: false,
        discountPercent,
        finalPrice,
        promotionTitle: promo ? promo.title : null,
        rating: null,
        review: null,
        createdAt: now,
        updatedAt: now,
      };
      state.appointments.push(appointment);

      // Notify barber
      const barber = state.users.find((u) => u.role === 'barber');
      if (barber) {
        createNotification(state, {
          userId: barber.id,
          category: 'appointment',
          title: 'حجز موعد جديد',
          body: `${user.fullName} حجز "${service.name}" يوم ${date} الساعة ${startTime}.`,
          dedupKey: `barber-new-apt-${appointment.id}`,
        });
      }

      return appointment;
    });

    res.status(201).json({ appointment: created });
  } catch (err) {
    const code = err instanceof Error ? err.message : '';
    if (code === 'SERVICE_NOT_FOUND') {
      res.status(404).json({ error: 'الخدمة المختارة غير متاحة.' });
      return;
    }
    if (code === 'DATE_OUT_OF_RANGE') {
      res.status(400).json({ error: 'يمكن الحجز خلال الأيام السبعة القادمة فقط.' });
      return;
    }
    if (code === 'SLOT_UNAVAILABLE') {
      res.status(409).json({ error: 'عذراً، هذا الموعد محجوز أو غير متاح حالياً. يرجى اختيار وقت آخر.' });
      return;
    }
    res.status(500).json({ error: 'حدث خطأ أثناء تأكيد الحجز.' });
  }
});

app.patch('/api/appointments/:id/status', requireBarber, async (req, res) => {
  const id = req.params.id;
  const barber = getReqUser(req);
  const { status } = req.body as { status?: AppointmentStatus };
  if (!status || !['pending', 'confirmed', 'completed', 'cancelled'].includes(status)) {
    res.status(400).json({ error: 'حالة الموعد غير صالحة.' });
    return;
  }

  try {
    const result = await withTransaction((state) => {
      const apt = state.appointments.find((a) => a.id === id);
      if (!apt) throw new Error('NOT_FOUND');

      const prevStatus = apt.status;
      apt.status = status;
      apt.updatedAt = new Date().toISOString();

      let awardedNow = false;
      let rewardEarned: Reward | null = null;

      // CRITICAL LOYALTY RULE: Award points ONLY when barber marks appointment COMPLETED
      if (status === 'completed' && !apt.loyaltyAwarded) {
        if (state.settings.loyaltyEnabled) {
          let card = state.loyaltyCards.find((c) => c.customerId === apt.customerId);
          if (!card) {
            card = {
              customerId: apt.customerId,
              customerName: apt.customerName,
              customerUsername: apt.customerUsername,
              points: 0,
              totalCompletedHaircuts: 0,
              totalRewardsEarned: 0,
              updatedAt: new Date().toISOString(),
            };
            state.loyaltyCards.push(card);
          }
          card.points += 1;
          card.totalCompletedHaircuts += 1;
          card.updatedAt = new Date().toISOString();
          apt.loyaltyAwarded = true;
          awardedNow = true;

          state.loyaltyTransactions.unshift({
            id: `ltx-${crypto.randomUUID().slice(0, 8)}`,
            customerId: apt.customerId,
            customerName: apt.customerName,
            delta: 1,
            balanceAfter: card.points,
            type: 'appointment_completed',
            reason: `إتمام موعد: ${apt.serviceName} (${apt.date})`,
            appointmentId: apt.id,
            actorName: barber.fullName,
            createdAt: new Date().toISOString(),
          });

          const reqPts = Math.max(1, state.settings.loyaltyRequiredPoints || 4);
          if (card.points >= reqPts) {
            card.points -= reqPts;
            card.totalRewardsEarned += 1;
            rewardEarned = {
              id: `rwd-${crypto.randomUUID().slice(0, 8)}`,
              customerId: apt.customerId,
              customerName: apt.customerName,
              customerUsername: apt.customerUsername,
              title: 'حلاقة مجانية',
              status: 'earned',
              earnedAt: new Date().toISOString(),
              redeemedAt: null,
            };
            state.rewards.unshift(rewardEarned);
            state.loyaltyTransactions.unshift({
              id: `ltx-${crypto.randomUUID().slice(0, 8)}`,
              customerId: apt.customerId,
              customerName: apt.customerName,
              delta: -reqPts,
              balanceAfter: card.points,
              type: 'reward_earned',
              reason: 'استحقاق مكافأة حلاقة مجانية تلقائياً',
              appointmentId: apt.id,
              actorName: 'النظام',
              createdAt: new Date().toISOString(),
            });

            createNotification(state, {
              userId: apt.customerId,
              category: 'loyalty',
              title: 'مبروك! ربحت حلاقة مجانية',
              body: `أكملت ${reqPts} نقاط ولاء. يمكنك استخدام مكافأتك المجانية في زيارتك القادمة.`,
              dedupKey: `reward-earned-${rewardEarned.id}`,
            });
          }
        }
      }

      if (prevStatus !== status) {
        const statusAr: Record<AppointmentStatus, string> = {
          pending: 'قيد الانتظار',
          confirmed: 'مؤكد',
          completed: 'مكتمل',
          cancelled: 'ملغي',
        };
        createNotification(state, {
          userId: apt.customerId,
          category: 'appointment',
          title: `تحديث حالة الموعد: ${statusAr[status]}`,
          body: `موعدك لخدمة "${apt.serviceName}" يوم ${apt.date} الساعة ${apt.startTime} أصبح الآن ${statusAr[status]}.${awardedNow ? ' تمت إضافة نقطة ولاء لحسابك.' : ''}`,
          dedupKey: `apt-status-${apt.id}-${status}-${apt.updatedAt}`,
        });
      }

      return { appointment: apt, awardedNow, rewardEarned };
    });

    res.json(result);
  } catch (err) {
    if (err instanceof Error && err.message === 'NOT_FOUND') {
      res.status(404).json({ error: 'الموعد غير موجود.' });
      return;
    }
    res.status(500).json({ error: 'تعذر تحديث حالة الموعد.' });
  }
});

app.post('/api/appointments/:id/cancel', requireAuth, async (req, res) => {
  const user = getReqUser(req);
  const id = req.params.id;
  try {
    const apt = await withTransaction((state) => {
      const target = state.appointments.find((a) => a.id === id);
      if (!target) throw new Error('NOT_FOUND');
      if (user.role === 'customer' && target.customerId !== user.id) {
        throw new Error('FORBIDDEN');
      }
      if (target.status === 'completed' || target.status === 'cancelled') {
        throw new Error('CANNOT_CANCEL');
      }

      if (user.role === 'customer') {
        const limitHours = Math.max(0, state.settings.cancellationHoursLimit || 0);
        if (limitHours > 0) {
          const { dateStr, minutesNow } = getLocalNow(state.settings.timezone);
          if (target.date === dateStr) {
            const diffMin = timeToMinutes(target.startTime) - minutesNow;
            if (diffMin < limitHours * 60) {
              throw new Error(`POLICY_${limitHours}`);
            }
          }
        }
      }

      target.status = 'cancelled';
      target.updatedAt = new Date().toISOString();

      if (user.role === 'customer') {
        const barber = state.users.find((u) => u.role === 'barber');
        if (barber) {
          createNotification(state, {
            userId: barber.id,
            category: 'appointment',
            title: 'إلغاء موعد من العميل',
            body: `قام ${user.fullName} بإلغاء موعد "${target.serviceName}" يوم ${target.date} الساعة ${target.startTime}.`,
            dedupKey: `cancel-cust-${target.id}`,
          });
        }
      }
      return target;
    });

    res.json({ appointment: apt });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'NOT_FOUND') {
      res.status(404).json({ error: 'الموعد غير موجود.' });
      return;
    }
    if (msg === 'FORBIDDEN') {
      res.status(403).json({ error: 'غير مصرح بإلغاء هذا الموعد.' });
      return;
    }
    if (msg === 'CANNOT_CANCEL') {
      res.status(400).json({ error: 'لا يمكن إلغاء هذا الموعد.' });
      return;
    }
    if (msg.startsWith('POLICY_')) {
      const hrs = msg.split('_')[1];
      res.status(400).json({ error: `حسب سياسة الإلغاء، يجب إلغاء الموعد قبل ${hrs} ساعة على الأقل.` });
      return;
    }
    res.status(500).json({ error: 'تعذر إلغاء الموعد.' });
  }
});

app.patch('/api/appointments/:id/reschedule', requireBarber, async (req, res) => {
  const id = req.params.id;
  const { date, startTime } = req.body as { date?: string; startTime?: string };
  if (!isValidDateStr(date) || !isValidTimeStr(startTime)) {
    res.status(400).json({ error: 'التاريخ أو الوقت الجديد غير صالح.' });
    return;
  }
  try {
    const updated = await withTransaction((state) => {
      const apt = state.appointments.find((a) => a.id === id);
      if (!apt) throw new Error('NOT_FOUND');
      const startMin = timeToMinutes(startTime);
      const endMin = startMin + apt.durationMinutes;
      const overlap = state.appointments.some(
        (other) =>
          other.id !== apt.id &&
          other.date === date &&
          (other.status === 'pending' || other.status === 'confirmed') &&
          startMin < timeToMinutes(other.endTime) &&
          timeToMinutes(other.startTime) < endMin
      );
      if (overlap) throw new Error('SLOT_UNAVAILABLE');
      apt.date = date;
      apt.startTime = startTime;
      apt.endTime = minutesToTime(endMin);
      apt.updatedAt = new Date().toISOString();
      createNotification(state, {
        userId: apt.customerId,
        category: 'appointment',
        title: 'تغيير وقت موعدك',
        body: `تم إعادة جدولة موعد "${apt.serviceName}" إلى يوم ${date} الساعة ${startTime}.`,
        dedupKey: `resched-${apt.id}-${apt.updatedAt}`,
      });
      return apt;
    });
    res.json({ appointment: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'SLOT_UNAVAILABLE') {
      res.status(409).json({ error: 'الوقت الجديد يتعارض مع موعد آخر.' });
      return;
    }
    res.status(404).json({ error: 'الموعد غير موجود.' });
  }
});

app.post('/api/appointments/:id/review', requireAuth, async (req, res) => {
  const user = getReqUser(req);
  const id = req.params.id;
  const { rating, review } = req.body as { rating?: number; review?: string };
  const numRating = Math.round(Number(rating));
  if (!Number.isFinite(numRating) || numRating < 1 || numRating > 5) {
    res.status(400).json({ error: 'التقييم يجب أن يكون بين 1 و5 نجوم.' });
    return;
  }
  try {
    const apt = await withTransaction((state) => {
      const target = state.appointments.find((a) => a.id === id);
      if (!target || target.customerId !== user.id) throw new Error('NOT_FOUND');
      if (target.status !== 'completed') throw new Error('NOT_COMPLETED');
      target.rating = numRating;
      target.review = (review || '').trim().slice(0, 400);
      target.updatedAt = new Date().toISOString();
      return target;
    });
    res.json({ appointment: apt });
  } catch {
    res.status(400).json({ error: 'يمكن التقييم فقط بعد اكتمال الموعد.' });
  }
});

// ============================================================
// BARBER PROFILE, LOCATION & SCHEDULE
// ============================================================
app.patch('/api/barber/location', requireBarber, async (req, res) => {
  const { location } = req.body as { location?: LocationKey };
  if (location !== 'homs' && location !== 'qadmus') {
    res.status(400).json({ error: 'الموقع غير صالح.' });
    return;
  }

  const profile = await withTransaction((state) => {
    const prev = state.barberProfile.currentLocation;
    state.barberProfile.currentLocation = location;
    state.barberProfile.locationUpdatedAt = new Date().toISOString();
    if (prev !== location) {
      const stamp = `${location}-${state.barberProfile.locationUpdatedAt.slice(0, 16)}`;
      for (const customer of state.users) {
        if (customer.role !== 'customer') continue;
        if (customer.location === location) {
          createNotification(state, {
            userId: customer.id,
            category: 'location',
            title: `الحلاق متواجد الآن في ${locationLabel(location)}`,
            body: `أصبح الحلاق ${state.barberProfile.displayName} متواجداً الآن في ${locationFullLabel(location)}. يمكنك حجز موعدك الآن.`,
            dedupKey: `loc-avail-${stamp}`,
          });
        } else if (customer.location === prev) {
          createNotification(state, {
            userId: customer.id,
            category: 'location',
            title: `تحديث موقع الحلاق`,
            body: `انتقل الحلاق ${state.barberProfile.displayName} حالياً إلى ${locationLabel(location)}.`,
            dedupKey: `loc-left-${stamp}`,
          });
        }
      }
    }
    return state.barberProfile;
  });

  res.json({ barberProfile: profile });
});

app.patch('/api/barber/profile', requireBarber, async (req, res) => {
  const { displayName, bio, avatarUrl, publicPhone, locations } = req.body as Partial<{
    displayName: string;
    bio: string;
    avatarUrl: string | null;
    publicPhone: string;
    locations: Partial<Record<LocationKey, { address?: string; latitude?: number; longitude?: number; notes?: string }>>;
  }>;

  const profile = await withTransaction((state) => {
    if (displayName !== undefined && displayName.trim()) {
      state.barberProfile.displayName = displayName.trim();
    }
    if (bio !== undefined) state.barberProfile.bio = bio.trim();
    if (avatarUrl !== undefined) state.barberProfile.avatarUrl = avatarUrl ? validateSafeMediaUrl(avatarUrl) : null;
    if (publicPhone !== undefined) state.barberProfile.publicPhone = publicPhone.trim();

    if (locations) {
      for (const key of ['homs', 'qadmus'] as LocationKey[]) {
        const patch = locations[key];
        if (!patch) continue;
        const loc = state.barberProfile.locations[key];
        if (patch.address !== undefined) loc.address = patch.address.trim();
        if (patch.notes !== undefined) loc.notes = patch.notes.trim();
        if (patch.latitude !== undefined && Number.isFinite(Number(patch.latitude))) {
          loc.latitude = Number(patch.latitude);
        }
        if (patch.longitude !== undefined && Number.isFinite(Number(patch.longitude))) {
          loc.longitude = Number(patch.longitude);
        }
      }
    }
    return state.barberProfile;
  });

  res.json({ barberProfile: profile });
});

app.put('/api/barber/working-hours', requireBarber, async (req, res) => {
  const { workingHours } = req.body as { workingHours?: WorkingDay[] };
  if (!Array.isArray(workingHours) || workingHours.length !== 7) {
    res.status(400).json({ error: 'بيانات أيام الدوام غير مكتملة.' });
    return;
  }
  const saved = await withTransaction((state) => {
    state.workingHours = workingHours.map((d) => ({
      dayOfWeek: Number(d.dayOfWeek),
      dayLabel: String(d.dayLabel || ''),
      enabled: Boolean(d.enabled),
      openTime: isValidTimeStr(d.openTime) ? d.openTime : '10:00',
      closeTime: isValidTimeStr(d.closeTime) ? d.closeTime : '22:00',
      breakStart: isValidTimeStr(d.breakStart) ? d.breakStart : '',
      breakEnd: isValidTimeStr(d.breakEnd) ? d.breakEnd : '',
    }));
    return state.workingHours;
  });
  res.json({ workingHours: saved });
});

app.get('/api/barber/blocked-slots', requireBarber, (_req, res) => {
  const state = getState();
  res.json({
    blockedSlots: [...state.blockedSlots].sort((a, b) => a.date.localeCompare(b.date)),
  });
});

app.post('/api/barber/blocked-slots', requireBarber, async (req, res) => {
  const { date, startTime, endTime, fullDay, reason } = req.body as Partial<BlockedSlot>;
  if (!isValidDateStr(date)) {
    res.status(400).json({ error: 'يرجى تحديد تاريخ صالح.' });
    return;
  }
  if (!fullDay && (!isValidTimeStr(startTime) || !isValidTimeStr(endTime) || timeToMinutes(endTime!) <= timeToMinutes(startTime!))) {
    res.status(400).json({ error: 'يرجى تحديد بداية ونهاية الفترة بشكل صحيح.' });
    return;
  }
  const created = await withTransaction((state) => {
    const slot: BlockedSlot = {
      id: `blk-${crypto.randomUUID().slice(0, 8)}`,
      date,
      fullDay: Boolean(fullDay),
      startTime: fullDay ? '' : startTime!,
      endTime: fullDay ? '' : endTime!,
      reason: (reason || 'غير متاح').trim(),
      createdAt: new Date().toISOString(),
    };
    state.blockedSlots.push(slot);
    return slot;
  });
  res.status(201).json({ blockedSlot: created });
});

app.delete('/api/barber/blocked-slots/:id', requireBarber, async (req, res) => {
  const id = req.params.id;
  await withTransaction((state) => {
    state.blockedSlots = state.blockedSlots.filter((b) => b.id !== id);
  });
  res.json({ ok: true });
});

app.patch('/api/barber/settings', requireBarber, async (req, res) => {
  const patch = req.body as Partial<DatabaseState['settings']>;
  const settings = await withTransaction((state) => {
    if (patch.slotIntervalMinutes !== undefined) {
      state.settings.slotIntervalMinutes = Math.max(5, Math.min(120, Math.round(Number(patch.slotIntervalMinutes))));
    }
    if (patch.cancellationHoursLimit !== undefined) {
      state.settings.cancellationHoursLimit = Math.max(0, Math.min(72, Math.round(Number(patch.cancellationHoursLimit))));
    }
    if (patch.loyaltyEnabled !== undefined) {
      state.settings.loyaltyEnabled = Boolean(patch.loyaltyEnabled);
    }
    if (patch.loyaltyRequiredPoints !== undefined) {
      state.settings.loyaltyRequiredPoints = Math.max(1, Math.min(50, Math.round(Number(patch.loyaltyRequiredPoints))));
    }
    if (patch.reminderMinutesBefore !== undefined) {
      state.settings.reminderMinutesBefore = Math.max(15, Math.min(1440, Math.round(Number(patch.reminderMinutesBefore))));
    }
    if (patch.currency !== undefined && patch.currency.trim()) {
      state.settings.currency = patch.currency.trim().slice(0, 12);
    }
    return state.settings;
  });
  res.json({ settings });
});

app.get('/api/barber/stats', requireBarber, (_req, res) => {
  res.json({ stats: computeStats(getState()) });
});

// ============================================================
// CUSTOMERS MANAGEMENT (BARBER)
// ============================================================
app.get('/api/barber/customers', requireBarber, (req, res) => {
  const state = getState();
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  let rows: CustomerAdminRow[] = state.users
    .filter((u) => u.role === 'customer')
    .map((u) => {
      const card = state.loyaltyCards.find((c) => c.customerId === u.id);
      const apts = state.appointments.filter((a) => a.customerId === u.id);
      const rewards = state.rewards.filter((r) => r.customerId === u.id && r.status === 'earned');
      return {
        ...toSafeUser(u),
        loyaltyPoints: card?.points || 0,
        totalAppointments: apts.length,
        completedAppointments: apts.filter((a) => a.status === 'completed').length,
        pendingRewards: rewards.length,
      };
    });
  if (q) {
    rows = rows.filter(
      (r) => r.fullName.toLowerCase().includes(q) || r.username.toLowerCase().includes(q)
    );
  }
  rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ customers: rows });
});

app.patch('/api/barber/customers/:id/suspend', requireBarber, async (req, res) => {
  const id = req.params.id;
  const { suspended } = req.body as { suspended?: boolean };
  const user = await withTransaction((state) => {
    const target = state.users.find((u) => u.id === id && u.role === 'customer');
    if (!target) throw new Error('NOT_FOUND');
    target.suspended = Boolean(suspended);
    if (target.suspended) target.tokenVersion += 1;
    return target;
  });
  res.json({ customer: toSafeUser(user) });
});

// ============================================================
// LOYALTY & REWARDS
// ============================================================
app.get('/api/loyalty/me', requireAuth, (req, res) => {
  const user = getReqUser(req);
  const state = getState();
  const card = state.loyaltyCards.find((c) => c.customerId === user.id) || {
    customerId: user.id,
    customerName: user.fullName,
    customerUsername: user.username,
    points: 0,
    totalCompletedHaircuts: 0,
    totalRewardsEarned: 0,
    updatedAt: new Date().toISOString(),
  };
  const rewards = state.rewards.filter((r) => r.customerId === user.id);
  const transactions = state.loyaltyTransactions
    .filter((t) => t.customerId === user.id)
    .slice(0, 30);
  res.json({
    card,
    rewards,
    transactions,
    settings: {
      loyaltyEnabled: state.settings.loyaltyEnabled,
      loyaltyRequiredPoints: state.settings.loyaltyRequiredPoints,
    },
  });
});

app.get('/api/barber/loyalty', requireBarber, (_req, res) => {
  const state = getState();
  res.json({
    cards: state.loyaltyCards,
    rewards: state.rewards,
    transactions: state.loyaltyTransactions.slice(0, 100),
    settings: {
      loyaltyEnabled: state.settings.loyaltyEnabled,
      loyaltyRequiredPoints: state.settings.loyaltyRequiredPoints,
    },
  });
});

app.post('/api/barber/loyalty/adjust', requireBarber, async (req, res) => {
  const barber = getReqUser(req);
  const { customerId, delta, reason } = req.body as {
    customerId?: string;
    delta?: number;
    reason?: string;
  };
  const numDelta = Math.round(Number(delta));
  if (!customerId || !Number.isFinite(numDelta) || numDelta === 0) {
    res.status(400).json({ error: 'يرجى تحديد العميل وقيمة النقاط.' });
    return;
  }
  if (!reason?.trim()) {
    res.status(400).json({ error: 'يرجى كتابة سبب التعديل للسجل التدقيقي.' });
    return;
  }

  try {
    const out = await withTransaction((state) => {
      const cust = state.users.find((u) => u.id === customerId && u.role === 'customer');
      if (!cust) throw new Error('NOT_FOUND');
      let card = state.loyaltyCards.find((c) => c.customerId === cust.id);
      if (!card) {
        card = {
          customerId: cust.id,
          customerName: cust.fullName,
          customerUsername: cust.username,
          points: 0,
          totalCompletedHaircuts: 0,
          totalRewardsEarned: 0,
          updatedAt: new Date().toISOString(),
        };
        state.loyaltyCards.push(card);
      }

      card.points = Math.max(0, card.points + numDelta);
      card.updatedAt = new Date().toISOString();

      const tx: LoyaltyTransaction = {
        id: `ltx-${crypto.randomUUID().slice(0, 8)}`,
        customerId: cust.id,
        customerName: cust.fullName,
        delta: numDelta,
        balanceAfter: card.points,
        type: numDelta > 0 ? 'manual_add' : 'manual_deduct',
        reason: reason.trim(),
        appointmentId: null,
        actorName: barber.fullName,
        createdAt: new Date().toISOString(),
      };
      state.loyaltyTransactions.unshift(tx);

      const reqPts = Math.max(1, state.settings.loyaltyRequiredPoints || 4);
      if (state.settings.loyaltyEnabled && card.points >= reqPts) {
        card.points -= reqPts;
        card.totalRewardsEarned += 1;
        const reward: Reward = {
          id: `rwd-${crypto.randomUUID().slice(0, 8)}`,
          customerId: cust.id,
          customerName: cust.fullName,
          customerUsername: cust.username,
          title: 'حلاقة مجانية',
          status: 'earned',
          earnedAt: new Date().toISOString(),
          redeemedAt: null,
        };
        state.rewards.unshift(reward);
        createNotification(state, {
          userId: cust.id,
          category: 'loyalty',
          title: 'مبروك! ربحت حلاقة مجانية',
          body: 'وصل رصيدك للحد المطلوب وحصلت على مكافأة حلاقة مجانية.',
          dedupKey: `rwd-${reward.id}`,
        });
      }

      return { card, transaction: tx };
    });
    res.json(out);
  } catch {
    res.status(404).json({ error: 'العميل غير موجود.' });
  }
});

app.post('/api/barber/rewards/:id/redeem', requireBarber, async (req, res) => {
  const id = req.params.id;
  try {
    const reward = await withTransaction((state) => {
      const target = state.rewards.find((r) => r.id === id);
      if (!target) throw new Error('NOT_FOUND');
      target.status = 'redeemed';
      target.redeemedAt = new Date().toISOString();
      createNotification(state, {
        userId: target.customerId,
        category: 'loyalty',
        title: 'تم استبدال مكافأة الحلاقة المجانية',
        body: 'تم تسجيل استخدام مكافأة الحلاقة المجانية الخاصة بك بنجاح.',
        dedupKey: `redeem-${target.id}`,
      });
      return target;
    });
    res.json({ reward });
  } catch {
    res.status(404).json({ error: 'المكافأة غير موجودة.' });
  }
});

// ============================================================
// PROMOTIONS & OFFERS
// ============================================================
app.get('/api/promotions', (req, res) => {
  const state = getState();
  const user = getAuthUser(req);
  const { dateStr } = getLocalNow(state.settings.timezone);
  const showAll = user?.role === 'barber' && req.query.all === '1';

  const promotions = state.promotions
    .filter((p) => showAll || (p.active && p.endDate >= dateStr))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  res.json({ promotions, today: dateStr });
});

app.post('/api/promotions', requireBarber, async (req, res) => {
  const { title, description, discountPercent, startDate, endDate, serviceIds, imageUrl } =
    req.body as Partial<Promotion>;
  if (!title?.trim()) {
    res.status(400).json({ error: 'يرجى إدخال عنوان العرض.' });
    return;
  }
  const disc = Math.round(Number(discountPercent));
  if (!Number.isFinite(disc) || disc < 1 || disc > 100) {
    res.status(400).json({ error: 'نسبة الخصم يجب أن تكون بين 1 و100.' });
    return;
  }
  if (!isValidDateStr(startDate) || !isValidDateStr(endDate) || endDate < startDate) {
    res.status(400).json({ error: 'يرجى تحديد تاريخ بداية ونهاية العرض بشكل صحيح.' });
    return;
  }

  const promo = await withTransaction((state) => {
    const p: Promotion = {
      id: `prm-${crypto.randomUUID().slice(0, 8)}`,
      title: title.trim(),
      description: (description || '').trim(),
      discountPercent: disc,
      startDate,
      endDate,
      serviceIds: Array.isArray(serviceIds) ? serviceIds.filter((s) => typeof s === 'string') : [],
      imageUrl: validateSafeMediaUrl(imageUrl),
      active: true,
      createdAt: new Date().toISOString(),
    };
    state.promotions.unshift(p);
    for (const c of state.users) {
      if (c.role !== 'customer') continue;
      createNotification(state, {
        userId: c.id,
        category: 'promotion',
        title: `عرض جديد: خصم ${disc}%`,
        body: p.title,
        dedupKey: `promo-${p.id}`,
      });
    }
    return p;
  });

  res.status(201).json({ promotion: promo });
});

app.delete('/api/promotions/:id', requireBarber, async (req, res) => {
  const id = req.params.id;
  await withTransaction((state) => {
    state.promotions = state.promotions.filter((p) => p.id !== id);
  });
  res.json({ ok: true });
});

// ============================================================
// POSTS, LIKES & COMMENTS
// ============================================================
app.get('/api/posts', (_req, res) => {
  const state = getState();
  res.json({
    posts: [...state.posts].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  });
});

app.post('/api/posts', requireBarber, async (req, res) => {
  const barber = getReqUser(req);
  const { content, images, videoUrl } = req.body as {
    content?: string;
    images?: string[];
    videoUrl?: string | null;
  };
  const safeImages = Array.isArray(images)
    ? images.map((img) => validateSafeMediaUrl(img)).filter((x): x is string => Boolean(x))
    : [];
  const safeVideo = validateSafeMediaUrl(videoUrl);
  if (!content?.trim() && safeImages.length === 0 && !safeVideo) {
    res.status(400).json({ error: 'يرجى كتابة نص أو إرفاق صورة أو فيديو.' });
    return;
  }

  const post = await withTransaction((state) => {
    const now = new Date().toISOString();
    const p: Post = {
      id: `pst-${crypto.randomUUID().slice(0, 8)}`,
      authorName: state.barberProfile.displayName || barber.fullName,
      authorAvatar: state.barberProfile.avatarUrl,
      content: (content || '').trim(),
      images: safeImages,
      videoUrl: safeVideo,
      likes: [],
      comments: [],
      createdAt: now,
      updatedAt: now,
    };
    state.posts.unshift(p);
    for (const c of state.users) {
      if (c.role !== 'customer') continue;
      createNotification(state, {
        userId: c.id,
        category: 'post',
        title: `منشور جديد من ${p.authorName}`,
        body: p.content ? p.content.slice(0, 80) : 'تم نشر وسائط جديدة.',
        dedupKey: `post-${p.id}`,
      });
    }
    return p;
  });

  res.status(201).json({ post });
});

app.patch('/api/posts/:id', requireBarber, async (req, res) => {
  const id = req.params.id;
  const { content } = req.body as { content?: string };
  try {
    const post = await withTransaction((state) => {
      const p = state.posts.find((x) => x.id === id);
      if (!p) throw new Error('NOT_FOUND');
      if (content !== undefined) p.content = content.trim();
      p.updatedAt = new Date().toISOString();
      return p;
    });
    res.json({ post });
  } catch {
    res.status(404).json({ error: 'المنشور غير موجود.' });
  }
});

app.delete('/api/posts/:id', requireBarber, async (req, res) => {
  const id = req.params.id;
  await withTransaction((state) => {
    state.posts = state.posts.filter((p) => p.id !== id);
  });
  res.json({ ok: true });
});

app.post('/api/posts/:id/like', requireAuth, async (req, res) => {
  const user = getReqUser(req);
  const id = req.params.id;
  try {
    const post = await withTransaction((state) => {
      const p = state.posts.find((x) => x.id === id);
      if (!p) throw new Error('NOT_FOUND');
      const idx = p.likes.indexOf(user.id);
      if (idx === -1) {
        p.likes.push(user.id);
      } else {
        p.likes.splice(idx, 1);
      }
      return p;
    });
    res.json({ post });
  } catch {
    res.status(404).json({ error: 'المنشور غير موجود.' });
  }
});

app.post('/api/posts/:id/comments', requireAuth, async (req, res) => {
  const user = getReqUser(req);
  const id = req.params.id;
  const { content } = req.body as { content?: string };
  if (!content?.trim()) {
    res.status(400).json({ error: 'يرجى كتابة التعليق.' });
    return;
  }
  try {
    const comment = await withTransaction((state) => {
      const p = state.posts.find((x) => x.id === id);
      if (!p) throw new Error('NOT_FOUND');
      const c: PostComment = {
        id: `cmt-${crypto.randomUUID().slice(0, 8)}`,
        postId: p.id,
        userId: user.id,
        userName: user.fullName,
        userRole: user.role,
        content: content.trim().slice(0, 500),
        createdAt: new Date().toISOString(),
      };
      p.comments.push(c);
      return c;
    });
    res.status(201).json({ comment });
  } catch {
    res.status(404).json({ error: 'المنشور غير موجود.' });
  }
});

app.delete('/api/posts/:postId/comments/:commentId', requireAuth, async (req, res) => {
  const user = getReqUser(req);
  const { postId, commentId } = req.params;
  try {
    await withTransaction((state) => {
      const p = state.posts.find((x) => x.id === postId);
      if (!p) throw new Error('NOT_FOUND');
      const c = p.comments.find((x) => x.id === commentId);
      if (!c) throw new Error('NOT_FOUND');
      if (user.role !== 'barber' && c.userId !== user.id) {
        throw new Error('FORBIDDEN');
      }
      p.comments = p.comments.filter((x) => x.id !== commentId);
    });
    res.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === 'FORBIDDEN') {
      res.status(403).json({ error: 'غير مصرح بحذف هذا التعليق.' });
      return;
    }
    res.status(404).json({ error: 'التعليق غير موجود.' });
  }
});

// ============================================================
// DIRECT PRIVATE MESSAGING (STRICT OWNERSHIP ISOLATION)
// ============================================================
app.get('/api/conversations', requireAuth, (req, res) => {
  const user = getReqUser(req);
  const state = getState();
  res.json({
    conversations: buildConversationSummaries(state, user.role, user.id),
  });
});

app.get('/api/conversations/mine/messages', requireAuth, async (req, res) => {
  const user = getReqUser(req);
  if (user.role !== 'customer') {
    res.status(400).json({ error: 'استخدم معرف المحادثة لحساب الحلاق.' });
    return;
  }
  const result = await withTransaction((state) => {
    let conv = state.conversations.find((c) => c.customerId === user.id);
    if (!conv) {
      const now = new Date().toISOString();
      conv = {
        id: `cnv-${crypto.randomUUID().slice(0, 8)}`,
        customerId: user.id,
        createdAt: now,
        updatedAt: now,
      };
      state.conversations.push(conv);
    }
    const msgs = state.messages
      .filter((m) => m.conversationId === conv!.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    for (const m of msgs) {
      if (!m.readByCustomer) m.readByCustomer = true;
    }
    return { conversationId: conv.id, messages: msgs };
  });
  res.json(result);
});

app.get('/api/conversations/:id/messages', requireAuth, async (req, res) => {
  const user = getReqUser(req);
  const convId = req.params.id;
  try {
    const result = await withTransaction((state) => {
      const conv = state.conversations.find((c) => c.id === convId);
      if (!conv) throw new Error('NOT_FOUND');
      if (user.role === 'customer' && conv.customerId !== user.id) {
        throw new Error('FORBIDDEN');
      }
      const msgs = state.messages
        .filter((m) => m.conversationId === conv.id)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      for (const m of msgs) {
        if (user.role === 'barber') m.readByBarber = true;
        else m.readByCustomer = true;
      }
      return { conversationId: conv.id, messages: msgs };
    });
    res.json(result);
  } catch (err) {
    if (err instanceof Error && err.message === 'FORBIDDEN') {
      res.status(403).json({ error: 'لا يمكنك قراءة محادثات عميل آخر.' });
      return;
    }
    res.status(404).json({ error: 'المحادثة غير موجودة.' });
  }
});

app.post('/api/conversations/:id/messages', requireAuth, async (req, res) => {
  const user = getReqUser(req);
  const convId = req.params.id;
  const { text, imageUrl } = req.body as { text?: string; imageUrl?: string | null };
  const safeImg = validateSafeMediaUrl(imageUrl);
  const cleanText = (text || '').trim().slice(0, 1500);
  if (!cleanText && !safeImg) {
    res.status(400).json({ error: 'يرجى كتابة رسالة أو إرفاق صورة.' });
    return;
  }

  try {
    const msg = await withTransaction((state) => {
      const conv = state.conversations.find((c) => c.id === convId);
      if (!conv) throw new Error('NOT_FOUND');
      if (user.role === 'customer' && conv.customerId !== user.id) {
        throw new Error('FORBIDDEN');
      }
      const now = new Date().toISOString();
      const newMsg: Message = {
        id: `msg-${crypto.randomUUID().slice(0, 8)}`,
        conversationId: conv.id,
        senderId: user.id,
        senderRole: user.role,
        senderName: user.role === 'barber' ? state.barberProfile.displayName : user.fullName,
        text: cleanText,
        imageUrl: safeImg,
        readByBarber: user.role === 'barber',
        readByCustomer: user.role === 'customer',
        createdAt: now,
      };
      state.messages.push(newMsg);
      conv.updatedAt = now;

      if (user.role === 'customer') {
        const barber = state.users.find((u) => u.role === 'barber');
        if (barber) {
          createNotification(state, {
            userId: barber.id,
            category: 'message',
            title: `رسالة جديدة من ${user.fullName}`,
            body: cleanText ? cleanText.slice(0, 80) : 'صورة مرفقة',
            dedupKey: `msg-ntf-${newMsg.id}`,
          });
        }
      } else {
        createNotification(state, {
          userId: conv.customerId,
          category: 'message',
          title: `رسالة من ${state.barberProfile.displayName}`,
          body: cleanText ? cleanText.slice(0, 80) : 'صورة مرفقة',
          dedupKey: `msg-ntf-${newMsg.id}`,
        });
      }

      return newMsg;
    });

    res.status(201).json({ message: msg });
  } catch (err) {
    if (err instanceof Error && err.message === 'FORBIDDEN') {
      res.status(403).json({ error: 'غير مصرح بإرسال رسائل لهذه المحادثة.' });
      return;
    }
    res.status(404).json({ error: 'المحادثة غير موجودة.' });
  }
});

// ============================================================
// NOTIFICATIONS
// ============================================================
app.get('/api/notifications', requireAuth, (req, res) => {
  const user = getReqUser(req);
  const state = getState();
  if (user.role === 'customer') {
    generateUpcomingReminders(state, user.id);
  }
  const list = state.notifications
    .filter((n) => n.userId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 100);
  res.json({
    notifications: list,
    unreadCount: list.filter((n) => !n.read).length,
  });
});

app.post('/api/notifications/read-all', requireAuth, async (req, res) => {
  const user = getReqUser(req);
  await withTransaction((state) => {
    for (const n of state.notifications) {
      if (n.userId === user.id) n.read = true;
    }
  });
  res.json({ ok: true });
});

app.post('/api/notifications/:id/read', requireAuth, async (req, res) => {
  const user = getReqUser(req);
  const id = req.params.id;
  await withTransaction((state) => {
    const n = state.notifications.find((x) => x.id === id && x.userId === user.id);
    if (n) n.read = true;
  });
  res.json({ ok: true });
});

// ============================================================
// VITE MIDDLEWARE (DEV) OR STATIC DIST (PROD)
// ============================================================
async function startServer(): Promise<void> {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'المسار غير موجود.' });
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
