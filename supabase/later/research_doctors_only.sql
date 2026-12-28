-- NOT APPLIED YET. Must run before Research papers counts as finished (TODO.md).
-- Doctors only: the Doctor role, or an owner who marked themselves as a doctor, as for signing notes.
-- To switch: move this file into supabase/migrations with the next number, run it in Supabase, and
-- set RESEARCH_DOCTORS_ONLY to true in packages/core/src/domain/permissions.ts.
create or replace function public.can_read_research()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.clinic_memberships m
    where m.user_id = public.current_actor_id()
      and (m.role = 'DOCTOR' or (m.is_owner and m.is_doctor))
  );
$$;
