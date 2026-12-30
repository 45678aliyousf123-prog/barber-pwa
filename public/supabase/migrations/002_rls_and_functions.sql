-- =====================================================================
-- أحمد سامر سليمان - Barber | RLS Policies & Secure RPCs (Migration 002)
-- =====================================================================

create or replace function public.is_barber()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'barber'
      and suspended = false
  );
$$;

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.customer_profiles enable row level security;
alter table public.barber_profiles enable row level security;
alter table public.business_locations enable row level security;
alter table public.app_settings enable row level security;
alter table public.working_hours enable row level security;
alter table public.blocked_time_slots enable row level security;
alter table public.services enable row level security;
alter table public.appointments enable row level security;
alter table public.loyalty_cards enable row level security;
alter table public.loyalty_transactions enable row level security;
alter table public.rewards enable row level security;
alter table public.promotions enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_comments enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;

-- profiles: users read own profile; barber reads all; no client role escalation
create policy "profiles_select_own_or_barber" on public.profiles
  for select using (id = auth.uid() or public.is_barber());
create policy "profiles_update_own_safe" on public.profiles
  for update using (id = auth.uid())
  with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));

-- customer_profiles
create policy "customer_profiles_select" on public.customer_profiles
  for select using (user_id = auth.uid() or public.is_barber());
create policy "customer_profiles_update_own" on public.customer_profiles
  for update using (user_id = auth.uid());

-- public shop read tables
create policy "barber_profiles_public_read" on public.barber_profiles for select using (true);
create policy "barber_profiles_admin_write" on public.barber_profiles for all using (public.is_barber());

create policy "locations_public_read" on public.business_locations for select using (true);
create policy "locations_admin_write" on public.business_locations for all using (public.is_barber());

create policy "settings_public_read" on public.app_settings for select using (true);
create policy "settings_admin_write" on public.app_settings for all using (public.is_barber());

create policy "working_hours_public_read" on public.working_hours for select using (true);
create policy "working_hours_admin_write" on public.working_hours for all using (public.is_barber());

create policy "blocked_slots_read" on public.blocked_time_slots for select using (true);
create policy "blocked_slots_admin_write" on public.blocked_time_slots for all using (public.is_barber());

create policy "services_read" on public.services for select using (active = true or public.is_barber());
create policy "services_admin_write" on public.services for all using (public.is_barber());

-- appointments
create policy "appointments_select" on public.appointments
  for select using (customer_id = auth.uid() or public.is_barber());
create policy "appointments_insert_customer" on public.appointments
  for insert with check (customer_id = auth.uid() and status = 'pending' and loyalty_awarded = false);
create policy "appointments_barber_manage" on public.appointments
  for update using (public.is_barber());

-- loyalty (server-side functions only mutate points)
create policy "loyalty_cards_select" on public.loyalty_cards
  for select using (customer_id = auth.uid() or public.is_barber());
create policy "loyalty_tx_select" on public.loyalty_transactions
  for select using (customer_id = auth.uid() or public.is_barber());
create policy "rewards_select" on public.rewards
  for select using (customer_id = auth.uid() or public.is_barber());

-- promotions
create policy "promotions_read_active" on public.promotions
  for select using ((active = true and end_date >= current_date) or public.is_barber());
create policy "promotions_admin_write" on public.promotions
  for all using (public.is_barber());

-- posts, likes, comments
create policy "posts_read" on public.posts for select using (true);
create policy "posts_admin_write" on public.posts for all using (public.is_barber());

create policy "post_likes_read" on public.post_likes for select using (true);
create policy "post_likes_own" on public.post_likes for all using (user_id = auth.uid());

create policy "post_comments_read" on public.post_comments for select using (true);
create policy "post_comments_insert" on public.post_comments for insert with check (user_id = auth.uid());
create policy "post_comments_delete" on public.post_comments
  for delete using (user_id = auth.uid() or public.is_barber());

-- STRICT PRIVATE MESSAGING ISOLATION
create policy "conversations_select" on public.conversations
  for select using (customer_id = auth.uid() or public.is_barber());
create policy "conversations_insert_own" on public.conversations
  for insert with check (customer_id = auth.uid());

create policy "messages_select" on public.messages
  for select using (
    public.is_barber()
    or exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id and c.customer_id = auth.uid()
    )
  );
create policy "messages_insert" on public.messages
  for insert with check (
    sender_id = auth.uid()
    and (
      public.is_barber()
      or exists (
        select 1 from public.conversations c
        where c.id = messages.conversation_id and c.customer_id = auth.uid()
      )
    )
  );

-- notifications
create policy "notifications_select_own" on public.notifications
  for select using (user_id = auth.uid());
create policy "notifications_update_own" on public.notifications
  for update using (user_id = auth.uid());

-- =====================================================================
-- ATOMIC SERVER-SIDE FUNCTION: Complete Appointment & Award Loyalty Point
-- =====================================================================
create or replace function public.complete_appointment_and_award_loyalty(p_appointment_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_apt public.appointments%rowtype;
  v_settings public.app_settings%rowtype;
  v_card public.loyalty_cards%rowtype;
  v_reward_earned boolean := false;
begin
  if not public.is_barber() then
    raise exception 'Unauthorized: barber role required';
  end if;

  select * into v_apt from public.appointments where id = p_appointment_id for update;
  if not found then
    raise exception 'Appointment not found';
  end if;

  select * into v_settings from public.app_settings where id = 1;

  update public.appointments
  set status = 'completed', updated_at = now()
  where id = p_appointment_id;

  if v_settings.loyalty_enabled and not v_apt.loyalty_awarded then
    insert into public.loyalty_cards (customer_id)
    values (v_apt.customer_id)
    on conflict (customer_id) do nothing;

    select * into v_card from public.loyalty_cards where customer_id = v_apt.customer_id for update;

    update public.loyalty_cards
    set points = points + 1,
        total_completed_haircuts = total_completed_haircuts + 1,
        updated_at = now()
    where customer_id = v_apt.customer_id
    returning * into v_card;

    update public.appointments set loyalty_awarded = true where id = p_appointment_id;

    insert into public.loyalty_transactions (customer_id, delta, balance_after, type, reason, appointment_id, actor_id)
    values (
      v_apt.customer_id,
      1,
      v_card.points,
      'appointment_completed',
      'إتمام موعد: ' || v_apt.service_name,
      p_appointment_id,
      auth.uid()
    );

    if v_card.points >= v_settings.loyalty_required_points then
      update public.loyalty_cards
      set points = points - v_settings.loyalty_required_points,
          total_rewards_earned = total_rewards_earned + 1,
          updated_at = now()
      where customer_id = v_apt.customer_id;

      insert into public.rewards (customer_id, title, status)
      values (v_apt.customer_id, 'حلاقة مجانية', 'earned');

      v_reward_earned := true;
    end if;
  end if;

  return jsonb_build_object('ok', true, 'reward_earned', v_reward_earned);
end;
$$;
