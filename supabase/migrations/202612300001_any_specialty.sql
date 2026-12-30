-- Clinics of any kind. Only skin and bone doctors could be saved before.
-- Apply after 202612290002_courses_and_bills.sql, before releasing the matching app. The older app keeps working after it.
-- A specialty is now the clinic's own words. Saved rows are not changed: DERMATOLOGY and ORTHOPAEDICS stay valid.

alter table public.doctors
  drop constraint doctors_specialty_check,
  add constraint doctors_specialty_check check (char_length(trim(specialty)) between 2 and 60);
alter table public.bookings
  drop constraint bookings_specialty_check,
  add constraint bookings_specialty_check check (char_length(trim(specialty)) between 2 and 60);
alter table public.consultation_notes
  drop constraint consultation_notes_specialty_check,
  add constraint consultation_notes_specialty_check check (char_length(trim(specialty)) between 2 and 60);

-- Patients are no longer asked for one, because a person can see any doctor. The column stays for older rows.
alter table public.patients
  drop constraint patients_primary_specialty_check,
  add constraint patients_primary_specialty_check check (char_length(trim(primary_specialty)) between 2 and 60),
  alter column primary_specialty set default 'GENERAL';
