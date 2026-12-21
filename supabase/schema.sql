create table public.questions (
  id uuid primary key default gen_random_uuid(),
  pool text not null check (pool in ('quiz', 'blitz')),
  text text not null check (length(btrim(text)) > 0)
);
alter table public.questions enable row level security;
revoke all on public.questions from public, anon, authenticated;
grant select, insert, update, delete on public.questions to anon;
create policy "Public read questions" on public.questions for select to anon using (true);
create policy "Public add questions" on public.questions for insert to anon with check (true);
create policy "Public edit questions" on public.questions for update to anon using (true) with check (true);
create policy "Public delete questions" on public.questions for delete to anon using (true);
