-- =====================================================================
-- أحمد سامر سليمان - Barber | Supabase PostgreSQL Schema (Migration 001)
-- =====================================================================

create extension if not exists "pgcrypto";
create extension if not exists "btree_gist";

create type public.user_role as enum ('customer', 'barber');
create type public.location_key as enum ('homs', 'qadmus');
create type public.appointment_status as enum ('pending', 'confirmed', 'completed', 'cancelled');
create type public.reward_status as enum ('earned', 'redeemed');
create type public.loyalty_tx_type as enum (
  'appointment_completed',
  'manual_add',
  'manual_deduct',
  'reward_earned'
);

-- 1. profiles (linked to auth.users; username is unique identifier)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  role public.user_role not null default 'customer',
  full_name text not null,
  avatar_url text,
  suspended boolean not null default false,
  must_change_password boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint username_format check (char_length(username) between 3 and 32)
);

create unique index idx_profiles_username_lower on public.profiles (lower(username));

-- 2. customer_profiles (NO phone number required or collected)
create table public.customer_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  first_name text not null,
  father_name text not null,
  last_name text not null,
  location public.location_key,
  favorite_service_ids uuid[] not null default '{}',
  notification_prefs jsonb not null default '{
    "locationChanges": true,
    "appointments": true,
    "promotions": true,
    "posts": true,
    "messages": true,
    "loyalty": true
  }'::jsonb,
  expo_push_token text,
  updated_at timestamptz not null default now()
);

-- 3. barber_profiles
create table public.barber_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  display_name text not null default 'أحمد سامر سليمان',
  bio text not null default '',
  public_phone text,
  current_location public.location_key not null default 'homs',
  location_updated_at timestamptz not null default now(),
  expo_push_token text
);

-- 4. business_locations (separate Homs & Qadmus map coordinates)
create table public.business_locations (
  key public.location_key primary key,
  label text not null,
  short_label text not null,
  address text not null default '',
  latitude double precision not null,
  longitude double precision not null,
  notes text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.business_locations (key, label, short_label, address, latitude, longitude)
values
  ('homs', 'السكن الجامعي (حمص)', 'حمص', 'حمص - منطقة السكن الجامعي', 34.7145, 36.7099),
  ('qadmus', 'القدموس', 'القدموس', 'القدموس - الشارع الرئيسي', 35.1006, 36.1583)
on conflict (key) do nothing;

-- 5. app_settings (singleton)
create table public.app_settings (
  id integer primary key default 1 check (id = 1),
  timezone text not null default 'Asia/Damascus',
  currency text not null default 'ل.س',
  slot_interval_minutes integer not null default 15 check (slot_interval_minutes between 5 and 120),
  cancellation_hours_limit integer not null default 2 check (cancellation_hours_limit between 0 and 72),
  loyalty_enabled boolean not null default true,
  loyalty_required_points integer not null default 4 check (loyalty_required_points between 1 and 50),
  reminder_minutes_before integer not null default 60,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (id) values (1) on conflict (id) do nothing;

-- 6. working_hours
create table public.working_hours (
  day_of_week integer primary key check (day_of_week between 0 and 6),
  day_label text not null,
  enabled boolean not null default true,
  open_time time not null default '10:00',
  close_time time not null default '22:00',
  break_start time,
  break_end time
);

-- 7. blocked_time_slots (holidays & exceptional unavailable periods)
create table public.blocked_time_slots (
  id uuid primary key default gen_random_uuid(),
  block_date date not null,
  full_day boolean not null default false,
  start_time time,
  end_time time,
  reason text not null default 'غير متاح',
  created_at timestamptz not null default now()
);

create index idx_blocked_date on public.blocked_time_slots (block_date);

-- 8. services
create table public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  price numeric(12, 2) not null check (price >= 0),
  duration_minutes integer not null check (duration_minutes between 5 and 240),
  image_url text,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 9. appointments (DATABASE-LEVEL OVERLAP PREVENTION)
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete restrict,
  service_name text not null,
  price numeric(12, 2) not null,
  discount_percent integer not null default 0,
  final_price numeric(12, 2) not null,
  duration_minutes integer not null,
  location public.location_key not null,
  slot_range tsrange not null,
  status public.appointment_status not null default 'pending',
  notes text not null default '',
  loyalty_awarded boolean not null default false,
  rating integer check (rating between 1 and 5),
  review text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint no_overlapping_active_appointments
    exclude using gist (slot_range with &&)
    where (status in ('pending', 'confirmed'))
);

create index idx_appointments_customer on public.appointments (customer_id, created_at desc);
create index idx_appointments_status on public.appointments (status);

-- 10. loyalty_cards
create table public.loyalty_cards (
  customer_id uuid primary key references public.profiles(id) on delete cascade,
  points integer not null default 0 check (points >= 0),
  total_completed_haircuts integer not null default 0,
  total_rewards_earned integer not null default 0,
  updated_at timestamptz not null default now()
);

-- 11. loyalty_transactions (immutable audit ledger)
create table public.loyalty_transactions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  delta integer not null,
  balance_after integer not null,
  type public.loyalty_tx_type not null,
  reason text not null,
  appointment_id uuid references public.appointments(id) on delete set null,
  actor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index idx_loyalty_unique_appointment_award
  on public.loyalty_transactions (appointment_id)
  where (type = 'appointment_completed' and appointment_id is not null);

-- 12. rewards
create table public.rewards (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'حلاقة مجانية',
  status public.reward_status not null default 'earned',
  earned_at timestamptz not null default now(),
  redeemed_at timestamptz
);

-- 13. promotions
create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  discount_percent integer not null check (discount_percent between 1 and 100),
  start_date date not null,
  end_date date not null,
  service_ids uuid[] not null default '{}',
  image_url text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

-- 14. posts
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '',
  images text[] not null default '{}',
  video_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 15. post_likes
create table public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- 16. post_comments
create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

-- 17. conversations (strictly one private thread per customer with the barber)
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null unique references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 18. messages
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  text text not null default '',
  image_url text,
  read_by_barber boolean not null default false,
  read_by_customer boolean not null default false,
  created_at timestamptz not null default now()
);

create index idx_messages_conversation on public.messages (conversation_id, created_at asc);

-- 19. notifications
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null,
  title text not null,
  body text not null,
  read boolean not null default false,
  dedup_key text,
  created_at timestamptz not null default now()
);

create unique index idx_notifications_dedup
  on public.notifications (user_id, dedup_key)
  where (dedup_key is not null);
