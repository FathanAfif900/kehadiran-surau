# Kehadiran surau

Apps web untuk guru dan pengawas menanda kehadiran murid asrama lelaki dan perempuan di surau bagi lima waktu, dengan laporan mingguan, bulanan dan keseluruhan.
Rekod disimpan dalam Firebase. Tiada data murid dalam repositori ini.

Mahu cuba dahulu? Buka laman dengan `?contoh` di hujung alamat. Ia menggunakan nama rekaan dan tidak menyentuh Firebase.

## Pasang Firebase

**Cipta projek Firebase baharu.** Jangan guna projek apps kehadiran kelas, kerana menerbitkan peraturan di sini akan menggantikan peraturan apps itu.

1. Buka https://console.firebase.google.com dan cipta projek. Google Analytics tidak diperlukan.
2. **Authentication** > Get started > Sign-in method > hidupkan **Email/Password** dan **Google**.
3. **Firestore Database** > Create database > pilih lokasi Singapura (`asia-southeast1`) > **Production mode**.
4. Firestore > **Rules** > gantikan semuanya dengan isi `firestore.rules`. Tukar `emel-anda@gmail.com` kepada emel Google anda (huruf kecil) > **Publish**.
   Tukar emel ini di Firebase Console sahaja, supaya emel anda tidak dipaparkan dalam repositori.
5. Project settings > Your apps > ikon web `</>` > daftar apps. Salin nilai `firebaseConfig` ke `config.js`.
6. Authentication > Settings > **Authorized domains** > tambah `NAMA-GITHUB.github.io`.

Jangan guna "Test mode" untuk Firestore kerana ia membuka data kepada umum.

## Hidupkan laman

GitHub > Settings > Pages > Deploy from a branch > `main` > `/ (root)`.

## Kali pertama

1. Tekan **Log masuk dengan Google** dan guna emel yang ditulis dalam peraturan. Anda terus menjadi pentadbir. Jangan daftar emel ini dengan kata laluan, kerana emel pemilik mesti disahkan oleh Google.
2. **Murid** > Tambah Tingkatan 1 hingga 6 Atas > pilih asrama dan tingkatan > Tambah murid > tampal senarai nama.
3. Hantar alamat laman kepada guru dan pengawas. Mereka tekan **Daftar akaun baharu**, isi emel dan kata laluan, kemudian nama dan asrama.
4. **Akses** > Semak > pilih peranan dan asrama > Simpan. Pastikan orang itu memang mendaftar sendiri sebelum meluluskan.

| Peranan | Asrama | Tanda | Masalah | Laporan kehadiran | Nama murid dan akses |
|---|---|---|---|---|---|
| Pengawas | Satu sahaja | Hari ini | Lapor, lihat laporan sendiri | Tidak | Tidak |
| Guru | Ditetapkan semasa kelulusan | Semua hari | Baca dan kemas kini | Ya | Tidak |
| Pentadbir | Kedua-dua | Semua hari | Baca dan kemas kini | Ya | Ya |

Pemisahan lelaki dan perempuan dikuatkuasakan oleh `firestore.rules`, bukan sekadar disorokkan pada skrin.

## Cara kiraan

- Sesuatu waktu hanya dikira wajib jika kehadirannya diambil, dan hanya untuk asrama dan tingkatan yang ditanda.
- Peratus = (hadir + lewat) ÷ (hadir + lewat + tidak hadir). Bersebab tidak dikira.
- Nama yang belum ditanda tidak dikira. Laporan memberi amaran jika ada rekod belum lengkap.
- Uzur ditanda sebagai Bersebab sahaja. Tiada ruang catatan sebab.

## Naik tingkatan pada tahun baharu

Muat turun laporan keseluruhan dahulu, kerana laporan tahun lama akan memaparkan nama tingkatan yang baharu. Kemudian, bagi setiap asrama:

1. Sorokkan Tingkatan 6 Atas dan Tingkatan 5.
2. Tukar nama dari atas ke bawah: 6 Bawah menjadi 6 Atas, 4 menjadi 5, 3 menjadi 4, 2 menjadi 3, 1 menjadi 2.
3. Tambah Tingkatan 1 dan Tingkatan 6 Bawah yang baharu.
