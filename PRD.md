# PRD.md - Padel Intelligence Suite (Product Requirements & Roadmap)

## Ringkasan Produk
**Padel Intelligence Suite** adalah platform analitik, *machine learning*, dan *computer vision* berbasis data kompetisi Premier Padel / FIP dalam arsitektur monorepo modular. Seluruh antarmuka frontend wajib mematuhi panduan *Precision Sports Telemetry* pada `.agents/rules/design.md` (bebas *AI slop*).

---

## Tahap 1: Fondasi Data & Monorepo
- [x] Inisialisasi Python virtual environment (`.venv`) di root proyek beserta `requirements.txt` utama.
- [x] Buat struktur direktori monorepo: `data-pipeline/`, `database/`, `ml-models/`, `cv-engine/`, `backend-api/`, dan `frontend-web/`.
- [x] Buat skema SQL DDL (`database/schema.sql`) untuk tabel `players`, `matches`, `match_stats`, dan `rankings` dengan relasi kunci asing (*foreign key*) yang valid.
- [x] Buat `data-pipeline/ingest.py` yang mengeksekusi `schema.sql` ke database SQLite lokal (`database/padel.db`) dan mengisinya dengan *mock dataset* realistis Premier Padel (mencakup pemain top seperti Tapia, Coello, Galan, Chingotto, Lebron, Stupaczuk, beberapa musim/turnamen, serta variasi kondisi `indoor` dan `outdoor`).
- [x] **Verifikasi Tahap 1:** Jalankan `ingest.py` lewat terminal dan pastikan seluruh tabel di `database/padel.db` terisi data tanpa error.

## Tahap 2: Backend API & Tactical Dashboard (Modul 1)
- [x] Inisialisasi proyek FastAPI (`backend-api/main.py`, `database.py`, `schemas.py`) dengan konfigurasi CORS aktif untuk frontend.
- [x] Implementasikan endpoint `GET /health`, `GET /players` (daftar pemain & poin FIP terbaru), `GET /matches` (riwayat laga dengan filter `court_type`: `indoor`/`outdoor`), dan `GET /head-to-head` (perbandingan statistik agregat antar dua pasangan).
- [x] Inisialisasi `frontend-web/` menggunakan Next.js (App Router, TypeScript), Tailwind CSS, `lucide-react`, dan `recharts`, serta terapkan kerangka *Precision Telemetry UI* dari `.agents/rules/design.md` (Sidebar navigasi 220px, tema Zinc-950 monokrom, font `tabular-nums`).
- [x] Bangun halaman utama **Tactical Dashboard** berisi kartu tren peringkat FIP, filter kondisi lapangan, dan grafik perbandingan statistik Head-to-Head (`winners`, `unforced_errors`, `smashes`, `break_points_saved`).
- [x] **Verifikasi Tahap 2:** Uji seluruh endpoint FastAPI dan jalankan `npm run build` di `frontend-web/` tanpa error TypeScript.

## Tahap 3: Player Style Clustering & Racket Recommender (Modul 2)
- [x] Buat `ml-models/clustering.py` untuk mengambil statistik agregat pemain dari `database/padel.db`, melakukan normalisasi (`StandardScaler`), melatih `KMeans` (3 klaster: *Aggressive Finisher*, *Tactical Playmaker*, *Defensive Wall*), dan menyimpan artefak model ke `ml-models/artifacts/`.
- [x] Tambahkan logika pemetaan tiap klaster gaya main ke spesifikasi rekomendasi raket (bentuk kepala: *Diamond/Teardrop/Round*, *balance point*, dan rentang bobot dalam gram).
- [x] Tambahkan endpoint `GET /players/{player_id}/playstyle` dan `POST /recommend-racket` di `backend-api/`.
- [x] Bangun halaman/tab **Racket & Playstyle Estimator** di frontend agar pengguna dapat memilih pemain pro idola atau gaya bermain untuk melihat hasil klaster dan kartu spesifikasi raket ideal.
- [x] **Verifikasi Tahap 3:** Jalankan training `clustering.py`, uji endpoint rekomendasi raket, dan pastikan `npm run build` sukses.

## Tahap 4: Matchup & Duo Synergy Predictor (Modul 3)
- [x] Buat `ml-models/predictor.py` dengan *feature engineering* spesifik padel (*Winner-to-Error Ratio* pasangan, selisih rata-rata poin FIP, dan tingkat kemenangan berdasarkan `court_type`).
- [x] Latih model `XGBClassifier` untuk memprediksi probabilitas kemenangan Tim A vs Tim B, ekstrak nilai *feature importance*, dan simpan ke `ml-models/artifacts/`.
- [x] Tambahkan endpoint `POST /predict-matchup` di FastAPI yang menerima input 4 ID pemain (`team_a_left`, `team_a_right`, `team_b_left`, `team_b_right`) dan `court_type`, lalu mengembalikan persentase probabilitas kemenangan beserta 3 faktor penentu utama.
- [x] Bangun halaman/tab **Matchup Simulator** di frontend di mana pengguna dapat menyusun pasangan sisi kiri (*revés*) dan kanan (*drive*) melawan tim lawan serta melihat bar probabilitas dan faktor penentunya.
- [x] **Verifikasi Tahap 4:** Jalankan training `predictor.py`, uji inferensi via `POST /predict-matchup`, dan verifikasi tampilan frontend.

## Tahap 5: Rally & Court Heatmap Analyzer (Modul 4 - Computer Vision)
- [x] Buat `cv-engine/analyzer.py` menggunakan Ultralytics YOLOv8 dan OpenCV untuk mendeteksi posisi pemain dan bola dari video pertandingan pendek.
- [x] Implementasikan transformasi perspektif (`cv2.getPerspectiveTransform` & `cv2.perspectiveTransform`) dari 4 titik sudut lapangan ke denah lapangan padel 2D standar (`20m x 10m`) dan hasilkan visualisasi *heatmap* berlatar gelap (`.png`).
- [x] Tambahkan endpoint `POST /analyze-rally` di FastAPI untuk menerima unggahan video `.mp4`, menjalankan `cv-engine/analyzer.py`, dan mengembalikan URL gambar *heatmap* beserta persentase zona posisi (area net vs baseline).
- [x] Bangun halaman/tab **Video Rally Analyzer** di frontend dengan area unggah video, status pemrosesan, tampilan gambar *heatmap* 2D, dan tabel ringkasan zona posisi.
- [x] **Verifikasi Tahap 5:** Uji `cv-engine/analyzer.py` menggunakan sampel video/frame uji di terminal dan pastikan endpoint mengembalikan gambar *heatmap* valid.

## Tahap 6: Finalisasi & Deployment
- [x] Buat `Dockerfile` untuk `backend-api/` (termasuk dependensi sistem OpenCV) dan `frontend-web/`.
- [x] Buat `docker-compose.yml` di root proyek beserta `.env.example` untuk menjalankan database, FastAPI Backend, dan Next.js Frontend secara bersamaan.
- [x] Buat `README.md` teknis yang mendokumentasikan arsitektur monorepo, skema database, ke-4 modul utama, dan panduan menjalankan aplikasi secara lokal maupun via Docker.
- [x] **Verifikasi Tahap 6:** Validasi sintaks konfigurasi Docker (`docker compose config`) dan pastikan seluruh checklist di `PRD.md` telah ditandai `[x]`.
