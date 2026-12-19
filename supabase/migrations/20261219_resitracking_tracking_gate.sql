-- Optional Binderbyte activation prerequisite. NOT executed by the installer/web app.
-- New isolated names only; no existing parcel/auth/KasirKita table is changed.
create table if not exists public.resitracking_tracking_leases (
 user_id uuid not null references auth.users(id) on delete cascade,
 code text not null,
 next_at timestamptz not null,
 primary key(user_id,code)
);
create table if not exists public.resitracking_tracking_daily (
 user_id uuid not null references auth.users(id) on delete cascade,
 day date not null,
 attempts integer not null default 0,
 primary key(user_id,day)
);
alter table public.resitracking_tracking_leases enable row level security;
alter table public.resitracking_tracking_daily enable row level security;
revoke all on public.resitracking_tracking_leases from public,anon,authenticated;
revoke all on public.resitracking_tracking_daily from public,anon,authenticated;
create or replace function public.resitracking_tracking_reserve(p_code text,p_probe boolean default false)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare owner_id uuid := auth.uid(); claimed integer; used integer;
begin
 if owner_id is null then raise exception 'Authentication required'; end if;
 if p_probe then return true; end if;
 if p_code !~ '^[A-Z0-9][A-Z0-9._/-]{3,79}$' then return false; end if;
 if not exists(select 1 from public.resitracking_records where user_id=owner_id and code=p_code) then return false; end if;
 insert into public.resitracking_tracking_leases(user_id,code,next_at) values(owner_id,p_code,now()+interval '6 hours')
 on conflict(user_id,code) do update set next_at=excluded.next_at where resitracking_tracking_leases.next_at<=now();
 get diagnostics claimed = row_count;
 if claimed=0 then return false; end if;
 -- Conservative hard cap, independently enforced across tabs/devices. Failed attempts count.
 -- Review against the actual paid Binderbyte plan BEFORE activation; change only intentionally.
 insert into public.resitracking_tracking_daily(user_id,day,attempts) values(owner_id,(now() at time zone 'Asia/Jakarta')::date,1)
 on conflict(user_id,day) do update set attempts=resitracking_tracking_daily.attempts+1 where resitracking_tracking_daily.attempts<100;
 get diagnostics used = row_count;
 return used=1;
end;
$$;
revoke all on function public.resitracking_tracking_reserve(text,boolean) from public,anon;
grant execute on function public.resitracking_tracking_reserve(text,boolean) to authenticated;
