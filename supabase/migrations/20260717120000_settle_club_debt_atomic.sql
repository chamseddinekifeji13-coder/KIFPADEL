-- S3-T04: Règlement dette club via wallet KIF (débit joueur + crédit ledger club).

alter table public.club_debts
  add column if not exists wallet_transaction_id uuid references public.kif_wallet_transactions (id) on delete set null;

alter table public.kif_wallet_transactions drop constraint if exists kif_wallet_transactions_type_check;
alter table public.kif_wallet_transactions add constraint kif_wallet_transactions_type_check check (
  type in (
    'top_up',
    'debit_booking',
    'debit_match',
    'debit_tournament',
    'debit_debt',
    'refund',
    'adjustment'
  )
);

alter table public.kif_club_ledger drop constraint if exists kif_club_ledger_type_check;
alter table public.kif_club_ledger add constraint kif_club_ledger_type_check check (
  type in (
    'credit_booking',
    'credit_match',
    'credit_tournament',
    'credit_debt',
    'payout',
    'adjustment'
  )
);

create or replace function public.settle_club_debt_atomic(p_debt_id uuid)
returns table (
  ok boolean,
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
  v_debt record;
  v_amount numeric(12, 2);
  v_apply record;
begin
  if v_user_id is null then
    return query select false, null::numeric, 'UNAUTHORIZED', 'Connexion requise.';
    return;
  end if;

  if p_debt_id is null then
    return query select false, null::numeric, 'INVALID_INPUT', 'Dette introuvable.';
    return;
  end if;

  select d.id, d.club_id, d.player_id, d.reason, d.amount_cents, d.status
  into v_debt
  from public.club_debts d
  where d.id = p_debt_id
  for update;

  if v_debt.id is null then
    return query select false, null::numeric, 'NOT_FOUND', 'Dette introuvable.';
    return;
  end if;

  if v_debt.player_id <> v_user_id then
    return query select false, null::numeric, 'FORBIDDEN', 'Cette dette ne vous concerne pas.';
    return;
  end if;

  if v_debt.status <> 'pending' then
    return query select false, null::numeric, 'ALREADY_SETTLED', 'Cette dette est déjà traitée.';
    return;
  end if;

  v_amount := round(coalesce(v_debt.amount_cents, 0)::numeric / 100.0, 2);

  if v_amount <= 0 then
    update public.club_debts
    set status = 'paid', settled_at = now()
    where id = p_debt_id;

    select w.balance
    into v_amount
    from public.kif_wallets w
    where w.user_id = v_user_id;

    return query select true, coalesce(v_amount, 0), null::text, null::text;
  end if;

  select * into v_apply
  from public.kif_wallet_apply(
    v_user_id,
    -v_amount,
    'debit_debt',
    'club_debt',
    p_debt_id,
    'Règlement dette club',
    jsonb_build_object('club_id', v_debt.club_id, 'reason', v_debt.reason)
  );

  if not v_apply.ok then
    return query select false, null::numeric, v_apply.error_code, v_apply.error_message;
    return;
  end if;

  update public.club_debts
  set
    status = 'paid',
    settled_at = now(),
    wallet_transaction_id = v_apply.transaction_id
  where id = p_debt_id;

  insert into public.kif_club_ledger (club_id, amount, type, reference_type, reference_id, description)
  values (
    v_debt.club_id,
    v_amount,
    'credit_debt',
    'club_debt',
    p_debt_id,
    'Jetons KIF — règlement dette joueur'
  );

  return query select true, v_apply.new_balance, null::text, null::text;
end;
$$;

revoke all on function public.settle_club_debt_atomic(uuid) from public;
grant execute on function public.settle_club_debt_atomic(uuid) to authenticated;
