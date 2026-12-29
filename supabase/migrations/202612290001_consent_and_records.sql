-- Patient consent, signing times and the activity log. Apply after 202612280003_owner_doctor_signing.sql,
-- and release the matching app at the same time: the older app can't register patients once this has run.
-- Patients registered earlier have no saved answer; the app shows this and asks staff to record one.

-- 1. Every answer a patient gives, kept for good. Written only by the functions below.
create table public.patient_consents (
  id bigint generated always as identity primary key,
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  purpose text not null check (purpose in ('TREATMENT', 'WHATSAPP_REMINDERS', 'VOICE_CALLS', 'AI_NOTES')),
  granted boolean not null,
  notice_version text not null check (char_length(notice_version) between 1 and 40),
  notice_language text not null check (notice_language in ('Hindi', 'English')),
  given_by text not null check (given_by in ('PATIENT', 'GUARDIAN')),
  guardian_name text not null default '' check (char_length(guardian_name) <= 100),
  guardian_relation text not null default '' check (char_length(guardian_relation) <= 50),
  recorded_by text not null,
  recorded_by_name text not null default '',
  recorded_at timestamptz not null default now()
);
create index patient_consents_latest_idx on public.patient_consents (clinic_id, patient_id, purpose, id desc);

alter table public.patient_consents enable row level security;
revoke all on public.patient_consents from public, anon, authenticated;
grant select on public.patient_consents to authenticated;
create policy patient_consents_member_select on public.patient_consents
  for select to authenticated using (public.is_clinic_member(clinic_id));

-- The latest answer about keeping the record, on the patient, like whatsapp_consent beside it.
alter table public.patients add column consent jsonb;

-- Checks and saves one set of answers. Internal: only the two functions below may call it.
create function public.save_patient_consent(
  p_patient_id uuid, p_treatment boolean, p_whatsapp boolean, p_notice_version text, p_notice_language text,
  p_given_by text, p_guardian_name text, p_guardian_relation text
) returns public.patients
language plpgsql security definer set search_path = public as $$
declare
  actor_id text := public.current_actor_id();
  actor_name text := coalesce((select full_name from public.profiles where id = actor_id), '');
  patient public.patients;
begin
  select * into patient from public.patients where id = p_patient_id for update;
  if p_treatment is null or p_whatsapp is null then
    raise exception 'CONSENT_NEEDED: Say yes or no to each question.';
  end if;
  if p_whatsapp and not p_treatment then
    raise exception 'CONSENT_NEEDED: WhatsApp reminders need the patient''s agreement to keep a record too.';
  end if;
  -- Withdrawing is always allowed.
  if p_treatment then
    if patient.age is null then
      raise exception 'CONSENT_AGE_NEEDED: Enter the patient''s age. Under 18, a parent or guardian must agree.';
    end if;
    if patient.age < 18 and p_given_by is distinct from 'GUARDIAN' then
      raise exception 'CONSENT_GUARDIAN_NEEDED: This patient is under 18. A parent or guardian must agree.';
    end if;
    if p_given_by = 'GUARDIAN' and (char_length(trim(coalesce(p_guardian_name, ''))) < 2
        or char_length(trim(coalesce(p_guardian_relation, ''))) < 2) then
      raise exception 'CONSENT_GUARDIAN_NEEDED: Enter the parent or guardian''s name and how they are related to the patient.';
    end if;
  end if;

  insert into public.patient_consents (
    clinic_id, patient_id, purpose, granted, notice_version, notice_language,
    given_by, guardian_name, guardian_relation, recorded_by, recorded_by_name
  )
  select patient.clinic_id, patient.id, answer.purpose, answer.granted, p_notice_version, p_notice_language,
    p_given_by, trim(coalesce(p_guardian_name, '')), trim(coalesce(p_guardian_relation, '')), actor_id, actor_name
  from (values ('TREATMENT', p_treatment), ('WHATSAPP_REMINDERS', p_whatsapp)) as answer(purpose, granted);

  update public.patients set whatsapp_consent = p_whatsapp, updated_at = now(), consent = jsonb_build_object(
      'granted', p_treatment, 'noticeVersion', p_notice_version, 'givenBy', p_given_by,
      'guardianName', trim(coalesce(p_guardian_name, '')), 'guardianRelation', trim(coalesce(p_guardian_relation, '')),
      'recordedByName', actor_name, 'recordedAt', now())
    where id = patient.id returning * into patient;

  insert into public.audit_log (clinic_id, actor_id, actor_name, action, entity_type, entity_id, metadata)
  values (patient.clinic_id, actor_id, actor_name, 'patient.consent_recorded', 'patient', patient.id::text,
    jsonb_build_object('treatment', p_treatment, 'whatsapp', p_whatsapp, 'notice', p_notice_version));
  return patient;
end;
$$;

create function public.register_patient(
  p_clinic_id uuid, p_full_name text, p_phone_e164 text, p_age integer, p_sex text, p_preferred_language text,
  p_primary_specialty text, p_allergies text,
  p_treatment boolean, p_whatsapp boolean, p_notice_version text, p_notice_language text,
  p_given_by text, p_guardian_name text, p_guardian_relation text
) returns public.patients
language plpgsql security definer set search_path = public as $$
declare
  patient public.patients;
begin
  if not public.is_clinic_member(p_clinic_id) then
    raise exception 'Not permitted for this clinic';
  end if;
  if p_treatment is not true then
    raise exception 'CONSENT_NEEDED: Read the notice to the patient first. Their record is saved only if they agree.';
  end if;
  insert into public.patients (clinic_id, created_by, full_name, phone_e164, age, sex, preferred_language, primary_specialty, allergies)
  values (p_clinic_id, public.current_actor_id(), trim(p_full_name), p_phone_e164, p_age, p_sex, p_preferred_language,
    p_primary_specialty, coalesce(nullif(trim(p_allergies), ''), 'None reported'))
  returning * into patient;
  insert into public.audit_log (clinic_id, actor_id, action, entity_type, entity_id)
  values (p_clinic_id, public.current_actor_id(), 'patient.registered', 'patient', patient.id::text);
  return public.save_patient_consent(patient.id, p_treatment, p_whatsapp, p_notice_version, p_notice_language,
    p_given_by, p_guardian_name, p_guardian_relation);
end;
$$;

create function public.record_patient_consent(
  p_patient_id uuid, p_treatment boolean, p_whatsapp boolean, p_notice_version text, p_notice_language text,
  p_given_by text, p_guardian_name text, p_guardian_relation text
) returns public.patients
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.patients where id = p_patient_id and public.is_clinic_member(clinic_id)) then
    raise exception 'Patient not found.';
  end if;
  return public.save_patient_consent(p_patient_id, p_treatment, p_whatsapp, p_notice_version, p_notice_language,
    p_given_by, p_guardian_name, p_guardian_relation);
end;
$$;

revoke all on function public.save_patient_consent(uuid, boolean, boolean, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.register_patient(uuid, text, text, integer, text, text, text, text, boolean, boolean, text, text, text, text, text) from public, anon;
revoke all on function public.record_patient_consent(uuid, boolean, boolean, text, text, text, text, text) from public, anon;
grant execute on function public.register_patient(uuid, text, text, integer, text, text, text, text, boolean, boolean, text, text, text, text, text) to authenticated;
grant execute on function public.record_patient_consent(uuid, boolean, boolean, text, text, text, text, text) to authenticated;

-- Patients are added, and WhatsApp consent changed, only through those functions.
revoke insert, update on public.patients from public, anon, authenticated;
grant update (full_name, phone_e164, age, sex, preferred_language, primary_specialty, allergies, last_visit_at, updated_at)
  on public.patients to authenticated;

-- 2. The signing time was sent by the doctor's device, so a wrong clock or an edited request could backdate a note.
-- The signer was already checked by the rules on consultation_notes.
create function public.stamp_signed_note() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.note_state = 'APPROVED_LOCKED' and (tg_op = 'INSERT' or old.note_state <> 'APPROVED_LOCKED') then
    new.approved_at := now();
  end if;
  return new;
end;
$$;
create trigger stamp_signed_note before insert or update on public.consultation_notes
  for each row execute function public.stamp_signed_note();

-- 3. The activity log took its name and time from the browser. Now the database fills them in, nobody can
-- change an entry, and nobody can delete one for a year. That includes deleting a whole clinic: to remove a
-- test clinic, an administrator of the database must first disable the lock_audit_log trigger on purpose.
create function public.stamp_audit_entry() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.actor_id := coalesce(public.current_actor_id(), new.actor_id);
  new.actor_name := coalesce((select nullif(p.full_name, '') from public.profiles p where p.id = new.actor_id), new.actor_name, '');
  new.occurred_at := now();
  return new;
end;
$$;
create trigger stamp_audit_entry before insert on public.audit_log
  for each row execute function public.stamp_audit_entry();

create function public.lock_audit_log() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'DELETE' and old.occurred_at < now() - interval '1 year' then
    return old;
  end if;
  raise exception 'AUDIT_LOCKED: Log entries can''t be changed, and are kept for at least one year.';
end;
$$;
create trigger lock_audit_log before update or delete on public.audit_log
  for each row execute function public.lock_audit_log();

-- 4. The app never deletes these, but the public key could. Truncate also skips row rules.
revoke delete on public.clinics, public.doctors, public.patients, public.bookings, public.follow_up_tasks
  from public, anon, authenticated;
revoke update, delete on public.audit_log from public, anon, authenticated;
revoke truncate on all tables in schema public from public, anon, authenticated;
