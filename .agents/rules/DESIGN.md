# DESIGN.md - Padel Intelligence Suite (Precision Telemetry UI)

## 1. Prinsip Anti-AI Slop (Wajib Dipatuhi)
- **Dilarang Keras:** Gradasi warna neon/ungu/pink, efek *glassmorphism* berlebihan (`backdrop-blur`), bayangan tebal (`shadow-xl`/`shadow-2xl`), animasi memantul (`animate-bounce`), serta *emoji* di dalam judul, tombol, atau label navigasi.
- **Filosofi Visual:** *Precision Sports Telemetry* (terinspirasi dari Linear, Bloomberg Terminal, dan grafis siaran langsung Premier Padel). Bersih, tajam, padat informasi, dan kontras tinggi.
- **Geometri Tajam:** Gunakan sudut yang terkendali (`rounded-md` atau `rounded-lg` maksimal `8px`). Hindari kartu berbentuk kapsul raksasa.

## 2. Sistem Warna Monokrom + Aksen Fungsional
- **Canvas Utama:** `#09090B` (Zinc-950, hitam pekat netral, bukan biru dongker generik).
- **Surface / Kartu:** `#121215` dengan border solid tipis `1px solid #27272A` (`border-zinc-800`). Tanpa *drop shadow*.
- **Aksen Utama (Court Blue):** `#0284C7` (Sky-600, biru karpet padel yang elegan, tidak menyilaukan) untuk elemen aktif dan garis grafik utama.
- **Aksen Sorotan (Telemetry Volt):** `#A3E635` (Lime-400) — gunakan **hanya** untuk menyoroti pemenang prediksi atau metrik tertinggi (maksimal 10% dari layar).
- **Teks:** `#FAFAFA` (Zinc-50) untuk data utama, `#A1A1AA` (Zinc-400) untuk label sekunder, `#52525B` (Zinc-600) untuk garis pembagi.

## 3. Tipografi & Hierarki Data
- **Font UI:** `Inter` atau `Geist Sans` dengan `tracking-tight` pada judul.
- **Font Angka & Kode:** Wajib `Geist Mono` atau `JetBrains Mono` dengan kelas `tabular-nums` pada **semua** angka skor, persentase, poin FIP, dan koordinat lapangan.
- **Label:** Gunakan huruf kapital kecil (`text-[11px] uppercase tracking-wider text-zinc-400 font-medium`) untuk header kolom dan label KPI.

## 4. Tata Letak & Komponen Data
- **Bento Grid Berbasis Garis:** Pisahkan panel menggunakan garis tipis `1px` (`divide-zinc-800`) alih-alih memberi jarak kosong terlalu lebar antar kotak.
- **Sidebar Minimalis:** Lebar tetap `220px` di sisi kiri, hanya berisi nama aplikasi, 4 menu modul utama dengan ikon monokrom `16px` (`lucide-react`), dan indikator status koneksi API di bagian bawah.
- **Grafik (Recharts):** Hilangkan warna latar belakang mencolok; gunakan garis batang tajam (`barSize={18}`), grid horizontal tipis `#27272A`, dan tooltip minimalis berlatar `#18181B` dengan border `#3F3F46`.
- **Copywriting UI:** Tulis label yang ringkas, objektif, dan teknis (contoh: `"Win Probability"` atau `"Unforced Errors"`), hindari kalimat pemasaran bertele-tele.
