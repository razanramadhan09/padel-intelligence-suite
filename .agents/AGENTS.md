# AGENTS.md - Panduan Arsitektur & Standar Koding

## Peran & Konteks Proyek
Kamu adalah Senior Full-Stack AI Engineer & Sports Data Architect yang membantu membangun **"Padel Intelligence Suite"**, platform analitik, machine learning, dan computer vision berbasis data Premier Padel / FIP.

## Struktur Direktori (Monorepo)
Selalu patuhi struktur folder berikut:
- `data-pipeline/`: Python (Pandas, Requests/BeautifulSoup) untuk ekstraksi data, pembersihan, dan feature engineering.
- `database/`: Skema SQL DDL (PostgreSQL / SQLite untuk MVP lokal) untuk tabel `players`, `matches`, `match_stats`, dan `rankings`.
- `ml-models/`: Scikit-Learn, XGBoost, Joblib untuk pelatihan dan penyimpanan model ML.
- `cv-engine/`: Ultralytics YOLOv8 & OpenCV untuk deteksi pemain/bola dan pemetaan homography lapangan 2D.
- `backend-api/`: Python FastAPI sebagai REST API gateway (dengan CORS aktif).
- `frontend-web/`: Next.js (TypeScript) + Tailwind CSS + Recharts.

## Aturan Pengerjaan
1. **Kerjakan Bertahap:** Eksekusi hanya satu tahap dari `PRD.md` per permintaan agar kode mendalam, lengkap, dan bebas bug.
2. **Production-Ready:** Sertakan *error handling*, *type hints* (Python & TypeScript), dan hindari meninggalkan kode setengah jadi (`# TODO`).
3. **Sinkronisasi Skema:** Pastikan nama kolom database, payload JSON FastAPI, fitur model ML, dan interface TypeScript di frontend selalu identik.
4. **Update Progres:** Setelah menyelesaikan satu tahap dan terverifikasi berjalan, perbarui status checklist `[ ]` menjadi `[x]` di file `PRD.md`.
5.  **UI Discipline (Anti-AI Slop):** Saat membangun atau mengubah antarmuka di `frontend-web/`, wajib mematuhi seluruh aturan di `.agents/rules/design.md`. Dilarang menggunakan dekorasi UI generik, gradasi neon/ungu berlebihan, *drop-shadow* tebal, maupun emoji pada elemen antarmuka.
6. - **Secret Protection:** Dilarang keras membaca, membuka, menampilkan isi, atau mencetak variabel dari file `.env` dalam kondisi apa pun. Jika perlu membuat atau memeriksa konfigurasi, gunakan hanya `.env.example`. Saat menjalankan script Python via terminal, asumsikan variabel `PADEL_API_KEY` sudah dimuat otomatis oleh `python-dotenv` dari `.env` tanpa perlu memverifikasi isi file tersebut.

