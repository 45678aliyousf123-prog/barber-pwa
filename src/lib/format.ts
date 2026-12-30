import type { AppointmentStatus, LocationKey } from '../../shared/types';

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  pending: 'قيد الانتظار',
  confirmed: 'مؤكد',
  completed: 'مكتمل',
  cancelled: 'ملغي',
};

export const STATUS_TEXT_CLASS: Record<AppointmentStatus, string> = {
  pending: 'text-amber-600 dark:text-amber-400',
  confirmed: 'text-sky-600 dark:text-sky-400',
  completed: 'text-emerald-600 dark:text-emerald-400',
  cancelled: 'text-rose-600 dark:text-rose-400',
};

export function formatPrice(amount: number, currency = 'ل.س'): string {
  return `${Number(amount || 0).toLocaleString('en-US')} ${currency}`;
}

export function formatDateAr(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  try {
    return new Intl.DateTimeFormat('ar-SY', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(dt);
  } catch {
    return dateStr;
  }
}

export function formatDateTimeAr(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-SY', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatTime12Ar(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  if (Number.isNaN(h)) return hhmm;
  const suffix = h >= 12 ? 'م' : 'ص';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

export function locationShort(loc: LocationKey | null | undefined): string {
  if (loc === 'homs') return 'حمص';
  if (loc === 'qadmus') return 'القدموس';
  return 'غير محدد';
}

export function locationFull(loc: LocationKey | null | undefined): string {
  if (loc === 'homs') return 'السكن الجامعي (حمص)';
  if (loc === 'qadmus') return 'القدموس';
  return 'لم يتم تحديد الموقع';
}

export function detectNearestLocation(
  lat: number,
  lon: number,
  homs: { latitude: number; longitude: number },
  qadmus: { latitude: number; longitude: number }
): LocationKey {
  const dist = (aLat: number, aLon: number, bLat: number, bLon: number) => {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(bLat - aLat);
    const dLon = toRad(bLon - aLon);
    const s =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(s));
  };
  return dist(lat, lon, homs.latitude, homs.longitude) <=
    dist(lat, lon, qadmus.latitude, qadmus.longitude)
    ? 'homs'
    : 'qadmus';
}

export function sanitizeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
    return null;
  } catch {
    return null;
  }
}

export function formatPhoneForTel(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}

export const HERO_IMAGE = '/src/assets/images/hero_barbershop_luxury_1798589699728.jpg';
export const BARBER_PORTRAIT_IMAGE = '/src/assets/images/barber_portrait_ahmed_1798589699753.jpg';
export const APP_ICON_IMAGE = '/src/assets/images/app_icon_barber_gold_1798589700993.jpg';
