# Společný žebříček přes Supabase (zdarma)

1. Jdi na https://supabase.com, přihlas se (třeba přes GitHub) a dej **New project**.
   Název např. `peetuv-tantrum`, heslo k databázi si ulož, region `Central EU (Frankfurt)`.
2. Až se projekt vytvoří, otevři vlevo **SQL Editor**, vlož celý blok níže a dej **Run**:

```sql
create table public.scores (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 16),
  score integer not null check (score >= 0 and score < 10000000),
  wave integer not null check (wave >= 0 and wave < 1000),
  created_at timestamptz not null default now()
);
alter table public.scores enable row level security;
grant select, insert on public.scores to anon;
create policy "cist muze kazdy" on public.scores for select to anon using (true);
create policy "zapsat muze kazdy" on public.scores for insert to anon with check (true);
```

3. Klikni nahoře na **Connect** (nebo Settings → API Keys) a zkopíruj:
   - **Project URL** (`https://něco.supabase.co`)
   - **Publishable key** (`sb_publishable_...`) – je veřejný, smí být ve hře.
   **Secret key nikomu neposílej a nikam nedávej.**
4. Pošli mi URL a publishable key, já je doplním do `src/config.js` a udělám nový build.

Bez vyplněného `src/config.js` hra funguje dál a žebříček se ukládá jen v prohlížeči.
Pozn.: společný žebříček bez serveru jde teoreticky obejít a zapsat falešné skóre.
Výsledky pak jde smazat v Supabase v **Table Editor → scores**.
