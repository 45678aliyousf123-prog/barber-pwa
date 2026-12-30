import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  AppNotification,
  AppSettings,
  Appointment,
  BarberProfile,
  BlockedSlot,
  ConversationSummary,
  LocationKey,
  LoyaltyCard,
  LoyaltyTransaction,
  Message,
  NotificationPrefs,
  Post,
  Promotion,
  Reward,
  SafeUser,
  Service,
  UserRole,
  WorkingDay,
} from '../shared/types.js';
import { hashPassword } from './auth.js';

export interface StoredUser {
  id: string;
  username: string;
  usernameLower: string;
  passwordHash: string;
  role: UserRole;
  tokenVersion: number;
  firstName: string;
  fatherName: string;
  lastName: string;
  fullName: string;
  location: LocationKey | null;
  avatarUrl: string | null;
  suspended: boolean;
  mustChangePassword: boolean;
  favoriteServiceIds: string[];
  notificationPrefs: NotificationPrefs;
  createdAt: string;
}

export interface StoredConversation {
  id: string;
  customerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface DatabaseState {
  users: StoredUser[];
  barberProfile: BarberProfile;
  settings: AppSettings;
  workingHours: WorkingDay[];
  blockedSlots: BlockedSlot[];
  services: Service[];
  appointments: Appointment[];
  loyaltyCards: LoyaltyCard[];
  loyaltyTransactions: LoyaltyTransaction[];
  rewards: Reward[];
  promotions: Promotion[];
  posts: Post[];
  conversations: StoredConversation[];
  messages: Message[];
  notifications: AppNotification[];
  envPasswordAppliedHash: string | null;
}

export const DATA_DIR = path.resolve(process.cwd(), '.data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_FILE = path.resolve(DATA_DIR, 'store.json');

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  locationChanges: true,
  appointments: true,
  promotions: true,
  posts: true,
  messages: true,
  loyalty: true,
};

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function createDefaultState(): DatabaseState {
  const now = new Date().toISOString();
  const workingHours: WorkingDay[] = [
    { dayOfWeek: 6, dayLabel: 'السبت', enabled: true, openTime: '10:00', closeTime: '22:00', breakStart: '14:00', breakEnd: '14:30' },
    { dayOfWeek: 0, dayLabel: 'الأحد', enabled: true, openTime: '10:00', closeTime: '22:00', breakStart: '14:00', breakEnd: '14:30' },
    { dayOfWeek: 1, dayLabel: 'الإثنين', enabled: true, openTime: '10:00', closeTime: '22:00', breakStart: '14:00', breakEnd: '14:30' },
    { dayOfWeek: 2, dayLabel: 'الثلاثاء', enabled: true, openTime: '10:00', closeTime: '22:00', breakStart: '14:00', breakEnd: '14:30' },
    { dayOfWeek: 3, dayLabel: 'الأربعاء', enabled: true, openTime: '10:00', closeTime: '22:00', breakStart: '14:00', breakEnd: '14:30' },
    { dayOfWeek: 4, dayLabel: 'الخميس', enabled: true, openTime: '10:00', closeTime: '22:00', breakStart: '14:00', breakEnd: '14:30' },
    { dayOfWeek: 5, dayLabel: 'الجمعة', enabled: false, openTime: '14:00', closeTime: '22:00', breakStart: '', breakEnd: '' },
  ];

  const services: Service[] = [
    {
      id: 'srv-haircut',
      name: 'قصة شعر',
      description: 'قصة شعر كلاسيكية أو عصرية متقنة مع تدرّج ناعم وتصفيف نهائي.',
      price: 25000,
      durationMinutes: 30,
      imageUrl: '/src/assets/images/service_haircut_fade_1798589700956.jpg',
      active: true,
      sortOrder: 1,
      createdAt: now,
    },
    {
      id: 'srv-beard',
      name: 'حلاقة ذقن',
      description: 'تحديد وحلاقة الذقن بالموس والمنشفة الساخنة مع عناية وترطيب البشرة.',
      price: 15000,
      durationMinutes: 20,
      imageUrl: '/src/assets/images/service_beard_grooming_1798589701251.jpg',
      active: true,
      sortOrder: 2,
      createdAt: now,
    },
    {
      id: 'srv-combo',
      name: 'قصة شعر وذقن',
      description: 'الباقة الكاملة: قصة شعر احترافية مع تحديد وتشذيب الذقن وتصفيف كامل.',
      price: 35000,
      durationMinutes: 45,
      imageUrl: '/src/assets/images/hero_barbershop_luxury_1798589699728.jpg',
      active: true,
      sortOrder: 3,
      createdAt: now,
    },
    {
      id: 'srv-kids',
      name: 'حلاقة أطفال',
      description: 'قصة شعر مريحة وأنيقة للأطفال بأدوات معقّمة واهتمام خاص.',
      price: 18000,
      durationMinutes: 25,
      imageUrl: null,
      active: true,
      sortOrder: 4,
      createdAt: now,
    },
  ];

  const barberProfile: BarberProfile = {
    displayName: 'أحمد سامر سليمان',
    bio: 'حلاق رجالي متخصص في القصات الكلاسيكية والتدرّجات العصرية وتشذيب الذقن الفاخر بين فرعي حمص والقدموس.',
    avatarUrl: '/src/assets/images/barber_portrait_ahmed_1798589699753.jpg',
    publicPhone: '',
    currentLocation: 'homs',
    locationUpdatedAt: now,
    locations: {
      homs: {
        key: 'homs',
        label: 'السكن الجامعي (حمص)',
        shortLabel: 'حمص',
        address: 'حمص - منطقة السكن الجامعي',
        latitude: 34.7145,
        longitude: 36.7099,
        notes: 'يتوفر الحجز المسبق طيلة أيام الدوام عند تواجد الحلاق في حمص.',
      },
      qadmus: {
        key: 'qadmus',
        label: 'القدموس',
        shortLabel: 'القدموس',
        address: 'القدموس - الشارع الرئيسي',
        latitude: 35.1006,
        longitude: 36.1583,
        notes: 'يرجى متابعة إشعارات تواجد الحلاق قبل الحجز.',
      },
    },
  };

  const settings: AppSettings = {
    timezone: 'Asia/Damascus',
    currency: 'ل.س',
    slotIntervalMinutes: 15,
    cancellationHoursLimit: 2,
    loyaltyEnabled: true,
    loyaltyRequiredPoints: 4,
    reminderMinutesBefore: 60,
  };

  return {
    users: [],
    barberProfile,
    settings,
    workingHours,
    blockedSlots: [],
    services,
    appointments: [],
    loyaltyCards: [],
    loyaltyTransactions: [],
    rewards: [],
    promotions: [],
    posts: [],
    conversations: [],
    messages: [],
    notifications: [],
    envPasswordAppliedHash: null,
  };
}

let cachedState: DatabaseState | null = null;
let writeQueue: Promise<unknown> = Promise.resolve();

function loadStateSync(): DatabaseState {
  ensureDirs();
  if (!fs.existsSync(DB_FILE)) {
    const initial = createDefaultState();
    saveStateSync(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseState>;
    const defaults = createDefaultState();
    return {
      ...defaults,
      ...parsed,
      barberProfile: {
        ...defaults.barberProfile,
        ...(parsed.barberProfile || {}),
        locations: {
          homs: { ...defaults.barberProfile.locations.homs, ...(parsed.barberProfile?.locations?.homs || {}) },
          qadmus: { ...defaults.barberProfile.locations.qadmus, ...(parsed.barberProfile?.locations?.qadmus || {}) },
        },
      },
      settings: { ...defaults.settings, ...(parsed.settings || {}) },
      workingHours: Array.isArray(parsed.workingHours) && parsed.workingHours.length === 7 ? parsed.workingHours : defaults.workingHours,
      blockedSlots: Array.isArray(parsed.blockedSlots) ? parsed.blockedSlots : [],
      services: Array.isArray(parsed.services) ? parsed.services : defaults.services,
      appointments: Array.isArray(parsed.appointments) ? parsed.appointments : [],
      loyaltyCards: Array.isArray(parsed.loyaltyCards) ? parsed.loyaltyCards : [],
      loyaltyTransactions: Array.isArray(parsed.loyaltyTransactions) ? parsed.loyaltyTransactions : [],
      rewards: Array.isArray(parsed.rewards) ? parsed.rewards : [],
      promotions: Array.isArray(parsed.promotions) ? parsed.promotions : [],
      posts: Array.isArray(parsed.posts) ? parsed.posts : [],
      conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      users: Array.isArray(parsed.users) ? parsed.users : [],
    };
  } catch {
    const backup = createDefaultState();
    saveStateSync(backup);
    return backup;
  }
}

function saveStateSync(state: DatabaseState): void {
  ensureDirs();
  const tmpFile = `${DB_FILE}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function getState(): DatabaseState {
  if (!cachedState) {
    cachedState = loadStateSync();
  }
  return cachedState;
}

export function syncEnvBarberAccount(): void {
  const state = getState();
  const envPass = process.env.BARBER_ADMIN_INITIAL_PASSWORD?.trim();
  if (!envPass) return;

  const envFingerprint = crypto.createHash('sha256').update(envPass).digest('hex');
  const existing = state.users.find((u) => u.role === 'barber');

  if (!existing) {
    const owner: StoredUser = {
      id: 'barber-owner',
      username: 'ahmed_barber',
      usernameLower: 'ahmed_barber',
      passwordHash: hashPassword(envPass),
      role: 'barber',
      tokenVersion: 1,
      firstName: 'أحمد',
      fatherName: 'سامر',
      lastName: 'سليمان',
      fullName: 'أحمد سامر سليمان',
      location: state.barberProfile.currentLocation,
      avatarUrl: state.barberProfile.avatarUrl,
      suspended: false,
      mustChangePassword: true,
      favoriteServiceIds: [],
      notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS },
      createdAt: new Date().toISOString(),
    };
    state.users.push(owner);
    state.envPasswordAppliedHash = envFingerprint;
    saveStateSync(state);
  } else if (state.envPasswordAppliedHash !== envFingerprint) {
    // Explicit env password overrides fallback credential when updated in Secrets
    existing.passwordHash = hashPassword(envPass);
    existing.mustChangePassword = true;
    existing.tokenVersion += 1;
    state.envPasswordAppliedHash = envFingerprint;
    saveStateSync(state);
  }
}

export function withTransaction<T>(fn: (state: DatabaseState) => T | Promise<T>): Promise<T> {
  const run = async (): Promise<T> => {
    const state = getState();
    const snapshot = JSON.stringify(state);
    try {
      const result = await fn(state);
      saveStateSync(state);
      return result;
    } catch (err) {
      // Roll back in-memory state cleanly on error
      cachedState = JSON.parse(snapshot) as DatabaseState;
      throw err;
    }
  };
  const next = writeQueue.then(run, run);
  writeQueue = next.catch(() => {});
  return next;
}

export function toSafeUser(u: StoredUser): SafeUser {
  return {
    id: u.id,
    username: u.username,
    role: u.role,
    firstName: u.firstName,
    fatherName: u.fatherName,
    lastName: u.lastName,
    fullName: u.fullName,
    location: u.location,
    avatarUrl: u.avatarUrl,
    suspended: u.suspended,
    mustChangePassword: u.mustChangePassword,
    favoriteServiceIds: u.favoriteServiceIds || [],
    notificationPrefs: u.notificationPrefs || { ...DEFAULT_NOTIFICATION_PREFS },
    createdAt: u.createdAt,
  };
}

export function createNotification(
  state: DatabaseState,
  input: {
    userId: string;
    category: AppNotification['category'];
    title: string;
    body: string;
    dedupKey?: string;
  }
): AppNotification | null {
  const user = state.users.find((u) => u.id === input.userId);
  if (!user) return null;
  const prefs = user.notificationPrefs || DEFAULT_NOTIFICATION_PREFS;
  if (input.category === 'location' && !prefs.locationChanges) return null;
  if (input.category === 'appointment' && !prefs.appointments) return null;
  if (input.category === 'promotion' && !prefs.promotions) return null;
  if (input.category === 'post' && !prefs.posts) return null;
  if (input.category === 'message' && !prefs.messages) return null;
  if (input.category === 'loyalty' && !prefs.loyalty) return null;

  if (input.dedupKey) {
    const duplicate = state.notifications.find(
      (n) => n.userId === input.userId && n.dedupKey === input.dedupKey
    );
    if (duplicate) return null;
  }

  const notif: AppNotification = {
    id: `ntf-${crypto.randomUUID()}`,
    userId: input.userId,
    category: input.category,
    title: input.title,
    body: input.body,
    read: false,
    dedupKey: input.dedupKey || null,
    createdAt: new Date().toISOString(),
  };
  state.notifications.unshift(notif);
  // Keep history bounded cleanly
  if (state.notifications.length > 2000) {
    state.notifications = state.notifications.slice(0, 2000);
  }
  return notif;
}

export function buildConversationSummaries(
  state: DatabaseState,
  forRole: UserRole,
  userId: string
): ConversationSummary[] {
  const list =
    forRole === 'barber'
      ? state.conversations
      : state.conversations.filter((c) => c.customerId === userId);

  return list
    .map((conv) => {
      const customer = state.users.find((u) => u.id === conv.customerId);
      const msgs = state.messages
        .filter((m) => m.conversationId === conv.id)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      const last = msgs[msgs.length - 1];
      const unreadCount = msgs.filter((m) =>
        forRole === 'barber' ? !m.readByBarber : !m.readByCustomer
      ).length;
      return {
        id: conv.id,
        customerId: conv.customerId,
        customerName: customer?.fullName || 'عميل',
        customerUsername: customer?.username || '',
        customerAvatar: customer?.avatarUrl || null,
        lastMessageText: last ? (last.text || (last.imageUrl ? 'صورة مرفقة' : '')) : 'لا توجد رسائل بعد',
        lastMessageAt: last ? last.createdAt : conv.updatedAt,
        unreadCount,
      };
    })
    .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
}

export function saveUploadedImage(dataUrl: string): string {
  if (typeof dataUrl !== 'string' || dataUrl.length === 0) {
    throw new Error('بيانات الصورة غير صالحة.');
  }
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  if (!match) {
    throw new Error('يرجى اختيار صورة بصيغة JPG أو PNG أو WEBP فقط.');
  }
  const mime = match[1];
  const base64 = match[2].replace(/\s+/g, '');
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length > 4 * 1024 * 1024) {
    throw new Error('حجم الصورة يجب ألا يتجاوز 4 ميجابايت.');
  }
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const filename = `${crypto.randomUUID()}.${ext}`;
  ensureDirs();
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('مسار الملف غير صالح.');
  }
  fs.writeFileSync(resolved, buffer);
  return `/api/uploads/${filename}`;
}

export function validateSafeMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/api/uploads/') || trimmed.startsWith('/src/assets/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export function getLocalNow(timeZone: string): {
  dateStr: string;
  timeStr: string;
  minutesNow: number;
  dayOfWeek: number;
} {
  const now = new Date();
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      weekday: 'short',
    }).formatToParts(now);
  } catch {
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      weekday: 'short',
    }).formatToParts(now);
  }
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const hour = map.hour === '24' ? '00' : map.hour;
  const dateStr = `${map.year}-${map.month}-${map.day}`;
  const timeStr = `${hour}:${map.minute}`;
  const minutesNow = Number(hour) * 60 + Number(map.minute);
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return {
    dateStr,
    timeStr,
    minutesNow,
    dayOfWeek: weekdayMap[map.weekday] ?? now.getDay(),
  };
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

export function minutesToTime(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function dayOfWeekForDateStr(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}
