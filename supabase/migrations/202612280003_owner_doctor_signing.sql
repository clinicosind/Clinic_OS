-- Who may sign clinical notes: staff with the Doctor role, and the clinic's owner once they have
-- marked themselves as a doctor. Other administrators, reception and follow-up staff can't.
-- Apply after 202612280002_waitlist.sql. Existing clinics: nobody is marked, so nothing changes
-- until an owner chooses it. Notes that are already signed are not touched.

alter table public.clinic_memberships
  add column if not exists is_doctor boolean not null default false;

-- Memberships were writable by administrators, who could give themselves the Doctor role that way.
-- The app only ever changes them through the functions below, so direct writes are closed.
-- Ownership (is_owner) is set once, by bootstrap_my_workspace() when the clinic is created.
revoke insert, update on public.clinic_memberships from public, anon, authenticated;

-- The rules on consultation_notes already call this function, so they follow it at once.
create or replace function public.is_clinic_doctor(target_clinic uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.clinic_memberships m
    where m.clinic_id = target_clinic
      and m.user_id = public.current_actor_id()
      and (m.role = 'DOCTOR' or (m.is_owner and m.is_doctor))
  );
$$;

-- An owner marks or unmarks only themselves. Every change goes in the audit log.
create or replace function public.set_owner_is_doctor(p_clinic_id uuid, p_is_doctor boolean)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_id text := public.current_actor_id();
  was_doctor boolean;
begin
  if p_is_doctor is null then
    raise exception 'INVALID_CHOICE: Say yes or no.';
  end if;

  select m.is_doctor into was_doctor
  from public.clinic_memberships m
  where m.clinic_id = p_clinic_id and m.user_id = actor_id and m.is_owner
  for update;
  if not found then
    raise exception 'OWNER_ONLY: Only the clinic''s owner can mark themselves as a doctor.';
  end if;

  if was_doctor is distinct from p_is_doctor then
    update public.clinic_memberships m set is_doctor = p_is_doctor
    where m.clinic_id = p_clinic_id and m.user_id = actor_id;

    insert into public.audit_log (clinic_id, actor_id, actor_name, action, entity_type, entity_id)
    values (
      p_clinic_id, actor_id,
      coalesce((select p.full_name from public.profiles p where p.id = actor_id), ''),
      case when p_is_doctor then 'owner.marked_as_doctor' else 'owner.unmarked_as_doctor' end,
      'clinic_membership', actor_id
    );
  end if;
  return p_is_doctor;
end;
$$;

revoke all on function public.set_owner_is_doctor(uuid, boolean) from public, anon;
grant execute on function public.set_owner_is_doctor(uuid, boolean) to authenticated;
