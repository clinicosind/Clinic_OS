-- Treatment courses, bills, details for printing, and shared family phone numbers.
-- Apply after 202612290001_consent_and_records.sql, before releasing the matching app.

-- 1. A family can share a number. The same name with the same number is still refused.
alter table public.patients drop constraint patients_clinic_id_phone_e164_key;
create unique index patients_phone_and_name_unique
  on public.patients (clinic_id, phone_e164, lower(trim(full_name)));

-- 2. Printed on bills and prescriptions. Patients pay to upi_id, so each change of it is logged.
alter table public.clinics
  add column address text not null default '' check (char_length(address) <= 200),
  add column phone text not null default '' check (char_length(phone) <= 20),
  add column upi_id text not null default ''
    check (upi_id = '' or upi_id ~ '^[A-Za-z0-9._-]{2,100}@[A-Za-z][A-Za-z0-9]{1,63}$');

create function public.log_upi_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log (clinic_id, actor_id, action, entity_type, entity_id, metadata)
  values (new.id, coalesce(public.current_actor_id(), 'database'), 'clinic.upi_changed', 'clinic', new.id::text,
    jsonb_build_object('from', old.upi_id, 'to', new.upi_id));
  return new;
end;
$$;
create trigger log_upi_change after update of upi_id on public.clinics
  for each row when (old.upi_id is distinct from new.upi_id) execute function public.log_upi_change();

-- Follow-up staff call patients. They don't handle money.
create function public.can_bill(target_clinic uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.clinic_memberships m
    where m.clinic_id = target_clinic and m.user_id = public.current_actor_id()
      and (m.is_owner or m.role in ('ADMINISTRATOR', 'RECEPTIONIST', 'DOCTOR'))
  );
$$;

-- 3. Courses: several sessions of one treatment. The count lives on the course, so a screen never has to add it up.
create table public.treatment_courses (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  total_sessions integer not null check (total_sessions between 1 and 60),
  gap_days integer not null check (gap_days between 1 and 365),
  starts_on date not null,
  sessions_done integer not null default 0 check (sessions_done between 0 and total_sessions),
  last_session_on date,
  state text not null default 'ACTIVE' check (state in ('ACTIVE', 'FINISHED', 'STOPPED')),
  created_by text not null,
  created_at timestamptz not null default now()
);
create index treatment_courses_idx on public.treatment_courses (clinic_id, state, created_at desc);

create table public.course_sessions (
  course_id uuid not null references public.treatment_courses(id) on delete cascade,
  session_no integer not null,
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  done_on date not null,
  recorded_by text not null,
  recorded_at timestamptz not null default now(),
  primary key (course_id, session_no),
  unique (course_id, done_on)
);

-- 4. Bills, in whole rupees. A paid bill can't be edited; an administrator can cancel one with a reason.
create table public.bills (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  bill_no integer not null,
  patient_id uuid references public.patients(id) on delete set null,
  patient_name_snapshot text not null,
  booking_id uuid references public.bookings(id) on delete set null,
  items jsonb not null,
  discount integer not null default 0 check (discount >= 0),
  total integer not null check (total >= 0),
  state text not null check (state in ('UNPAID', 'PAID', 'NO_CHARGE', 'CANCELLED')),
  paid_by text check (paid_by in ('CASH', 'UPI', 'CARD')),
  paid_at timestamptz,
  cancel_reason text,
  created_by text not null,
  created_at timestamptz not null default now(),
  unique (clinic_id, bill_no)
);
create unique index bills_one_per_visit on public.bills (booking_id) where state <> 'CANCELLED';
create index bills_recent_idx on public.bills (clinic_id, created_at desc);

alter table public.treatment_courses enable row level security;
alter table public.course_sessions enable row level security;
alter table public.bills enable row level security;
revoke all on public.treatment_courses, public.course_sessions, public.bills from public, anon, authenticated;
grant select on public.treatment_courses, public.course_sessions, public.bills to authenticated;
create policy treatment_courses_select on public.treatment_courses for select to authenticated using (public.is_clinic_member(clinic_id));
create policy course_sessions_select on public.course_sessions for select to authenticated using (public.is_clinic_member(clinic_id));
create policy bills_select on public.bills for select to authenticated using (public.can_bill(clinic_id));

-- 5. The only ways to write them.
create function public.start_course(p_patient_id uuid, p_name text, p_total_sessions integer, p_gap_days integer, p_starts_on date)
returns public.treatment_courses
language plpgsql security definer set search_path = public as $$
declare
  clinic uuid := (select clinic_id from public.patients where id = p_patient_id);
  course public.treatment_courses;
begin
  if clinic is null or not public.can_bill(clinic) then
    raise exception 'COURSE_NOT_ALLOWED: You can''t start a course for this patient.';
  end if;
  insert into public.treatment_courses (clinic_id, patient_id, name, total_sessions, gap_days, starts_on, created_by)
  values (clinic, p_patient_id, trim(p_name), p_total_sessions, p_gap_days, p_starts_on, public.current_actor_id())
  returning * into course;
  insert into public.audit_log (clinic_id, actor_id, action, entity_type, entity_id, metadata)
  values (clinic, public.current_actor_id(), 'course.started', 'course', course.id::text, jsonb_build_object('sessions', p_total_sessions));
  return course;
end;
$$;

-- p_change: DONE records today's session, UNDO removes the last one, STOP ends the course early.
create function public.change_course(p_course_id uuid, p_change text) returns public.treatment_courses
language plpgsql security definer set search_path = public as $$
declare
  course public.treatment_courses;
  today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  select * into course from public.treatment_courses where id = p_course_id for update;
  if course.id is null or not public.can_bill(course.clinic_id) then
    raise exception 'COURSE_NOT_ALLOWED: You can''t change this course.';
  end if;
  if p_change = 'DONE' then
    if course.state <> 'ACTIVE' then
      raise exception 'COURSE_ENDED: This course has no sessions left.';
    end if;
    if course.last_session_on = today then
      raise exception 'COURSE_DONE_TODAY: Today''s session is already recorded.';
    end if;
    insert into public.course_sessions (course_id, session_no, clinic_id, done_on, recorded_by)
    values (course.id, course.sessions_done + 1, course.clinic_id, today, public.current_actor_id());
  elsif p_change = 'UNDO' then
    if course.sessions_done = 0 or course.state = 'STOPPED' then
      raise exception 'COURSE_NOTHING_TO_UNDO: There is no session to undo.';
    end if;
    delete from public.course_sessions where course_id = course.id and session_no = course.sessions_done;
  elsif p_change = 'STOP' then
    if course.state <> 'ACTIVE' then
      raise exception 'COURSE_ENDED: This course has already ended.';
    end if;
  else
    raise exception 'COURSE_CHANGE_UNKNOWN: Unknown change.';
  end if;
  update public.treatment_courses c set
      sessions_done = s.done,
      last_session_on = s.last_on,
      state = case when p_change = 'STOP' then 'STOPPED' when s.done = c.total_sessions then 'FINISHED' else 'ACTIVE' end
    from (select count(*)::integer as done, max(done_on) as last_on from public.course_sessions where course_id = p_course_id) s
    where c.id = p_course_id returning c.* into course;
  insert into public.audit_log (clinic_id, actor_id, action, entity_type, entity_id, metadata)
  values (course.clinic_id, public.current_actor_id(),
    case p_change when 'DONE' then 'course.session_done' when 'UNDO' then 'course.session_undone' else 'course.stopped' end,
    'course', course.id::text, jsonb_build_object('done', course.sessions_done, 'of', course.total_sessions));
  return course;
end;
$$;

-- The database adds up the bill, so the total can't disagree with its lines.
create function public.create_bill(p_patient_id uuid, p_booking_id uuid, p_items jsonb, p_discount integer) returns public.bills
language plpgsql security definer set search_path = public as $$
declare
  patient public.patients;
  line jsonb;
  clean jsonb := '[]'::jsonb;
  subtotal integer := 0;
  bill public.bills;
begin
  select * into patient from public.patients where id = p_patient_id;
  if patient.id is null or not public.can_bill(patient.clinic_id) then
    raise exception 'BILL_NOT_ALLOWED: You can''t make a bill for this patient.';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 20 then
    raise exception 'BILL_LINES: A bill needs 1 to 20 lines.';
  end if;
  for line in select * from jsonb_array_elements(p_items) loop
    if char_length(trim(coalesce(line->>'label', ''))) not between 1 and 80 then
      raise exception 'BILL_LINES: Give each line a name of up to 80 letters.';
    end if;
    if coalesce(line->>'amount', '') !~ '^[0-9]{1,7}$' then
      raise exception 'BILL_LINES: Enter each amount in whole rupees, up to 99,99,999.';
    end if;
    subtotal := subtotal + (line->>'amount')::integer;
    clean := clean || jsonb_build_object('label', trim(line->>'label'), 'amount', (line->>'amount')::integer);
  end loop;
  if p_discount is null or p_discount < 0 or p_discount > subtotal then
    raise exception 'BILL_DISCOUNT: The discount can''t be more than the bill.';
  end if;
  -- One bill at a time per clinic, so numbers never repeat or skip.
  perform 1 from public.clinics where id = patient.clinic_id for update;
  if p_booking_id is not null then
    if not exists (select 1 from public.bookings where id = p_booking_id and patient_id = patient.id
        and clinic_id = patient.clinic_id and state not in ('REJECTED', 'CANCELLED')) then
      raise exception 'BILL_VISIT: That visit is not this patient''s, or was cancelled.';
    end if;
    if exists (select 1 from public.bills where booking_id = p_booking_id and state <> 'CANCELLED') then
      raise exception 'BILL_EXISTS: This visit already has a bill.';
    end if;
  end if;
  insert into public.bills (clinic_id, bill_no, patient_id, patient_name_snapshot, booking_id, items, discount, total, state, created_by)
  values (patient.clinic_id, (select coalesce(max(bill_no), 0) + 1 from public.bills where clinic_id = patient.clinic_id),
    patient.id, patient.full_name, p_booking_id, clean, p_discount, subtotal - p_discount,
    case when subtotal - p_discount = 0 then 'NO_CHARGE' else 'UNPAID' end, public.current_actor_id())
  returning * into bill;
  insert into public.audit_log (clinic_id, actor_id, action, entity_type, entity_id, metadata)
  values (bill.clinic_id, public.current_actor_id(), 'bill.created', 'bill', bill.id::text,
    jsonb_build_object('no', bill.bill_no, 'total', bill.total, 'discount', bill.discount));
  return bill;
end;
$$;

create function public.mark_bill_paid(p_bill_id uuid, p_paid_by text) returns public.bills
language plpgsql security definer set search_path = public as $$
declare
  bill public.bills;
begin
  select * into bill from public.bills where id = p_bill_id for update;
  if bill.id is null or not public.can_bill(bill.clinic_id) then
    raise exception 'BILL_NOT_ALLOWED: You can''t change this bill.';
  end if;
  if bill.state <> 'UNPAID' then
    raise exception 'BILL_CLOSED: This bill is already paid or cancelled.';
  end if;
  if p_paid_by is null or p_paid_by not in ('CASH', 'UPI', 'CARD') then
    raise exception 'BILL_METHOD: Choose cash, UPI or card.';
  end if;
  update public.bills set state = 'PAID', paid_by = p_paid_by, paid_at = now() where id = bill.id returning * into bill;
  insert into public.audit_log (clinic_id, actor_id, action, entity_type, entity_id, metadata)
  values (bill.clinic_id, public.current_actor_id(), 'bill.paid', 'bill', bill.id::text,
    jsonb_build_object('no', bill.bill_no, 'total', bill.total, 'by', p_paid_by));
  return bill;
end;
$$;

create function public.cancel_bill(p_bill_id uuid, p_reason text) returns public.bills
language plpgsql security definer set search_path = public as $$
declare
  bill public.bills;
begin
  select * into bill from public.bills where id = p_bill_id for update;
  if bill.id is null or not public.is_clinic_admin(bill.clinic_id) then
    raise exception 'BILL_NOT_ALLOWED: Only an administrator can cancel a bill.';
  end if;
  if bill.state = 'CANCELLED' then
    raise exception 'BILL_CLOSED: This bill is already cancelled.';
  end if;
  if char_length(trim(coalesce(p_reason, ''))) not between 3 and 200 then
    raise exception 'BILL_REASON: Say why the bill is cancelled.';
  end if;
  insert into public.audit_log (clinic_id, actor_id, action, entity_type, entity_id, metadata)
  values (bill.clinic_id, public.current_actor_id(), 'bill.cancelled', 'bill', bill.id::text,
    jsonb_build_object('no', bill.bill_no, 'total', bill.total, 'was', bill.state));
  update public.bills set state = 'CANCELLED', cancel_reason = trim(p_reason) where id = bill.id returning * into bill;
  return bill;
end;
$$;

revoke all on function public.log_upi_change(), public.can_bill(uuid), public.start_course(uuid, text, integer, integer, date),
  public.change_course(uuid, text), public.create_bill(uuid, uuid, jsonb, integer), public.mark_bill_paid(uuid, text),
  public.cancel_bill(uuid, text) from public, anon;
grant execute on function public.can_bill(uuid), public.start_course(uuid, text, integer, integer, date),
  public.change_course(uuid, text), public.create_bill(uuid, uuid, jsonb, integer), public.mark_bill_paid(uuid, text),
  public.cancel_bill(uuid, text) to authenticated;
