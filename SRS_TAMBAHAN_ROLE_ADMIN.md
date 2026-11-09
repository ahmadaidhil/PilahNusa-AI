# ADDENDUM SOFTWARE REQUIREMENTS SPECIFICATION (SRS)
## MODUL PENGEMBANGAN: ROLE ADMINISTRATOR & MANAGEMENT CONSOLE
**Platform AI Terintegrasi untuk Klasifikasi Sampah Rumah Tangga dan Edukasi Lingkungan Berbasis Web (PilahNusa AI)**

---

> **Catatan Integrasi Dokumen:**  
> Berkas ini merupakan suplemen/tambahan resmi untuk dokumen **SRS (Laporan III)** dan laporan pendukung lainnya pada proyek **PilahNusa AI**. Bagian ini merinci penambahan aktor **Administrator**, kebutuhan fungsional (FR-14 s/d FR-23), kebutuhan non-fungsional (NFR-09 s/d NFR-12), Use Case, Activity Diagram, serta User Story & Acceptance Criteria terkait pengelolaan nilai ekonomi dinamis, sistem analitik, audit riwayat, dan CMS edukasi sampah.

---

## 1. DESKRIPSI UMUM SISTEM (TAMBAHAN)

### 1.1 Gambaran Umum Konsol Administrator
Pada perancangan awal, sistem PilahNusa AI bersifat *guest-only* (tanpa fitur login) yang hanya berfokus pada sisi pengguna umum untuk memindai sampah dan membaca informasi statis. Pengembangan **Role Administrator** menambahkan subsistem berupa **Admin Management Console** (`/admin`) yang terpisah dan terproteksi. 

Melalui konsol ini, administrator dapat:
1. Memantau statistik kinerja sistem dan performa model AI secara real-time.
2. Memperbarui informasi sampah, panduan pemilahan, dan **nilai ekonomis sampah (harga pasar per kg)** secara dinamis (*on-the-fly*) tanpa perlu mengubah kode sumber atau melakukan *re-deploy* server.
3. Melakukan audit dan moderasi terhadap data riwayat pemindaian sampah dari masyarakat (termasuk penghapusan data sampah/spam).
4. Meninjau umpan balik (*feedback*) dari pengguna.

Alur interaksi sistem kini mencakup dua sisi:
- **Pengguna Publik**: Foto Sampah → Klasifikasi AI (TensorFlow.js) → Hasil Klasifikasi & Nilai Ekonomi Dinamis → Riwayat
- **Administrator**: Autentikasi (JWT) → Akses Dashboard Konsol → Kelola Data Master (CMS) & Nilai Ekonomi / Audit Riwayat / Analisis Statistik

```mermaid
flowchart LR
    subgraph Sisi_Pengguna["Pengguna Publik"]
        U["Pengguna (Tanpa Login)"] -->|Unggah Foto| CAM["Kamera / Galeri"]
        CAM -->|Inference AI| AI["Model TensorFlow.js"]
        AI -->|Hasil + Nilai Ekonomi| RES["Tampilan Hasil & Panduan"]
    end

    subgraph Sisi_Admin["Konsol Administrator"]
        ADM["Administrator"] -->|Login Kredensial| AUTH["Autentikasi JWT"]
        AUTH -->|Token Valid| DASH["Admin Management Console"]
        DASH -->|Update Nilai Ekonomi & CMS| DB[("Master Data JSON / Cache")]
        DASH -->|Audit & Hapus Riwayat| HIST[("Riwayat Scan")]
        DASH -->|Pantau Metrik & Akurasi| STATS["Analitik Sistem"]
    end

    DB -.->|Sinkronisasi Dinamis| RES
```

### 1.2 Teknologi Tambahan yang Digunakan

| Teknologi | Fungsi dalam Modul Admin |
|---|---|
| **JSON Web Token (JWT)** | Mekanisme autentikasi *stateless* berbasis token untuk mengamankan API endpoint admin. |
| **Bcrypt.js / Auth Middleware** | Verifikasi kredensial rahasia dan proteksi rute API (`/api/admin/*`) pada backend Express.js. |
| **SessionStorage API** | Penyimpanan token otentikasi sementara pada sisi browser admin (otomatis hangus saat browser ditutup). |
| **Lucide React Icons** | Penyediaan ikon antarmuka analitik, metrik, tabel audit, dan tombol aksi responsif. |
| **CSS Mobile-First Breakpoints** | Penataan tata letak responsif (*compact 2x2 grid*, *horizontal pill tabs*, *bottom-sheet modals*). |

---

## 2. ANALISIS KEBUTUHAN PENGGUNA (TAMBAHAN AKTOR ADMIN)

### 2.1 Identifikasi Pengguna / Aktor Baru
Sistem kini memiliki dua aktor utama:
1. **Pengguna (Masyarakat Umum)**: Mengakses fitur publik aplikasi tanpa login.
2. **Administrator (Admin)**: Pengelola sistem yang memiliki hak akses penuh terhadap konfigurasi data master sampah, audit data, dan pemantauan sistem melalui halaman login terproteksi.

### 2.2 Permasalahan Sisi Pengelola (Administrator)
1. Nilai ekonomi sampah di pasaran (bank sampah/pengepul) selalu berfluktuasi, sementara sistem sebelumnya bersifat statis sehingga informasi harga cepat kedaluwarsa.
2. Tim pengembang belum memiliki visualisasi terpadu untuk memantau seberapa sering model AI digunakan dan berapa tingkat akurasi rata-ratanya pada kondisi riil masyarakat.
3. Potensi data riwayat pemindaian kotor/spam (seperti foto non-sampah atau gambar buram) dapat mencemari integritas riwayat tanpa adanya mekanisme moderasi/penghapusan.
4. Perubahan konten edukasi sampah (tips daur ulang dan tautan tutorial YouTube) sebelumnya menuntut perubahan kode program langsung oleh developer.

### 2.3 Tabel Kebutuhan Administrator
| No | Kebutuhan Administrator |
|:--:|---|
| 1 | Administrator membutuhkan mekanisme login yang aman untuk mencegah akses tidak sah. |
| 2 | Administrator membutuhkan dashboard ringkasan statistik (total scan, akurasi rata-rata model AI, dan distribusi kelas sampah). |
| 3 | Administrator dapat memperbarui nilai ekonomis (harga per kg), panduan pembuangan, dan tips daur ulang tiap jenis sampah secara langsung. |
| 4 | Administrator dapat melihat detail riwayat pemindaian pengguna beserta foto dan tingkat keyakinan (*confidence*). |
| 5 | Administrator dapat menghapus catatan riwayat pemindaian yang tidak layak atau merupakan data spam. |
| 6 | Administrator dapat mengakses konsol manajemen secara nyaman baik melalui perangkat desktop maupun layar ponsel (*mobile-friendly*). |

---

## 3. KEBUTUHAN FUNGSIONAL (FUNCTIONAL REQUIREMENTS)

Melanjutkan daftar kebutuhan fungsional sebelumnya (**FR-01 s/d FR-13**), berikut adalah spesifikasi kebutuhan fungsional tambahan untuk **Role Admin**:

| ID | Kebutuhan Fungsional | Deskripsi |
|---|---|---|
| **FR-14** | Autentikasi dan Login Admin | Sistem dapat memvalidasi kredensial administrator (username dan password) dan menerbitkan *JSON Web Token (JWT)* yang valid. |
| **FR-15** | Proteksi Rute dan Otorisasi API | Sistem dapat membatasi akses ke antarmuka `/admin` dan endpoint API `/api/admin/*` hanya untuk permintaan yang menyertakan token JWT yang sah. |
| **FR-16** | Tampilan Ringkasan Analitik Sistem | Sistem dapat menghitung dan menampilkan metrik agregat: total pemindaian, rata-rata akurasi (*confidence*) model AI, jumlah kelas sampah aktif, dan jenis sampah yang paling sering dipindai. |
| **FR-17** | Visualisasi Distribusi Kategori Sampah | Sistem dapat menampilkan persentase sebaran pemindaian sampah berdasarkan kategori (Organik, Anorganik, dan B3) serta peringkat frekuensi 10 kelas objek sampah. |
| **FR-18** | Manajemen Data Master Sampah (CMS) | Sistem dapat menampilkan seluruh daftar data kelas sampah beserta atribut kategori, nilai ekonomis, waktu terurai, potensi daur ulang, tips, dan tautan YouTube. |
| **FR-19** | Pembaruan Nilai Ekonomi & Informasi Sampah | Sistem dapat menerima input pembaruan data sampah dari administrator (termasuk status nilai ekonomi dan rentang harga per kg) dan langsung menyimpannya ke berkas master data. |
| **FR-20** | Pencarian dan Penyaringan Data Master | Sistem dapat memfilter dan mencari daftar kelas sampah berdasarkan kata kunci nama atau kategori tertentu (Organik, Anorganik, B3). |
| **FR-21** | Audit Riwayat Pemindaian Publik | Sistem dapat menampilkan daftar riwayat pemindaian yang dilakukan oleh pengguna secara lengkap dengan thumbnail foto, stempel waktu, hasil deteksi, kategori, dan ID pemindaian. |
| **FR-22** | Moderasi dan Penghapusan Riwayat Scan | Sistem memungkinkan administrator menghapus catatan pemindaian tertentu dari basis data riwayat (*history.json*) dengan konfirmasi keamanan. |
| **FR-23** | Manajemen Sesi & Logout Admin | Sistem dapat membatalkan dan menghapus sesi token JWT aktif saat administrator menekan tombol logout, serta mengalihkan kembali ke halaman login. |

---

## 4. KEBUTUHAN NON-FUNGSIONAL (NON-FUNCTIONAL REQUIREMENTS)

Melanjutkan daftar kebutuhan non-fungsional sebelumnya (**NFR-01 s/d NFR-08**), berikut adalah spesifikasi kebutuhan kualitas untuk subsistem admin:

| ID | Kebutuhan Non-Fungsional | Spesifikasi Kualitas |
|---|---|---|
| **NFR-09** | **Security (Keamanan Token & Kredensial)** | Sistem harus memvalidasi token JWT dengan algoritma enkripsi standar (HS256) pada setiap *request* mutasi data. Sesi token memiliki batas waktu kedaluwarsa (24 jam) dan kredensial rahasia disimpan dalam file environment (`.env`). |
| **NFR-10** | **Mobile Responsiveness (Adaptabilitas Layar)** | Konsol dashboard admin harus responsif dan tetap nyaman dioperasikan pada layar perangkat ponsel pintar (`<= 640px` dan `<= 768px`) dengan navigasi tab berbasis *touch swipe*, tata letak metrik *grid 2x2*, dan antarmuka modal bertipe *bottom-sheet*. |
| **NFR-11** | **Data Consistency & Immediate Sync** | Pembaruan nilai ekonomi atau informasi sampah yang disimpan oleh admin harus langsung terefleksikan (*real-time cache update*) pada hasil pemindaian pengguna publik tanpa perlu merestart server. |
| **NFR-12** | **Error Handling & Protection Guard** | Upaya akses langsung (*URL injection*) ke halaman `/admin` oleh pihak yang belum login harus secara otomatis ditolak dan dialihkan (*redirect*) ke `/admin/login` dengan notifikasi kesalahan yang jelas. |

---

## 5. USE CASE (TAMBAHAN ROLE ADMIN)

### 5.1 Aktor Sistem
1. **Pengguna**: Mengakses aplikasi publik, melakukan scan sampah, melihat hasil & panduan, menggunakan chatbot, dan melihat riwayat lokal.
2. **Administrator**: Mengelola akun admin, memantau ringkasan analitik, memperbarui data nilai ekonomi dan materi edukasi (CMS), serta mengaudit riwayat pemindaian.

### 5.2 Daftar Use Case Admin

| No | Use Case | Aktor | Keterangan |
|:--:|---|:---:|---|
| 10 | Login Admin | Administrator | Memasukkan username dan password untuk memperoleh akses konsol. |
| 11 | Melihat Ringkasan & Analitik | Administrator | Mengakses grafik persentase kategori, rata-rata akurasi AI, dan statistik scan. |
| 12 | Mencari & Memfilter Data Sampah | Administrator | Menyaring data sampah berdasarkan nama atau kategori pada tabel CMS. |
| 13 | Memperbarui Nilai Ekonomi & Panduan | Administrator | Mengedit harga pasar, deskripsi, waktu urai, tips, dan tautan tutorial YouTube. |
| 14 | Mengaudit Riwayat Scan | Administrator | Memeriksa riwayat foto, akurasi, dan waktu scan yang masuk ke server. |
| 15 | Menghapus Riwayat Scan (Moderasi) | Administrator | Menghapus data riwayat scan yang terindikasi spam atau tidak pantas. |
| 16 | Logout Admin | Administrator | Menghancurkan sesi token dan keluar dari halaman manajemen konsol. |

### 5.3 Deskripsi Use Case Tambahan

#### Use Case 10: Login Admin
- **Deskripsi Singkat**: Administrator masuk ke dalam sistem menggunakan akun terdaftar untuk mengelola aplikasi.
- **Kondisi Awal**: Administrator berada di halaman `/admin/login` dan belum terautentikasi.
- **Alur Utama**:
  1. Administrator memasukkan username dan password.
  2. Administrator menekan tombol "Masuk ke Konsol".
  3. Sistem memverifikasi kredensial ke server backend.
  4. Server memvalidasi kecocokan data dan menghasilkan token JWT.
  5. Antarmuka menyimpan token ke dalam `sessionStorage` dan mengalihkan halaman ke `/admin`.
- **Alur Alternatif**: Kredensial tidak cocok; sistem menampilkan pesan peringatan *"Username atau password salah"* dan mempertahankan administrator pada formulir login.
- **Kondisi Akhir**: Administrator berhasil masuk ke dashboard konsol manajemen.

#### Use Case 13: Memperbarui Nilai Ekonomi & Panduan Sampah
- **Deskripsi Singkat**: Administrator mengubah estimasi harga pasar, waktu urai, atau panduan pada kelas sampah tertentu.
- **Kondisi Awal**: Administrator telah login dan membuka tab "CMS Panduan & Nilai Ekonomi".
- **Alur Utama**:
  1. Administrator memilih salah satu kelas sampah (contoh: *Botol Plastik*) dan menekan tombol "Edit".
  2. Sistem menampilkan jendela modal berisi formulir data sampah saat ini.
  3. Administrator mengubah status nilai ekonomis dan memasukkan rentang harga baru (contoh: *Rp 2.500 - Rp 4.500 / kg*).
  4. Administrator dapat menambah/mengubah tips daur ulang dan tautan tutorial video YouTube.
  5. Administrator menekan tombol "Simpan Perubahan".
  6. Sistem mengirimkan permintaan HTTP PUT dengan token JWT ke `/api/admin/waste-data/:name`.
  7. Server menyimpan data baru ke `waste_data.json` dan memperbarui cache in-memory.
  8. Sistem menampilkan pesan sukses dan memperbarui tabel secara instan.
- **Kondisi Akhir**: Nilai ekonomi dan panduan baru langsung aktif dan ditampilkan kepada publik saat memindai jenis sampah tersebut.

#### Use Case 15: Menghapus Riwayat Scan (Moderasi Data)
- **Deskripsi Singkat**: Administrator menghapus rekaman riwayat pemindaian yang tidak valid atau berulang.
- **Kondisi Awal**: Administrator berada pada tab "Audit Riwayat Scan".
- **Alur Utama**:
  1. Administrator meninjau foto dan hasil prediksi pada tabel riwayat.
  2. Administrator menekan tombol "Hapus" pada baris data yang ingin dibersihkan.
  3. Sistem menampilkan dialog modal konfirmasi penghapusan.
  4. Administrator menekan tombol "Ya, Hapus Data".
  5. Sistem mengirim permintaan HTTP DELETE ke `/api/admin/history/:id`.
  6. Server menghapus catatan data dari berkas `history.json`.
  7. Sistem memperbarui tampilan tabel riwayat dan memperbarui total statistik.
- **Kondisi Akhir**: Data pemindaian tersebut terhapus secara permanen dari server.

---

### 5.4 Use Case Diagram (Integrasi Pengguna & Administrator)

```mermaid
flowchart LR
    subgraph Aktor
        User["Pengguna Umum"]
        Admin["Administrator"]
    end

    subgraph Sistem_PilahNusa_AI["Sistem PilahNusa AI"]
        %% Use Case Pengguna (1-9)
        UC1(["Mengakses Aplikasi Web"])
        UC2(["Scan Sampah via Kamera"])
        UC3(["Upload Gambar Sampah"])
        UC4(["Melihat Hasil & Akurasi AI"])
        UC5(["Melihat Panduan & Nilai Ekonomi"])
        UC6(["Konsultasi Chatbot AI"])
        UC7(["Melihat Riwayat Pribadi"])

        %% Use Case Administrator (10-16)
        UC10(["Login Admin (JWT)"])
        UC11(["Melihat Ringkasan & Analitik AI"])
        UC12(["Pencarian & Filter Data Sampah"])
        UC13(["Memperbarui Nilai Ekonomi & CMS"])
        UC14(["Audit Riwayat Pemindaian Publik"])
        UC15(["Menghapus Riwayat Scan (Moderasi)"])
        UC16(["Logout Admin"])
    end

    %% Relasi Pengguna
    User --> UC1
    User --> UC2
    User --> UC3
    User --> UC4
    User --> UC5
    User --> UC6
    User --> UC7

    %% Relasi Admin
    Admin --> UC10
    Admin --> UC11
    Admin --> UC12
    Admin --> UC13
    Admin --> UC14
    Admin --> UC15
    Admin --> UC16

    %% Include / Dependencies
    UC11 -.->|<<requires>>| UC10
    UC13 -.->|<<requires>>| UC10
    UC15 -.->|<<requires>>| UC10
    UC13 -.->|<<updates>>| UC5
```

---

## 6. ACTIVITY DIAGRAM (TAMBAHAN ALUR ADMIN)

### 6.1 Activity Diagram: Autentikasi dan Login Administrator

```mermaid
flowchart TD
    StartAdmin([Mulai]) --> OpenLogin["Membuka Halaman /admin/login"]
    OpenLogin --> InputCred["Memasukkan Username & Password"]
    InputCred --> ClickLogin["Klik Tombol 'Masuk ke Konsol'"]
    
    ClickLogin --> PostAuth["Kirim Request POST /api/admin/login"]
    PostAuth --> Verify{"Kredensial Valid?"}
    
    Verify -- Tidak --> ShowErr["Tampilkan Pesan Error: Username/Password Salah"]
    ShowErr --> InputCred
    
    Verify -- Ya --> GenJWT["Generate JWT Token (Masa Aktif 24 Jam)"]
    GenJWT --> SaveSession["Simpan Token ke sessionStorage"]
    SaveSession --> RedirectDash["Redirect ke Halaman /admin"]
    RedirectDash --> LoadStats["Memuat Data Statistik & Analitik"]
    LoadStats --> EndLogin([Selesai - Dashboard Terbuka])
```

---

### 6.2 Activity Diagram: Pembaruan Nilai Ekonomi & Konten CMS Sampah

```mermaid
flowchart TD
    StartCMS([Mulai]) --> TabCMS["Pilih Tab 'CMS Panduan & Nilai Ekonomi'"]
    TabCMS --> SearchWaste["Cari / Filter Jenis Sampah"]
    SearchWaste --> ClickEdit["Klik Tombol 'Edit' pada Baris Sampah"]
    ClickEdit --> ShowModal["Sistem Membuka Modal Formulir Edit"]
    
    ShowModal --> EditFields["Ubah Nilai Ekonomi (Rp/kg), Tips, atau Video Tutorial"]
    EditFields --> ClickSave["Klik Tombol 'Simpan Perubahan'"]
    
    ClickSave --> PutAPI["Kirim Request PUT /api/admin/waste-data/:name dengan Header Bearer Token"]
    PutAPI --> CheckToken{"Token Sah & Aktif?"}
    
    CheckToken -- Tidak / Kedaluwarsa --> RedirectLogin["Sesi Berakhir: Redirect ke /admin/login"]
    RedirectLogin --> EndCMSFail([Selesai])
    
    CheckToken -- Ya --> SaveJSON["Tulis Perubahan ke server/data/waste_data.json"]
    SaveJSON --> UpdateCache["Segarkan Cache In-Memory Backend"]
    UpdateCache --> RespSuccess["Kirim Response HTTP 200 OK"]
    RespSuccess --> CloseModal["Tutup Modal & Tampilkan Notifikasi Sukses"]
    CloseModal --> TableRefreshed["Tabel Memperbarui Nilai Baru Secara Instan"]
    TableRefreshed --> EndCMSSuccess([Selesai])
```

---

### 6.3 Activity Diagram: Audit dan Moderasi Riwayat Pemindaian

```mermaid
flowchart TD
    StartAudit([Mulai]) --> TabAudit["Pilih Tab 'Audit Riwayat Scan'"]
    TabAudit --> FetchHistory["Sistem Mengambil Data Riwayat (GET /api/admin/history)"]
    FetchHistory --> ViewTable["Admin Memeriksa Foto, Waktu, Hasil AI, dan Akurasi"]
    
    ViewTable --> CheckSpam{"Ada Data Spam / Tidak Layak?"}
    CheckSpam -- Tidak Ada --> KeepData["Pertahankan Data"]
    KeepData --> EndAudit([Selesai])
    
    CheckSpam -- Ada --> ClickDel["Klik Tombol 'Hapus' pada Baris Data"]
    ClickDel --> ConfirmModal["Tampilkan Modal Dialog Konfirmasi"]
    ConfirmModal --> UserConfirm{"Konfirmasi Ya?"}
    
    UserConfirm -- Batal --> CancelDel["Tutup Dialog Tanpa Aksi"]
    CancelDel --> EndAudit
    
    UserConfirm -- Ya --> SendDel["Kirim Request DELETE /api/admin/history/:id (Bearer JWT)"]
    SendDel --> RemoveFile["Server Menghapus Entri dari history.json"]
    RemoveFile --> ReturnOK["Response 200 OK"]
    ReturnOK --> ToastSuccess["Tampilkan Notifikasi Data Dihapus"]
    ToastSuccess --> RefreshList["Data Dihapus dari Tampilan Tabel & Metrik Diperbarui"]
    RefreshList --> EndAudit
```

---

## 7. USER STORY & ACCEPTANCE CRITERIA (TAMBAHAN)

### 7.1 Daftar User Story Administrator

| No | User Story |
|:--:|---|
| **US-09** | **Sebagai Administrator**, saya ingin masuk melalui formulir login terproteksi agar konsol manajemen sistem tidak dapat disalahgunakan oleh pihak yang tidak berwenang. |
| **US-10** | **Sebagai Administrator**, saya ingin melihat ringkasan performa dan akurasi model AI agar saya dapat mengetahui efektivitas model pada data dunia nyata. |
| **US-11** | **Sebagai Administrator**, saya ingin memperbarui nilai ekonomis (harga per kg) jenis sampah tertentu agar informasi perkiraan keuntungan bank sampah selalu akurat sesuai kondisi pasar saat ini. |
| **US-12** | **Sebagai Administrator**, saya ingin menambahkan tautan video edukasi YouTube dan tips daur ulang agar panduan pengelolaan sampah yang diterima masyarakat semakin kaya dan relevan. |
| **US-13** | **Sebagai Administrator**, saya ingin memeriksa dan menghapus data pemindaian yang keliru/spam agar basis data riwayat sistem tetap bersih dan akurat. |
| **US-14** | **Sebagai Administrator**, saya ingin mengakses konsol manajemen melalui perangkat mobile tanpa kendala layout agar dapat melakukan moderasi secara fleksibel di mana saja. |

---

### 7.2 Acceptance Criteria (Kriteria Penerimaan)

#### Kriteria Penerimaan US-09 (Login Admin & Keamanan Akses)
- [x] Sistem menampilkan formulir login dengan bidang input *username* dan *password*.
- [x] Jika kredensial benar, sistem menghasilkan token JWT dan mengalihkan admin ke `/admin`.
- [x] Jika kredensial salah, sistem menampilkan peringatan error berwarna merah dan menolak akses.
- [x] Jika pengguna umum mencoba membuka URL `/admin` secara langsung tanpa login, sistem otomatis memblokir akses dan mengalihkan ke `/admin/login`.
- [x] Tombol *Logout* menghapus token dari penyimpanan sesi dan mengunci kembali halaman admin.

#### Kriteria Penerimaan US-11 (Pembaruan Nilai Ekonomi Dinamis)
- [x] Administrator dapat membuka modal formulir edit pada jenis sampah yang diinginkan.
- [x] Administrator dapat mengaktifkan/menonaktifkan opsi nilai ekonomis dan mengisi taksiran harga pasar per kg.
- [x] Perubahan tersimpan secara fisik ke berkas `waste_data.json`.
- [x] Ketika masyarakat melakukan pemindaian sampah untuk kelas yang baru diedit, hasil estimasi nilai ekonomi yang tampil di layar publik langsung menggunakan harga terbaru tersebut.

#### Kriteria Penerimaan US-13 (Audit dan Penghapusan Riwayat)
- [x] Tabel audit menampilkan thumbnail gambar, stempel tanggal/waktu, nama kelas sampah, kategori, nilai akurasi (*confidence*), dan ID unik.
- [x] Administrator harus mengonfirmasi aksi penghapusan melalui jendela dialog konfirmasi sebelum data benar-benar dihapus.
- [x] Setelah disetujui, entri riwayat terhapus dari server dan jumlah *Total Pemindaian* pada ringkasan berkurang secara otomatis.

#### Kriteria Penerimaan US-14 (Responsivitas Perangkat Mobile)
- [x] Pada resolusi layar smartphone (`<= 640px`), top navbar tidak terpotong ke atas dan tombol aksi otomatis beradaptasi menjadi ikon ringkas.
- [x] Kartu metrik analitik tersusun rapi dalam format *grid 2 kolom (2x2)*.
- [x] Tersedia indikator petunjuk geser (*swipe hint*) pada tabel data agar mudah di-scroll secara horizontal pada layar sentuh.
- [x] Formulir modal bertransisi menjadi antarmuka *bottom-sheet* yang mudah dijangkau dengan ibu jari.

---

## 8. DAMPAK PADA ARSITEKTUR & PENGELOMPOKAN MODUL (SUPLEMEN LAPORAN IV)

Sejalan dengan analisis kohesi dan kopling pada dokumen Laporan IV, penambahan fitur admin ini menambahkan dua modul terpisah dengan tingkat kohesi fungsional tinggi (*High Functional Cohesion*) dan kopling data rendah (*Low Data Coupling*):

```mermaid
flowchart TD
    subgraph Modul_Eksisting["Modul Eksisting (Pengguna)"]
        M1["M1: Akses & Tampilan"]
        M2["M2: Input Gambar"]
        M3["M3: Preprocessing"]
        M4["M4: Klasifikasi AI"]
        M5["M5: Tampilan Hasil"]
        M6["M6: Panduan Pengelolaan"]
        M7["M7: Chatbot Edukasi"]
        M8["M8: Riwayat Scan"]
        M9["M9: API & Backend"]
    end

    subgraph Modul_Baru_Admin["Modul Tambahan (Admin)"]
        M10["M10: Autentikasi & Guard (AuthService / Middleware)"]
        M11["M11: Admin Console & CMS (AdminDashboard / WasteRepository)"]
    end

    M10 -->|Validasi Akses Token| M11
    M11 -->|Update Data Master| M6
    M11 -->|Audit & Hapus Riwayat| M8
    M11 -->|Agregasi Statistik| M9
```

- **M10 (Autentikasi & Guard)**: Bertanggung jawab khusus untuk menangani proses login admin, verifikasi JWT Bearer Token, dan perlindungan rute privat. (Kohesi: *Functional*).
- **M11 (Admin Console & CMS)**: Bertanggung jawab merender visualisasi analitik, menangani pengeditan nilai ekonomi dinamis, serta moderasi audit riwayat. (Kohesi: *Communicational / Functional*).

---

## 9. KESIMPULAN ADDENDUM

Dengan penambahan **Role Administrator** ini, spesifikasi sistem PilahNusa AI meningkat dari sekadar platform klasifikasi pasif menjadi ekosistem aplikasi lingkungan terpadu yang dapat dikelola secara mandiri (*maintainable & manageable*). Nilai ekonomi sampah yang fluktuatif kini dapat diperbarui kapan saja oleh pengelola tanpa hambatan teknis, akurasi model AI dapat dievaluasi secara kontinu berbasis data nyata, dan keamanan antarmuka konsol terjamin melalui otentikasi berbasis standar industri (JWT).

