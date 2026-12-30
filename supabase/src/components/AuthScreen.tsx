import React, { useState } from 'react';
import { Eye, EyeOff, Lock, MapPin, Navigation, Scissors, ShieldCheck, User } from 'lucide-react';
import type { BarberProfile, LocationKey, SafeUser } from '../../shared/types';
import { api, setMemoryToken } from '../lib/api';
import { APP_ICON_IMAGE, detectNearestLocation, HERO_IMAGE } from '../lib/format';
import { SafeImage, ThemeToggle } from './ui/Primitives';

type AuthMode = 'welcome' | 'login' | 'register' | 'barber-setup';

export const AuthScreen: React.FC<{
  barberSetupRequired: boolean;
  barberProfile: BarberProfile;
  dark: boolean;
  onToggleDark: () => void;
  onAuthenticated: (user: SafeUser) => void;
  onBarberClaimed: () => void;
  onToast: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}> = ({
  barberSetupRequired,
  barberProfile,
  dark,
  onToggleDark,
  onAuthenticated,
  onBarberClaimed,
  onToast,
}) => {
  const [mode, setMode] = useState<AuthMode>('welcome');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPass, setShowPass] = useState(false);

  // Login
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register (strictly NO phone number, NO SMS, NO OTP)
  const [firstName, setFirstName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [lastName, setLastName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');

  // First-run barber setup
  const [ownerUsername, setOwnerUsername] = useState('ahmed_barber');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [ownerConfirm, setOwnerConfirm] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api<{ user: SafeUser; token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: loginUsername, password: loginPassword }),
      });
      setMemoryToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (regPassword !== regConfirm) {
      setError('كلمتا المرور غير متطابقتين.');
      return;
    }
    setBusy(true);
    try {
      const res = await api<{ user: SafeUser; token: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          firstName,
          fatherName,
          lastName,
          username: regUsername,
          password: regPassword,
          confirmPassword: regConfirm,
        }),
      });
      setMemoryToken(res.token);
      onToast('تم إنشاء حسابك وبطاقة الولاء بنجاح.', 'success');
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إنشاء الحساب.');
    } finally {
      setBusy(false);
    }
  };

  const handleBarberSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (ownerPassword !== ownerConfirm) {
      setError('كلمتا المرور غير متطابقتين.');
      return;
    }
    setBusy(true);
    try {
      const res = await api<{ user: SafeUser; token: string }>('/api/auth/barber-setup', {
        method: 'POST',
        body: JSON.stringify({
          username: ownerUsername,
          password: ownerPassword,
          confirmPassword: ownerConfirm,
        }),
      });
      setMemoryToken(res.token);
      onBarberClaimed();
      onToast('تم تفعيل حساب الحلاق بنجاح.', 'success');
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إعداد حساب الحلاق.');
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (next: AuthMode) => {
    setError(null);
    setMode(next);
  };

  const inputCls =
    'w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#19191f] px-4 py-3 text-sm text-[#181715] dark:text-[#f2efe8] placeholder:text-black/40 dark:placeholder:text-white/35 focus:border-[#c9a24b] focus:outline-none transition-colors';

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#f6f4ef] dark:bg-[#0a0a0c]">
      {/* Right (visual side in RTL desktop) */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#0a0a0c] p-12 text-[#f2efe8]">
        <SafeImage
          src={HERO_IMAGE}
          alt="صالون أحمد سامر سليمان"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0c] via-[#0a0a0c]/55 to-[#0a0a0c]/45" />

        <div className="relative z-10 flex items-center gap-3">
          <SafeImage
            src={APP_ICON_IMAGE}
            alt="شعار الصالون"
            className="h-12 w-12 rounded-2xl object-cover border border-[#c9a24b]/35"
          />
          <span className="font-display-ar text-xl font-bold gold-shimmer-text">
            {barberProfile.displayName}
          </span>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <h1 className="font-display-ar text-5xl font-bold leading-tight text-balance">
            أناقة الحلاقة الرجالية في حمص والقدموس
          </h1>
          <p className="text-base text-[#d5d9e2] leading-relaxed">
            احجز موعدك بدقة بدون انتظار، تابع تواجد الحلاق لحظة بلحظة، واجمع نقاطك للحصول على حلاقة مجانية.
          </p>
          <div className="flex items-center gap-4 pt-2 text-xs text-[#e0be6d]">
            <span>القدموس</span>
            <span aria-hidden="true">·</span>
            <span>السكن الجامعي (حمص)</span>
            <span aria-hidden="true">·</span>
            <span>بطاقة ولاء رقمية</span>
          </div>
        </div>
      </div>

      {/* Left (interactive auth side) */}
      <div className="flex flex-col justify-between p-5 sm:p-10 lg:p-14">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:hidden">
            <SafeImage
              src={APP_ICON_IMAGE}
              alt="شعار الصالون"
              className="h-10 w-10 rounded-xl object-cover border border-[#c9a24b]/30"
            />
            <span className="font-display-ar text-lg font-bold gold-shimmer-text">
              {barberProfile.displayName}
            </span>
          </div>
          <div className="hidden lg:block" />
          <ThemeToggle dark={dark} onToggle={onToggleDark} />
        </div>

        <div className="mx-auto w-full max-w-md py-8 animate-fade-rise">
          {mode === 'welcome' && (
            <div className="space-y-6">
              <div className="lg:hidden relative h-48 overflow-hidden rounded-3xl border border-[#c9a24b]/25">
                <SafeImage
                  src={HERO_IMAGE}
                  alt="صالون أحمد سامر سليمان"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent flex flex-col justify-end p-5 text-white">
                  <p className="text-xs text-[#e0be6d]">Barber Shop</p>
                  <h1 className="font-display-ar text-3xl font-bold leading-snug">
                    {barberProfile.displayName}
                  </h1>
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="font-display-ar text-3xl sm:text-4xl font-bold">
                  أهلاً بك
                </h2>
                <p className="text-sm text-[#5c5a55] dark:text-[#b2b7c3] leading-relaxed">
                  الحلاق متواجد حالياً في{' '}
                  <strong className="text-[#8a6a1e] dark:text-[#e0be6d]">
                    {barberProfile.locations[barberProfile.currentLocation].label}
                  </strong>
                  . سجّل دخولك أو أنشئ حسابك الجديد باسم المستخدم خلال ثوانٍ.
                </p>
              </div>

              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="w-full min-h-[50px] rounded-xl bg-gradient-to-l from-[#d6b159] to-[#a98330] text-[#0a0a0c] font-bold text-sm hover:brightness-105 active:scale-[0.99] transition"
                >
                  تسجيل الدخول
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="w-full min-h-[50px] rounded-xl border border-[#c9a24b]/45 bg-transparent text-[#8a6a1e] dark:text-[#e0be6d] font-bold text-sm hover:bg-[#c9a24b]/10 active:scale-[0.99] transition"
                >
                  إنشاء حساب جديد
                </button>
              </div>

              {barberSetupRequired && (
                <div className="rounded-2xl border border-[#c9a24b]/35 bg-[#c9a24b]/[0.07] p-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#8a6a1e] dark:text-[#e0be6d]">
                    <ShieldCheck className="h-4 w-4" />
                    <span>إعداد حساب مالك الصالون لأول مرة</span>
                  </div>
                  <p className="text-xs text-[#5c5a55] dark:text-[#b2b7c3] leading-relaxed">
                    لم يتم ضبط كلمة مرور حساب الحلاق ({barberProfile.displayName}) على الخادم بعد. يمكنك تفعيل الحساب الآن لمرة واحدة فقط.
                  </p>
                  <button
                    type="button"
                    onClick={() => switchMode('barber-setup')}
                    className="text-xs font-bold text-[#8a6a1e] dark:text-[#e0be6d] underline underline-offset-4 pt-1"
                  >
                    إعداد حساب الحلاق الآن
                  </button>
                </div>
              )}

              <p className="text-xs text-center text-[#5c5a55] dark:text-[#8c92a0]">
                التسجيل يتم باسم المستخدم وكلمة المرور فقط — لا نطلب رقم هاتف.
              </p>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <h2 className="font-display-ar text-3xl font-bold">تسجيل الدخول</h2>
                <p className="mt-1 text-sm text-[#5c5a55] dark:text-[#b2b7c3]">
                  أدخل اسم المستخدم وكلمة المرور للمتابعة.
                </p>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-200">
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-sm font-medium">اسم المستخدم</label>
                <div className="relative">
                  <User className="absolute right-3.5 top-3.5 h-4 w-4 text-black/40 dark:text-white/40" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    placeholder="مثال: ahmad_homs"
                    className={`${inputCls} pr-10`}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium">كلمة المرور</label>
                <div className="relative">
                  <Lock className="absolute right-3.5 top-3.5 h-4 w-4 text-black/40 dark:text-white/40" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="أدخل كلمة المرور"
                    className={`${inputCls} pr-10 pl-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    className="absolute left-2 top-1.5 h-9 w-9 flex items-center justify-center rounded-lg text-black/50 dark:text-white/50 hover:text-[#c9a24b]"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[48px] rounded-xl bg-gradient-to-l from-[#d6b159] to-[#a98330] text-[#0a0a0c] font-bold text-sm disabled:opacity-60 transition"
              >
                {busy ? 'جارٍ التحقق...' : 'دخول'}
              </button>

              <div className="flex items-center justify-between text-xs pt-2">
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="text-[#8a6a1e] dark:text-[#e0be6d] hover:underline"
                >
                  إنشاء حساب جديد
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('welcome')}
                  className="text-[#5c5a55] dark:text-[#b2b7c3] hover:underline"
                >
                  رجوع
                </button>
              </div>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <h2 className="font-display-ar text-3xl font-bold">إنشاء حساب جديد</h2>
                <p className="mt-1 text-sm text-[#5c5a55] dark:text-[#b2b7c3]">
                  التسجيل بدون رقم هاتف. سيتم إنشاء بطاقة الولاء الرقمية تلقائياً.
                </p>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-200">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium">الاسم الأول</label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="محمد"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium">اسم الأب</label>
                  <input
                    type="text"
                    required
                    value={fatherName}
                    onChange={(e) => setFatherName(e.target.value)}
                    placeholder="سامر"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium">الكنية</label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="علي"
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium">اسم المستخدم (فريد)</label>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={regUsername}
                  onChange={(e) => setRegUsername(e.target.value)}
                  placeholder="مثال: mohammad_ali"
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium">كلمة المرور</label>
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="6 أحرف على الأقل"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium">تأكيد كلمة المرور</label>
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={regConfirm}
                    onChange={(e) => setRegConfirm(e.target.value)}
                    placeholder="أعد كتابتها"
                    className={inputCls}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[48px] rounded-xl bg-gradient-to-l from-[#d6b159] to-[#a98330] text-[#0a0a0c] font-bold text-sm disabled:opacity-60 transition"
              >
                {busy ? 'جارٍ إنشاء الحساب...' : 'إنشاء الحساب'}
              </button>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="text-[#8a6a1e] dark:text-[#e0be6d] hover:underline"
                >
                  لديّ حساب مسبقاً
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('welcome')}
                  className="text-[#5c5a55] dark:text-[#b2b7c3] hover:underline"
                >
                  رجوع
                </button>
              </div>
            </form>
          )}

          {mode === 'barber-setup' && (
            <form onSubmit={handleBarberSetup} className="space-y-4">
              <div>
                <h2 className="font-display-ar text-3xl font-bold">إعداد حساب الحلاق</h2>
                <p className="mt-1 text-sm text-[#5c5a55] dark:text-[#b2b7c3]">
                  خطوة لمرة واحدة لتأمين لوحة إدارة {barberProfile.displayName} بكلمة مرور خاصة.
                </p>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-200">
                  {error}
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-medium">اسم مستخدم الحلاق</label>
                <input
                  type="text"
                  required
                  value={ownerUsername}
                  onChange={(e) => setOwnerUsername(e.target.value)}
                  className={inputCls}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium">كلمة المرور</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={ownerPassword}
                  onChange={(e) => setOwnerPassword(e.target.value)}
                  placeholder="اختر كلمة مرور قوية"
                  className={inputCls}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium">تأكيد كلمة المرور</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={ownerConfirm}
                  onChange={(e) => setOwnerConfirm(e.target.value)}
                  placeholder="أعد كتابة كلمة المرور"
                  className={inputCls}
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[48px] rounded-xl bg-gradient-to-l from-[#d6b159] to-[#a98330] text-[#0a0a0c] font-bold text-sm disabled:opacity-60 transition"
              >
                {busy ? 'جارٍ الحفظ...' : 'تفعيل حساب الحلاق'}
              </button>

              <button
                type="button"
                onClick={() => switchMode('welcome')}
                className="w-full text-center text-xs text-[#5c5a55] dark:text-[#b2b7c3] hover:underline"
              >
                رجوع
              </button>
            </form>
          )}
        </div>

        <footer className="text-xs text-[#5c5a55] dark:text-[#8c92a0] flex items-center justify-between">
          <span>{barberProfile.displayName}</span>
          <span>القدموس · حمص</span>
        </footer>
      </div>
    </div>
  );
};

export const ForceChangePasswordScreen: React.FC<{
  user: SafeUser;
  onChanged: (u: SafeUser) => void;
  onLogout: () => void;
}> = ({ user, onChanged, onLogout }) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api<{ user: SafeUser; token: string }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      setMemoryToken(res.token);
      onChanged(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تغيير كلمة المرور.');
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#19191f] px-4 py-3 text-sm focus:border-[#c9a24b] focus:outline-none';

  return (
    <div className="min-h-screen flex items-center justify-center p-5 bg-[#f6f4ef] dark:bg-[#0a0a0c]">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-3xl surface-card border p-6 sm:p-8 space-y-5"
      >
        <div className="space-y-1">
          <div className="text-[#c9a24b] mb-2">
            <ShieldCheck className="h-8 w-8" />
          </div>
          <h2 className="font-display-ar text-3xl font-bold">تغيير كلمة المرور الأولية</h2>
          <p className="text-sm text-[#5c5a55] dark:text-[#b2b7c3]">
            مرحباً {user.fullName}. لحماية حسابك الإداري، يرجى تعيين كلمة مرور جديدة خاصة بك قبل المتابعة.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-200">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <input
            type="password"
            required
            placeholder="كلمة المرور الأولية الحالية"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className={inputCls}
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="كلمة المرور الجديدة (6 أحرف على الأقل)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className={inputCls}
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="تأكيد كلمة المرور الجديدة"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className={inputCls}
          />
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full min-h-[48px] rounded-xl bg-gradient-to-l from-[#d6b159] to-[#a98330] text-[#0a0a0c] font-bold text-sm disabled:opacity-60"
        >
          {busy ? 'جارٍ التحديث...' : 'حفظ ومتابعة إلى لوحة الإدارة'}
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="w-full text-xs text-[#5c5a55] dark:text-[#b2b7c3] hover:underline"
        >
          تسجيل الخروج
        </button>
      </form>
    </div>
  );
};

export const LocationSelectionScreen: React.FC<{
  barberProfile: BarberProfile;
  onSelect: (loc: LocationKey) => Promise<void>;
  onToast: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}> = ({ barberProfile, onSelect, onToast }) => {
  const [busy, setBusy] = useState<LocationKey | null>(null);
  const [locating, setLocating] = useState(false);

  const pick = async (loc: LocationKey) => {
    setBusy(loc);
    try {
      await onSelect(loc);
    } finally {
      setBusy(null);
    }
  };

  const detectGps = () => {
    if (!navigator.geolocation) {
      onToast('المتصفح لا يدعم تحديد الموقع التلقائي، يمكنك الاختيار يدوياً.', 'info');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nearest = detectNearestLocation(
          pos.coords.latitude,
          pos.coords.longitude,
          barberProfile.locations.homs,
          barberProfile.locations.qadmus
        );
        setLocating(false);
        onToast(
          `أقرب موقع إليك هو ${nearest === 'homs' ? 'حمص' : 'القدموس'}. تم الاختيار.`,
          'success'
        );
        void pick(nearest);
      },
      () => {
        setLocating(false);
        onToast('لم يتم منح إذن الموقع، يرجى اختيار موقعك يدوياً.', 'info');
      },
      { timeout: 8000 }
    );
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-5 bg-[#f6f4ef] dark:bg-[#0a0a0c]">
      <div className="w-full max-w-md rounded-3xl surface-card border p-6 sm:p-8 space-y-6 animate-fade-rise">
        <div className="text-center space-y-2">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-[#c9a24b]/15 text-[#c9a24b] flex items-center justify-center">
            <MapPin className="h-7 w-7" />
          </div>
          <h2 className="font-display-ar text-3xl font-bold">اختر موقعك الحالي</h2>
          <p className="text-sm text-[#5c5a55] dark:text-[#b2b7c3]">
            لنُخبرك فوراً عند تواجد الحلاق {barberProfile.displayName} في منطقتك. يمكنك تغيير الموقع لاحقاً في أي وقت.
          </p>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void pick('qadmus')}
            className="w-full min-h-[60px] rounded-2xl border border-[#c9a24b]/40 bg-[#c9a24b]/10 hover:bg-[#c9a24b]/20 px-5 py-4 flex items-center justify-between transition"
          >
            <span className="font-bold text-base">أنا في القدموس</span>
            <Scissors className="h-5 w-5 text-[#c9a24b]" />
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void pick('homs')}
            className="w-full min-h-[60px] rounded-2xl border border-[#c9a24b]/40 bg-[#c9a24b]/10 hover:bg-[#c9a24b]/20 px-5 py-4 flex items-center justify-between transition"
          >
            <span className="font-bold text-base">أنا في حمص</span>
            <Scissors className="h-5 w-5 text-[#c9a24b]" />
          </button>
        </div>

        <button
          type="button"
          disabled={locating || busy !== null}
          onClick={detectGps}
          className="w-full min-h-[44px] rounded-xl border border-black/15 dark:border-white/15 flex items-center justify-center gap-2 text-sm text-[#5c5a55] dark:text-[#d5d9e2] hover:border-[#c9a24b]/50 transition"
        >
          <Navigation className="h-4 w-4" />
          {locating ? 'جارٍ تحديد موقعك...' : 'تحديد الموقع تلقائياً عبر GPS (اختياري)'}
        </button>
      </div>
    </div>
  );
};
