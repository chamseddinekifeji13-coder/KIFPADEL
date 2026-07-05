-- B4: Paiement inscription tournoi (wallet KIF + sur place) avec écriture ledger club.

alter table public.tournament_entries
  add column if not exists payment_method text,
  add column if not exists paid_amount numeric(12, 2),
  add column if not exists paid_at timestamptz,
  add column if not exists wallet_transaction_id uuid references public.kif_wallet_transactions (id) on delete set null;

alter table public.tournament_solo_entries
  add column if not exists payment_method text,
  add column if not exists paid_amount numeric(12, 2),
  add column if not exists paid_at timestamptz,
  add column if not exists wallet_transaction_id uuid references public.kif_wallet_transactions (id) on delete set null;

alter table public.kif_club_ledger drop constraint if exists kif_club_ledger_type_check;
alter table public.kif_club_ledger add constraint kif_club_ledger_type_check check (
  type in ('credit_booking', 'credit_match', 'credit_tournament', 'payout', 'adjustment')
);

create or replace function public.register_tournament_team_entry_kif(
  p_tournament_id uuid,
  p_partner_player_id uuid,
  p_team_name text default null,
  p_category text default null,
  p_representing_club_id uuid default null,
  p_payment_method text default null
)
returns table (
  ok boolean,
  entry_id uuid,
  new_balance numeric,
  error_code text,
  error_message text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_tournament record;
  v_fee numeric(12, 2);
  v_payment text := lower(trim(coalesce(p_payment_method, '')));
  v_entry_id uuid;
  v_apply record;
  v_paid_at timestamptz;
begin
  if v_user_id is null then
    return query select false, null::uuid, null::numeric, 'UNAUTHORIZED', 'Connexion requise.';
    return;
  end if;

  if p_partner_player_id is null or p_partner_player_id = v_user_id then
    return query select false, null::uuid, null::numeric, 'INVALID_PARTNER', 'Choisis un partenaire valide.';
    return;
  end if;

  select t.id, t.club_id, t.format, t.status, t.entry_fee_cents
  into v_tournament
  from public.tournaments t
  where t.id = p_tournament_id
  for update;

  if v_tournament.id is null then
    return query select false, null::uuid, null::numeric, 'NOT_FOUND', 'Tournoi introuvable.';
    return;
  end if;

  if v_tournament.format = 'americano' then
    return query select false, null::uuid, null::numeric, 'INVALID_FORMAT', 'Inscription solo requise pour un tournoi Américano.';
    return;
  end if;

  if v_tournament.status <> 'registration_open' then
    return query select false, null::uuid, null::numeric, 'REGISTRATION_CLOSED', 'Les inscriptions ne sont pas ouvertes.';
    return;
  end if;

  if exists (
    select 1
    from public.tournament_entries e
    where e.tournament_id = p_tournament_id
      and e.status <> 'withdrawn'
      and (
        e.player1_id in (v_user_id, p_partner_player_id)
        or e.player2_id in (v_user_id, p_partner_player_id)
      )
  ) then
    return query select false, null::uuid, null::numeric, 'ALREADY_REGISTERED', 'Toi ou ton partenaire êtes déjà inscrit sur ce tournoi.';
    return;
  end if;

  v_fee := round(coalesce(v_tournament.entry_fee_cents, 0)::numeric / 100.0, 2);

  if v_fee > 0 then
    if v_payment not in ('wallet', 'on_site') then
      return query select false, null::uuid, null::numeric, 'PAYMENT_REQUIRED', 'Choisis un mode de paiement.';
      return;
    end if;
  else
    v_payment := null;
  end if;

  if v_payment = 'wallet' and v_fee > 0 then
    select * into v_apply
    from public.kif_wallet_apply(
      v_user_id,
      -v_fee,
      'debit_tournament',
      'tournament_entry',
      null,
      'Inscription tournoi — équipe',
      jsonb_build_object('tournament_id', p_tournament_id, 'club_id', v_tournament.club_id)
    );

    if not v_apply.ok then
      return query select false, null::uuid, null::numeric, v_apply.error_code, v_apply.error_message;
      return;
    end if;

    v_paid_at := now();
  elsif v_payment = 'on_site' and v_fee > 0 then
    v_paid_at := null;
    select w.balance into v_apply.new_balance from public.kif_wallets w where w.user_id = v_user_id;
    v_apply.new_balance := coalesce(v_apply.new_balance, 0);
  else
    v_paid_at := null;
    select w.balance into v_apply.new_balance from public.kif_wallets w where w.user_id = v_user_id;
    v_apply.new_balance := coalesce(v_apply.new_balance, 0);
  end if;

  insert into public.tournament_entries (
    tournament_id,
    player1_id,
    player2_id,
    team_name,
    status,
    representing_club_id,
    category,
    payment_method,
    paid_amount,
    paid_at,
    wallet_transaction_id
  )
  values (
    p_tournament_id,
    v_user_id,
    p_partner_player_id,
    nullif(trim(coalesce(p_team_name, '')), ''),
    'registered',
    p_representing_club_id,
    p_category,
    v_payment,
    case when v_fee > 0 then v_fee else null end,
    v_paid_at,
    v_apply.transaction_id
  )
  returning id into v_entry_id;

  if v_payment = 'wallet' and v_fee > 0 then
    insert into public.kif_club_ledger (club_id, amount, type, reference_type, reference_id, description)
    values (
      v_tournament.club_id,
      v_fee,
      'credit_tournament',
      'tournament_entry',
      v_entry_id,
      'Jetons KIF — inscription tournoi (équipe)'
    );
  end if;

  return query select true, v_entry_id, coalesce(v_apply.new_balance, 0), null::text, null::text;
end;
$$;

create or replace function public.register_tournament_solo_entry_kif(
  p_tournament_id uuid,
  p_category text default null,
  p_representing_club_id uuid default null,
  p_payment_method text default null
)
returns table (
  ok boolean,
  entry_id uuid,
  new_balance numeric,
  error_code text,
  error_message text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_tournament record;
  v_fee numeric(12, 2);
  v_payment text := lower(trim(coalesce(p_payment_method, '')));
  v_entry_id uuid;
  v_apply record;
  v_paid_at timestamptz;
begin
  if v_user_id is null then
    return query select false, null::uuid, null::numeric, 'UNAUTHORIZED', 'Connexion requise.';
    return;
  end if;

  select t.id, t.club_id, t.format, t.status, t.entry_fee_cents
  into v_tournament
  from public.tournaments t
  where t.id = p_tournament_id
  for update;

  if v_tournament.id is null then
    return query select false, null::uuid, null::numeric, 'NOT_FOUND', 'Tournoi introuvable.';
    return;
  end if;

  if v_tournament.format <> 'americano' then
    return query select false, null::uuid, null::numeric, 'INVALID_FORMAT', 'Ce tournoi n’est pas au format Américano.';
    return;
  end if;

  if v_tournament.status <> 'registration_open' then
    return query select false, null::uuid, null::numeric, 'REGISTRATION_CLOSED', 'Les inscriptions ne sont pas ouvertes.';
    return;
  end if;

  if exists (
    select 1
    from public.tournament_solo_entries e
    where e.tournament_id = p_tournament_id
      and e.player_id = v_user_id
      and e.status <> 'withdrawn'
  ) then
    return query select false, null::uuid, null::numeric, 'ALREADY_REGISTERED', 'Tu es déjà inscrit sur ce tournoi.';
    return;
  end if;

  v_fee := round(coalesce(v_tournament.entry_fee_cents, 0)::numeric / 100.0, 2);

  if v_fee > 0 then
    if v_payment not in ('wallet', 'on_site') then
      return query select false, null::uuid, null::numeric, 'PAYMENT_REQUIRED', 'Choisis un mode de paiement.';
      return;
    end if;
  else
    v_payment := null;
  end if;

  if v_payment = 'wallet' and v_fee > 0 then
    select * into v_apply
    from public.kif_wallet_apply(
      v_user_id,
      -v_fee,
      'debit_tournament',
      'tournament_solo_entry',
      null,
      'Inscription tournoi — Américano',
      jsonb_build_object('tournament_id', p_tournament_id, 'club_id', v_tournament.club_id)
    );

    if not v_apply.ok then
      return query select false, null::uuid, null::numeric, v_apply.error_code, v_apply.error_message;
      return;
    end if;

    v_paid_at := now();
  elsif v_payment = 'on_site' and v_fee > 0 then
    v_paid_at := null;
    select w.balance into v_apply.new_balance from public.kif_wallets w where w.user_id = v_user_id;
    v_apply.new_balance := coalesce(v_apply.new_balance, 0);
  else
    v_paid_at := null;
    select w.balance into v_apply.new_balance from public.kif_wallets w where w.user_id = v_user_id;
    v_apply.new_balance := coalesce(v_apply.new_balance, 0);
  end if;

  insert into public.tournament_solo_entries (
    tournament_id,
    player_id,
    status,
    representing_club_id,
    category,
    payment_method,
    paid_amount,
    paid_at,
    wallet_transaction_id
  )
  values (
    p_tournament_id,
    v_user_id,
    'registered',
    p_representing_club_id,
    p_category,
    v_payment,
    case when v_fee > 0 then v_fee else null end,
    v_paid_at,
    v_apply.transaction_id
  )
  returning id into v_entry_id;

  if v_payment = 'wallet' and v_fee > 0 then
    insert into public.kif_club_ledger (club_id, amount, type, reference_type, reference_id, description)
    values (
      v_tournament.club_id,
      v_fee,
      'credit_tournament',
      'tournament_solo_entry',
      v_entry_id,
      'Jetons KIF — inscription tournoi (Américano)'
    );
  end if;

  return query select true, v_entry_id, coalesce(v_apply.new_balance, 0), null::text, null::text;
end;
$$;

revoke all on function public.register_tournament_team_entry_kif(uuid, uuid, text, text, uuid, text) from public;
revoke all on function public.register_tournament_solo_entry_kif(uuid, text, uuid, text) from public;
grant execute on function public.register_tournament_team_entry_kif(uuid, uuid, text, text, uuid, text) to authenticated;
grant execute on function public.register_tournament_solo_entry_kif(uuid, text, uuid, text) to authenticated;
