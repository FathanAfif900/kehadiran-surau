// Data contoh dalam ingatan sahaja. Tiada apa-apa dihantar ke Firebase.
const NAMA = { L: ['Aiman', 'Danish', 'Hakim', 'Irfan', 'Luqman', 'Syafiq', 'Zikri'], P: ['Aisyah', 'Balqis', 'Hana', 'Nurin', 'Qistina', 'Sofea', 'Umairah'] };
const B = ['Rahman', 'Ismail', 'Yusof', 'Hassan', 'Osman', 'Salleh', 'Karim', 'Zainal'];
const W = ['subuh', 'zohor', 'asar', 'maghrib', 'isyak'];

export function sambungDemo(hariIni, saya, tingkatan) {
  let x = 7; const rawak = () => (x = (x * 16807) % 2147483647) / 2147483647;
  const ting = { L: {}, P: {} }, sesi = {}, masalah = { L: {}, P: {} };
  const akses = {
    contoh: { emel: 'contoh@surau', mohon: 'guru', ...saya },
    u1: { nama: 'Ustazah Contoh', emel: 'guru@contoh.my', mohon: 'guru', peranan: 'guru', asrama: 'P' },
    u2: { nama: 'Pengawas Lelaki Contoh', emel: 'lelaki@contoh.my', mohon: 'pengawas', peranan: 'pengawas', asrama: 'L' },
    u3: { nama: 'Pemohon Contoh', emel: 'pemohon@contoh.my', mohon: 'pengawas', peranan: 'menunggu', asrama: 'P' }
  };
  for (const a of ['L', 'P']) tingkatan.forEach((nama, g) => {
    const murid = {};
    for (let i = 0; i < 14; i++) murid[`m${a}${g}_${i}`] = { nama: `${NAMA[a][i % 7]} ${B[(i * 3 + g) % 8]} (contoh ${a}${g * 14 + i + 1})`, aktif: true, sejak: '2020-01-01' };
    ting[a][a + g] = { nama, murid };
  });
  for (const a of ['L', 'P']) for (let h = 1; h <= 40; h++) {
    const d = new Date(hariIni + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - h);
    const tarikh = d.toISOString().slice(0, 10);
    for (const waktu of W) {
      if (rawak() < .3) continue;
      const t = {};
      for (const g in ting[a]) { t[g] = {}; for (const m in ting[a][g].murid) { const r = rawak(); t[g][m] = r < .86 ? 'H' : r < .91 ? 'L' : r < .96 ? 'T' : 'B'; } }
      sesi[a + tarikh + '_' + waktu] = { a, tarikh, waktu, t, oleh: {} };
    }
  }
  const lapor = (a, id, uid, oleh, jenis, butiran, murid, status, balas, jam) => { masalah[a][id] = { tarikh: hariIni, waktu: 'maghrib', jenis, butiran, murid, uid, oleh, status, balas, masa: Date.now() - jam * 36e5 }; };
  lapor('L', 'x1', 'contoh', 'Cikgu Contoh', 'Kerosakan surau', 'Kipas saf belakang tidak berfungsi.', [], 'tindakan', 'Sudah dimaklumkan kepada juruteknik.', 26);
  lapor('L', 'x2', 'u2', 'Pengawas Lelaki Contoh', 'Disiplin', 'Bising semasa bacaan doa.', ['mL1_2'], 'baru', '', 3);
  lapor('P', 'x3', 'u9', 'Pengawas Perempuan Contoh', 'Kebersihan', 'Telekung perlu dibasuh.', [], 'baru', '', 5);

  const dengar = {}, salin = o => o == null ? null : JSON.parse(JSON.stringify(o));
  const beritahu = k => [...(dengar[k] || [])].forEach(f => f());
  const pantau = (k, f) => { (dengar[k] ??= new Set()).add(f); queueMicrotask(f); return () => dengar[k].delete(f); };
  const semua = o => Object.entries(o).map(([id, d]) => ({ id, ...salin(d) }));
  const gabung = (a, b) => { for (const k in b) if (b[k] === null) delete a[k]; else if (typeof b[k] === 'object') gabung(a[k] ??= {}, b[k]); else a[k] = b[k]; return a; };
  return {
    keluar: async () => { location.search = ''; },
    pantauSaya: (u, ya) => pantau('akses', () => ya(salin(akses[u]))),
    pantauAkses: ya => pantau('akses', () => ya(semua(akses))),
    simpanAkses: async (u, d) => { akses[u] = salin(d); beritahu('akses'); },
    pantauTingkatan: (a, ya) => pantau('ting' + a, () => ya(semua(ting[a]))),
    simpanTingkatan: async (a, id, d) => { gabung(ting[a][id] ??= {}, salin(d)); beritahu('ting' + a); },
    pindahMurid: async (a, dari, ke, m, d) => { delete ting[a][dari].murid[m]; (ting[a][ke].murid ??= {})[m] = salin(d); beritahu('ting' + a); },
    pantauSesi: (a, id, ya) => pantau('s' + a + id, () => ya(salin(sesi[a + id]), true)),
    tulisSesi: async (a, id, d) => { gabung(sesi[a + id] ??= { a }, salin(d)); beritahu('s' + a + id); },
    julat: async (a, dari, hingga) => salin(Object.values(sesi).filter(s => s.a === a && s.tarikh >= dari && s.tarikh <= hingga)),
    pantauMasalah: (a, uid, ya) => pantau('x' + a, () => ya(semua(masalah[a]).filter(m => !uid || m.uid === uid))),
    hantarMasalah: async (a, d) => { masalah[a]['x' + Math.random()] = { ...salin(d), masa: Date.now() }; beritahu('x' + a); },
    kemasMasalah: async (a, id, d) => { Object.assign(masalah[a][id], d); beritahu('x' + a); }
  };
}
