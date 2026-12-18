# DESIGN.md - Padel Intelligence Suite (Precision Telemetry UI)

## 1. Prinsip Anti-AI Slop (Wajib Dipatuhi)
- **Dilarang Keras:** Gradasi warna neon/ungu/pink, efek *glassmorphism* berlebihan (`backdrop-blur`), bayangan tebal (`shadow-xl`/`shadow-2xl`), animasi memantul (`animate-bounce`), serta *emoji* di dalam judul, tombol, atau label navigasi.
- **Filosofi Visual:** *Precision Sports Telemetry* (terinspirasi dari Linear, Bloomberg Terminal, dan grafis siaran langsung Premier Padel). Bersih, tajam, padat informasi, dan kontras tinggi.
- **Geometri Tajam:** Gunakan sudut yang terkendali (`rounded-md` atau `rounded-lg` maksimal `8px`). Hindari kartu berbentuk kapsul raksasa.

## 2. Sistem Warna Slate-Navy + Aksen Fungsional
- **Canvas Utama (`bg`):** `#222831` (dark slate netral berkarakter).
- **Surface / Panel (`surface`):** `#1F3A5F` (elevated `#264673`) dengan border solid tipis `1px solid #2D4F7C`. Tanpa *drop shadow*.
- **Aksen Utama (`primary`):** `#5AA9E6` (bright hover `#82C2F2`) untuk tombol aktif, tab aktif, garis grafik utama, dan bar sorotan.
- **Aksen Sorotan (Telemetry Highlight):** `#86EFAC` — gunakan **hanya** untuk menyoroti pemenang prediksi atau metrik tertinggi (maksimal 10% dari layar).
- **Teks (`foreground`):** `#EAF4F4` untuk data & angka utama, `#B5CAD6` (turunan lembut dari `#EAF4F4`) untuk label sekunder, `#7695B8` untuk border kontrol interaktif, dan `#FCA5A5` untuk status error.

## 3. Tipografi & Hierarki Data
- **Font UI:** `Inter` atau `Geist Sans` dengan `tracking-tight` pada judul.
- **Font Angka & Kode:** Wajib `Geist Mono` atau `JetBrains Mono` dengan kelas `tabular-nums` pada **semua** angka skor, persentase, poin FIP, dan koordinat lapangan.
- **Label:** Gunakan huruf kapital kecil (`text-[11px] uppercase tracking-wider text-zinc-400 font-medium`) untuk header kolom dan label KPI.

## 4. Tata Letak & Komponen Data
- **Bento Grid Berbasis Garis:** Pisahkan panel menggunakan garis tipis `1px` (`divide-zinc-800`) alih-alih memberi jarak kosong terlalu lebar antar kotak.
- **Sidebar Minimalis:** Lebar tetap `220px` di sisi kiri, hanya berisi nama aplikasi, 4 menu modul utama dengan ikon monokrom `16px` (`lucide-react`), dan indikator status koneksi API di bagian bawah.
- **Grafik (Recharts):** Hilangkan warna latar belakang mencolok; gunakan garis batang tajam (`barSize={18}`), grid horizontal tipis `#2D4F7C`, dan tooltip minimalis berlatar `#264673` dengan border `#3F699E`.
- **Copywriting UI:** Tulis label yang ringkas, objektif, dan teknis (contoh: `"Win Probability"` atau `"Unforced Errors"`), hindari kalimat pemasaran bertele-tele.
