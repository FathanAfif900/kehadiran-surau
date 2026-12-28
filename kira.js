// Kiraan laporan. Diasingkan supaya mudah diuji.
export const WAKTU = { subuh: 'Subuh', zohor: 'Zohor', asar: 'Asar', maghrib: 'Maghrib', isyak: 'Isyak' };
export const STATUS = { H: 'Hadir', L: 'Lewat', T: 'Tidak hadir', B: 'Bersebab' };
const UW = Object.keys(WAKTU);
const kosong = () => ({ H: 0, L: 0, T: 0, B: 0 });
// Lewat dikira hadir. Bersebab tidak dikira dalam peratus.
export const peratus = r => { const n = r.H + r.L + r.T; return n ? (r.H + r.L) / n * 100 : null; };

// Sesuatu waktu dikira wajib bagi sesuatu tingkatan hanya jika kehadirannya pernah ditanda.
export function kiraLaporan(sesi, tingkatan, { ting = '', waktu = '' } = {}) {
  const siapa = {};
  for (const g of tingkatan) for (const [id, m] of Object.entries(g.murid || {})) siapa[id] = { ...m, id, ting: g };
  const lajur = sesi.filter(s => !waktu || s.waktu === waktu)
    .map(s => ({ ...s, ambil: Object.keys(s.t || {}).filter(g => (!ting || g === ting) && Object.keys(s.t[g]).length) }))
    .filter(s => s.ambil.length)
    .sort((a, b) => a.tarikh < b.tarikh ? -1 : a.tarikh > b.tarikh ? 1 : UW.indexOf(a.waktu) - UW.indexOf(b.waktu));
  const baris = {}, jumlah = kosong(), ikutWaktu = {}, ikutTing = {}, belum = [];
  const br = id => baris[id] ??= { id, nama: siapa[id]?.nama || 'Nama tidak dijumpai', ting: siapa[id]?.ting, ...kosong(), sel: Array(lajur.length).fill(''), w: {} };
  lajur.forEach((s, i) => {
    let kurang = 0;
    for (const g of s.ambil) {
      for (const [id, k] of Object.entries(s.t[g])) {
        if (!(k in STATUS)) continue;
        const r = br(id); r[k]++; r.sel[i] = k; (r.w[s.waktu] ??= kosong())[k]++;
        jumlah[k]++; (ikutWaktu[s.waktu] ??= kosong())[k]++; (ikutTing[g] ??= kosong())[k]++;
      }
      const G = tingkatan.find(x => x.id === g);
      for (const [id, m] of Object.entries(G?.murid || {}))
        if (m.aktif !== false && !(id in s.t[g]) && (m.sejak || '') <= s.tarikh) { br(id); kurang++; }
    }
    if (kurang) belum.push({ tarikh: s.tarikh, waktu: s.waktu, n: kurang });
  });
  const rows = Object.values(baris).map(r => ({ ...r, p: peratus(r) }))
    .sort((a, b) => (a.ting?.urutan ?? 99) - (b.ting?.urutan ?? 99) || a.nama.localeCompare(b.nama, 'ms'));
  return { lajur, rows, jumlah, ikutWaktu, ikutTing, belum, p: peratus(jumlah) };
}

export const ASRAMA = { L: 'Lelaki', P: 'Perempuan' };
export const TINGKATAN = ['Tingkatan 1', 'Tingkatan 2', 'Tingkatan 3', 'Tingkatan 4', 'Tingkatan 5', 'Tingkatan 6 Bawah', 'Tingkatan 6 Atas'];
// Susunan dibaca daripada nama, supaya betul walaupun nama ditukar. 6 Bawah sebelum 6 Atas.
export const susunan = g => (g.asrama === 'P' ? 1000 : 0) + (+(g.nama.match(/\d+/)?.[0] ?? 90)) * 2 + (/atas/i.test(g.nama) ? 1 : 0);
// Lelaki dan perempuan pada tarikh dan waktu yang sama digabungkan sebagai satu waktu.
export function gabungSesi(...senarai) {
  const o = {};
  for (const s of senarai.flat()) { const k = s.tarikh + '_' + s.waktu; o[k] = { tarikh: s.tarikh, waktu: s.waktu, t: { ...o[k]?.t, ...s.t } }; }
  return Object.values(o);
}
