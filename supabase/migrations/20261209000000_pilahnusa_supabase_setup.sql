-- PilahNusa AI — Supabase Postgres Schema & Initial Seed
-- Compatible with existing frontend (src/services/supabaseClient.js)
-- and backend Admin Console (server/services/supabaseAdmin.js)

-- 1. Master Table: waste_classes (replaces local server/data/waste_data.json)
create table if not exists public.waste_classes (
  name text primary key,
  category text not null check (category in ('organik', 'anorganik', 'B3')),
  description text not null default '',
  recycling_potential jsonb not null default '[]'::jsonb,
  disposal_guide text not null default '-',
  environmental_impact text,
  decomposition_time text not null default '-',
  economic_value text not null default 'Sedang' check (economic_value in ('Rendah', 'Sedang', 'Tinggi', 'Sangat Tinggi')),
  recycling_tips jsonb not null default '[]'::jsonb,
  youtube_tutorials jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_waste_classes_category
  on public.waste_classes (category);

-- Automatically update updated_at timestamp on edits
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_waste_classes_updated_at on public.waste_classes;
create trigger trg_waste_classes_updated_at
  before update on public.waste_classes
  for each row
  execute function public.set_updated_at();

alter table public.waste_classes enable row level security;

-- Public read access for waste classification guides & economic value;
-- writes are restricted to backend service_role (which bypasses RLS).
drop policy if exists "Public can read waste classes" on public.waste_classes;
create policy "Public can read waste classes"
  on public.waste_classes
  for select
  to anon, authenticated
  using (true);

grant usage on schema public to anon, authenticated, service_role;
grant select on public.waste_classes to anon, authenticated;
grant all on table public.waste_classes, public.scan_history, public.user_feedback to service_role;

-- 2. Table: scan_history (used by frontend supabaseClient.js & Admin Audit/Stats)
create table if not exists public.scan_history (
  id text primary key,
  user_id text not null,
  "timestamp" timestamptz not null default now(),
  image_base_64 text,
  result jsonb not null default '{}'::jsonb
);

create index if not exists idx_scan_history_user_timestamp
  on public.scan_history (user_id, "timestamp" desc);

create index if not exists idx_scan_history_timestamp
  on public.scan_history ("timestamp" desc);

alter table public.scan_history enable row level security;

-- Guest-app compatibility policies (anon client syncs by client-generated user_id;
-- admin dashboard queries/deletes across all records via backend service_role).
drop policy if exists "Anon can insert scan history" on public.scan_history;
create policy "Anon can insert scan history"
  on public.scan_history
  for insert
  to anon, authenticated
  with check (char_length(user_id) > 0);

drop policy if exists "Anon can read scan history" on public.scan_history;
create policy "Anon can read scan history"
  on public.scan_history
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Anon can delete scan history" on public.scan_history;
create policy "Anon can delete scan history"
  on public.scan_history
  for delete
  to anon, authenticated
  using (true);

grant select, insert, delete on public.scan_history to anon, authenticated;

-- 3. Table: user_feedback (used by frontend supabaseClient.js & Admin Feedback tab)
create table if not exists public.user_feedback (
  user_id text primary key,
  rating integer not null check (rating >= 1 and rating <= 5),
  feedback_message text default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_user_feedback_created_at
  on public.user_feedback (created_at desc);

alter table public.user_feedback enable row level security;

drop policy if exists "Anon can insert user feedback" on public.user_feedback;
create policy "Anon can insert user feedback"
  on public.user_feedback
  for insert
  to anon, authenticated
  with check (char_length(user_id) > 0 and rating between 1 and 5);

drop policy if exists "Anon can check own feedback status" on public.user_feedback;
create policy "Anon can check own feedback status"
  on public.user_feedback
  for select
  to anon, authenticated
  using (true);

grant select, insert on public.user_feedback to anon, authenticated;

-- 4. Seed Initial 10 Waste Classes (idempotent: preserves any existing Admin edits)
insert into public.waste_classes (
  name,
  category,
  description,
  recycling_potential,
  disposal_guide,
  environmental_impact,
  decomposition_time,
  economic_value,
  recycling_tips,
  youtube_tutorials
) values
(
  'Botol Plastik',
  'anorganik',
  'Botol plastik jenis PET (Polyethylene Terephthalate) yang umum digunakan untuk minuman kemasan dan dapat didaur ulang.',
  '["Tali","Pot tanaman gantung","Wadah alat tulis/pernak pernik","Toples","Sapu","Cutting board"]'::jsonb,
  'Kosongkan isinya, bilas, lepaskan label, dan remas botolnya.',
  'Menjadi mikroplastik yang masuk ke rantai makanan manusia.',
  '450 Tahun',
  'Tinggi',
  '["Kosongkan dan bilas sebelum dibuang","Pisahkan tutup botol dari badan botol","Remas botol untuk hemat ruang","Kumpulkan dan jual ke bank sampah"]'::jsonb,
  '[{"label":"Tali","url":"https://youtu.be/tGRLeQ1LS-E?si=o6InnJFAsJZw_nvP"},{"label":"Pot Tanaman","url":"https://youtube.com/shorts/xelbGICjK-M?si=n-wlxuvsC0TTYaJY"},{"label":"Wadah Alat Tulis","url":"https://youtu.be/RS73u9OFf2I?si=6bfNkfXrNW2Jz3pc"},{"label":"Toples","url":"https://youtu.be/N_H1W739pJU?si=fFMpHAGTaRCoGDKi"},{"label":"Sapu","url":"https://youtu.be/2OeZAS-wJCA?si=c18SNvUq6D2kombe"},{"label":"Cutting Board","url":"https://youtu.be/jx2B55YG4SY?si=LlasYVX7kWAxQTZF"}]'::jsonb
),
(
  'Kaca',
  'anorganik',
  'Pecahan kaca atau botol kaca yang bisa didaur ulang tanpa batas tanpa kehilangan kualitas materialnya.',
  '["Toples","Kerajinan","Wadah","Lampu minyak"]'::jsonb,
  'Pastikan tidak pembuangan. Jika pecah, bungkus dengan koran agar tidak melukai petugas. Rebus botol dalam air mendidih untuk mensterilkan sebelum dipakai ulang.',
  'Melukai hewan dan manusia; tidak bisa hancur secara alami.',
  'Selamanya',
  'Sedang',
  '["Pastikan kaca tidak pecah saat disimpan","Bungkus pecahan dengan koran tebal","Rebus botol untuk sterilisasi sebelum dipakai ulang","Bawa ke bank sampah atau pengepul kaca"]'::jsonb,
  '[{"label":"Toples","url":"https://youtu.be/pja8HgSC6jU?si=b3vOkRYT--FhFHPU"},{"label":"Kerajinan","url":"https://youtu.be/ZNHpKYy2lBw?si=cMlGJYlDopheL39e"},{"label":"Wadah","url":"https://youtube.com/shorts/KS-g7jLhQQs?si=CgMwmn-LP0TqctKk"},{"label":"Lampu Minyak","url":"https://youtube.com/shorts/CMjAB4uFfYg?si=lUbYhsatUrRAgZYq"}]'::jsonb
),
(
  'Kardus dan Kertas',
  'anorganik',
  'Kertas dan kardus bekas yang mudah didaur ulang dan memiliki nilai ekonomi cukup baik.',
  '["Wallpaper dinding","Lemari","Bahan kerajinan tangan","Bungkus gorengan","Tote bag"]'::jsonb,
  'Wajib kering. Lipat/pipihkan untuk menghemat ruang penyimpanan.',
  'Jika basah, kualitas serat rusak dan tidak bisa didaur ulang.',
  '2-5 Bulan',
  'Tinggi',
  '["Pastikan kering sebelum disimpan","Lipat pipih untuk hemat ruang","Lepas selotip dan staples","Jual ke pengepul kertas atau bank sampah"]'::jsonb,
  '[{"label":"Wallpaper Dinding","url":"https://youtu.be/xE0ik8bWc3c?si=jn81gsbWdtBw5vqy"},{"label":"Lemari","url":"https://youtu.be/dNuF2uP86PU?si=bx1MC8maAUsy6d8y"},{"label":"Kerajinan Tangan","url":"https://youtu.be/--jaFz8e-3g?si=srg9Pm_IRt6hsKkK"},{"label":"Bungkus Gorengan","url":"https://youtu.be/RaZf1OTXGEc?si=JbyNdMQC4yut30OE"},{"label":"Tote Bag","url":"https://youtu.be/BgCUD6bxiGU?si=YBYGvIdgMbaXqx7N"}]'::jsonb
),
(
  'Makanan Sisa',
  'organik',
  'Sisa makanan konsumsi yang mudah membusuk dan merupakan bahan baku utama kompos.',
  '["Kompos","Pakan ternak","Bioplastik"]'::jsonb,
  'Pisahkan dari plastik pembungkus. Jangan biarkan terlalu berair.',
  'Menghasikan gas metana (CH4) yang menyebabkan efek rumah kaca.',
  '1-4 Minggu',
  'Rendah',
  '["Pisahkan dari plastik pembungkus","Tiriskan air berlebih","Jadikan kompos atau pakan ternak"]'::jsonb,
  '[{"label":"Kompos","url":"https://youtu.be/PkYgN3xfJ2I?si=-Ef6FKhEqyUhzMnj"},{"label":"Bioplastik","url":"https://youtu.be/4RGQzvvMFpc?si=6hdaw8rkGm-tduZc"}]'::jsonb
),
(
  'Metal',
  'anorganik',
  'Kaleng bekas minuman, makanan, atau logam lainnya yang memiliki nilai ekonomi tinggi dan dapat didaur ulang berkali-kali.',
  '["Gelas","Wadah","Celengan","Pot","Asbak"]'::jsonb,
  'Bilas sisa makanan/minuman yang menempel dan amplas bagian pinggir yang tajam agar tidak melukai tangan.',
  'Karatnya dapat mencemari unsur hara dalam tanah.',
  '50-200 Tahun',
  'Tinggi',
  '["Cuci bersih dan keringkan sebelum dikumpulkan","Amplas pinggiran tajam agar aman","Pisahkan aluminium dan baja","Jual ke pengepul logam"]'::jsonb,
  '[{"label":"Gelas","url":"https://youtube.com/shorts/AX2l6qVeKcw?si=RgixO6axNQqP_ujv"},{"label":"Wadah","url":"https://youtu.be/MPIOOmnve-8?si=edM7Zxyx64b94lAX"},{"label":"Celengan","url":"https://youtube.com/shorts/sw45qEk_ZnQ?si=ebUWb8s9-p-cq3SE"},{"label":"Pot","url":"https://youtube.com/shorts/G0_KFWwEmuE?si=tKxK7z0BDDYjTxIm"},{"label":"Asbak","url":"https://youtube.com/shorts/XDzgPWdMNu4?si=k-SUK18VSyadxVW1"}]'::jsonb
),
(
  'Pakaian',
  'anorganik',
  'Pakaian bekas, kain, atau produk tekstil lainnya yang dapat didaur ulang menjadi lap, kerajinan tangan, atau serat kain baru.',
  '["Lap pembersih","Tas belanja (Tote bag)","Keset kaki","Isian bantal/boneka","Kerajinan tangan"]'::jsonb,
  'Pastikan pakaian dalam kondisi bersih dan kering. Pisahkan pakaian layak pakai untuk didonasikan, dan pakaian rusak untuk didaur ulang.',
  'Serat sintetis (seperti poliester) dapat mencemari lingkungan dengan mikroplastik jika terurai perlahan.',
  '20-200 Tahun',
  'Sedang',
  '["Pakaian layak pakai sebaiknya didonasikan","Potong pakaian rusak menjadi kain lap untuk menghemat penggunaan tisu","Gunakan kain perca untuk kerajinan tangan kreatif"]'::jsonb,
  '[{"label":"Tote Bag dari Baju Bekas","url":"https://youtu.be/wQc7G81H0B8"},{"label":"Keset Kaki dari Kaos","url":"https://youtu.be/shm_6U0vYfA"}]'::jsonb
),
(
  'Plastik',
  'anorganik',
  'Sampah plastik umum seperti kantong plastik, sedotan, kemasan makanan, atau produk plastik lainnya yang sulit terurai.',
  '["Ecobrick","Pot tanaman","Kerajinan tangan bunga","Wadah penyimpanan"]'::jsonb,
  'Bilas dari sisa makanan/minuman, keringkan, lalu kumpulkan dalam satu wadah khusus sampah plastik.',
  'Plastik tidak dapat hancur secara alami, melainkan terpecah menjadi mikroplastik yang meracuni tanah, air, dan makhluk hidup.',
  '100-500 Tahun',
  'Sedang',
  '["Bersihkan sisa makanan agar tidak mengundang bakteri","Kurangi penggunaan plastik sekali pakai","Buat ecobrick dari potongan plastik kecil"]'::jsonb,
  '[{"label":"Ecobrick","url":"https://youtube.com/shorts/g7HsT6AJkxE?si=kS8NP8YHSVeoHpCl"},{"label":"Kerajinan dari Sedotan","url":"https://youtu.be/P_rVigD7h-A"}]'::jsonb
),
(
  'Sisa Buah dan Sayur',
  'organik',
  'Sisa buah-buahan dan sayuran dapur yang kaya nutrisi dan sangat baik untuk kompos dan eco-enzyme.',
  '["Pupuk Organik Cair","Eco-Enzyme"]'::jsonb,
  'Potong kecil-kecil untuk mempercepat proses pengomposan.',
  'Menimbulkan bau busuk dan mengundang lalat pembawa penyakit.',
  '2-6 Minggu',
  'Sedang',
  '["Potong kecil untuk mempercepat pengomposan","Buat eco-enzyme dengan rasio 3:1:10","Pisahkan dari plastik pembungkus"]'::jsonb,
  '[{"label":"Pupuk Cair","url":"https://youtu.be/wm5M7K_Snno?si=bmaZw-OTuiW2jRXy"},{"label":"Eco-Enzyme","url":"https://youtube.com/shorts/mRMvz9BgOh4?si=Hf5YtcorAWG5furz"}]'::jsonb
),
(
  'Tumbuhan',
  'organik',
  'Sisa potongan tanaman, daun kering, rumput, atau ranting pohon yang merupakan bahan organik alami.',
  '["Kompos","Mulsa (pelindung tanah)"]'::jsonb,
  'Cacah daun atau ranting menjadi bagian kecil agar lebih cepat terurai saat dikomposkan.',
  'Menumpuk menjadi timbulan sampah yang menyumbat saluran air jika dibuang sembarangan.',
  '1-6 Bulan',
  'Rendah',
  '["Cacah menjadi bagian kecil untuk mempercepat penguraian","Campurkan dengan bahan hijau untuk kompos seimbang","Gunakan sebagai mulsa pelindung tanah"]'::jsonb,
  '[{"label":"Kompos Daun Kering","url":"https://youtu.be/YRHcpHWtf6A?si=JBk3WjW8olL6_yxZ"}]'::jsonb
),
(
  'battery',
  'B3',
  'Baterai bekas yang mengandung bahan kimia berbahaya seperti merkuri, kadmium, dan timbal yang merusak lingkungan.',
  '["Tidak ada (Hanya pengumpulan untuk dijual)"]'::jsonb,
  'Jangan dicampur! Masukkan ke wadah khusus/botol kaca tertutup. Bawa ke pusat pengumpulan limbah B3 terdekat atau drop-point resmi.',
  'Mengandung merkuri dan timbal yang meracuni air tanah.',
  '100 Tahun+',
  'Sangat Tinggi',
  '["Jangan dicampur dengan sampah lain","Simpan dalam wadah khusus tertutup","Bawa ke drop-point atau bank sampah B3"]'::jsonb,
  '[]'::jsonb
)
on conflict (name) do nothing;
