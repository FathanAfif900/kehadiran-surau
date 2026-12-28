import { WAKTU, STATUS, ASRAMA, TINGKATAN, susunan, gabungSesi, kiraLaporan } from './kira.js';
const $ = i => document.getElementById(i);
const E = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const BL = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
const HR = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
const HURUF = { subuh: 'S', zohor: 'Z', asar: 'A', maghrib: 'M', isyak: 'I' };
const PERANAN = { admin: 'Pentadbir', guru: 'Guru', pengawas: 'Pengawas' };
const SKOP = { L: 'Asrama lelaki', P: 'Asrama perempuan', LP: 'Kedua-dua asrama' };
const JENIS = ['Disiplin', 'Kerosakan surau', 'Kebersihan', 'Lain-lain'];
const TINDAKAN = { baru: 'Baru', tindakan: 'Dalam tindakan', selesai: 'Selesai' };
const UW = Object.keys(WAKTU);

/* tarikh: semuanya ikut waktu Malaysia, sama seperti firestore.rules */
const my = () => new Date(Date.now() + 8 * 36e5).toISOString();
const kini = () => my().slice(0, 10);
const D = s => new Date(s + 'T12:00:00Z'), iso = d => d.toISOString().slice(0, 10);
const geser = (t, n) => { const d = D(t); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const hr = t => HR[D(t).getUTCDay()], hb = t => D(t).getUTCDate() + ' ' + BL[D(t).getUTCMonth()];
const pjg = t => hr(t) + ', ' + hb(t) + ' ' + t.slice(0, 4);
const waktuKini = () => { const j = my().slice(11, 16); return j < '10:00' ? 'subuh' : j < '16:00' ? 'zohor' : j < '19:00' ? 'asar' : j < '20:15' ? 'maghrib' : 'isyak'; };
const pc = x => x == null ? '–' : Math.round(x * 10) / 10 + '%';
const uid = () => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

let api, saya = null, peranan = null, tab = 'tanda';
let skop = '', asr = 'L', masalah = {}, tDapat = {};
let tingkatan = [], tOK = false, akses = [], ting = null, tar = kini(), wkt = waktuKini();
let sesi = {}, sOK = {}, henti = [], hentiHari = [], undo = [];
let mod = 'minggu', tr = kini(), data = null, kunciJulat = '', gagalJulat = false;
const admin = () => peranan === 'admin', guru = () => peranan === 'admin' || peranan === 'guru';
const hidup = () => tingkatan.filter(g => g.asrama === asr && g.aktif !== false);
const dua2 = () => skop.length > 1;
const G = () => tingkatan.find(g => g.id === ting);
const murid = (g, aktif = true) => Object.entries(g?.murid || {}).map(([id, m]) => ({ id, ...m }))
  .filter(m => (m.aktif !== false) === aktif).sort((a, b) => a.nama.localeCompare(b.nama, 'ms'));

/* ---------- menanda dan menyimpan ---------- */
const pend = {}, tmr = {}; let hantar = 0, jamInternet;
const sid = (w = wkt) => asr + '/' + tar + '_' + w;
function tanda(id, g) {
  const t = { ...sesi[id]?.t?.[g] };
  for (const [m, s] of Object.entries(pend[id]?.[g] || {})) if (s) t[m] = s; else delete t[m];
  return t;
}
function status(s, ralat) { $('simpan').textContent = s; $('simpan').className = ralat ? 'stat err' : 'stat'; }
function ubah(id, g, x, catat = true) {
  if (!sOK[id] || !Object.keys(x).length) return;
  if (catat) {
    const dulu = tanda(id, g);
    undo.push({ id, g, x: Object.fromEntries(Object.keys(x).map(m => [m, dulu[m] || null])) });
    if (undo.length > 50) undo.shift();
  }
  Object.assign((pend[id] ??= {})[g] ??= {}, x);
  status('Menyimpan…'); clearTimeout(tmr[id]); tmr[id] = setTimeout(() => tulis(id), 600); lukis();
}
// Hanya nama yang berubah dihantar, jadi beberapa orang boleh menanda serentak.
async function tulis(id) {
  const t = pend[id]; if (!t) return; clearTimeout(tmr[id]);
  if (sesi[id] !== undefined) sesi[id] = { ...sesi[id], t: { ...sesi[id]?.t, ...Object.fromEntries(Object.keys(t).map(g => [g, tanda(id, g)])) } };
  delete pend[id]; hantar++;
  clearTimeout(jamInternet); jamInternet = setTimeout(() => hantar && status('Menunggu internet. Jangan tutup halaman ini.', true), 6000);
  const [a, dok] = id.split('/'), [tarikh, waktu] = dok.split('_');
  try {
    await api.tulisSesi(a, dok, { tarikh, waktu, t, oleh: Object.fromEntries(Object.keys(t).map(g => [g, saya.nama])) });
    kunciJulat = ''; hantar--;
    if (!hantar && !Object.keys(pend).length) status('Tersimpan');
  } catch (e) {
    hantar--;
    status(e?.code === 'permission-denied' ? 'Tidak dibenarkan menyimpan rekod ini. Pengawas hanya boleh menanda hari ini.' : e?.code === 'resource-exhausted' ? 'Had percuma Firebase hari ini sudah dicapai.' : 'Tidak dapat disimpan. Tanda semula nama tadi.', true);
    pantauHari();
  }
}
const siramSemua = () => Object.keys(pend).forEach(tulis);
const belumSiap = () => hantar || Object.keys(pend).length;
addEventListener('visibilitychange', () => { if (document.hidden) siramSemua(); else hariBaru(); });
addEventListener('beforeunload', e => { if (belumSiap()) { siramSemua(); e.preventDefault(); } });

function pantauHari() {
  hentiHari.forEach(f => f()); sesi = {}; sOK = {}; if (!peranan) { hentiHari = []; return; }
  const t = tar, a = asr;
  hentiHari = UW.map(w => {
    const id = a + '/' + t + '_' + w; sesi[id] = null;
    return api.pantauSesi(a, t + '_' + w, (d, pelayan) => { if (t !== tar || a !== asr) return; sesi[id] = d; if (pelayan) sOK[id] = true; lukis(); }, () => status('Rekod tidak dapat dicapai. Muat semula halaman ini.', true));
  });
  lukis();
}
function keHari(t) { if (!guru() || t > kini()) t = kini(); siramSemua(); tar = t; pantauHari(); }
let hariTadi = kini();
function hariBaru() { const h = kini(); if (h === hariTadi) return; const ikut = tar === hariTadi; hariTadi = h; if (ikut || !guru()) keHari(h); }
setInterval(hariBaru, 30000);

/* ---------- paparan: tanda ---------- */
function cip(el, lbl) {
  const h = hidup().map(g => `<button data-a="ting" data-v="${E(g.id)}" aria-pressed="${g.id === ting}">${E(g.nama)}${lbl(g)}</button>`).join('');
  if (el._h !== h) { const f = el.contains(document.activeElement) && document.activeElement.dataset.v; el.innerHTML = el._h = h; if (f) [...el.children].find(b => b.dataset.v === f)?.focus(); }
}
function baris(m, i, s) {
  return `<i>${i + 1}</i><span>${E(m.nama)}</span><div class="seg" role="group" aria-label="${E(m.nama)}">` +
    Object.entries(STATUS).map(([k, l]) => `<button class="${k}" data-a="tanda" data-m="${E(m.id)}" data-v="${k}" aria-pressed="${s === k}">${l}</button>`).join('') + '</div>';
}
function senarai() {
  const q = $('cari').value.trim().toLowerCase(), ol = $('senarai'), t = tanda(sid(), ting);
  const ms = murid(G()).map((m, i) => [m, i]).filter(([m]) => m.nama.toLowerCase().includes(q));
  const key = ting + ms.map(([m]) => m.id);
  if (ol._k !== key) { ol._k = key; ol.innerHTML = ms.length ? '<li></li>'.repeat(ms.length) : `<p style="padding:16px 0">${q ? 'Tiada nama yang sepadan.' : admin() ? 'Belum ada murid. Tambah di bahagian Murid.' : 'Belum ada murid dalam tingkatan ini.'}</p>`; }
  ms.forEach(([m, i], x) => {
    const li = ol.children[x], h = baris(m, i, t[m.id]); if (li._h === h) return;
    const f = li.contains(document.activeElement) && document.activeElement.dataset.v;
    li.innerHTML = li._h = h; if (f) li.querySelector(`[data-v="${f}"]`)?.focus();
  });
}
function vTanda() {
  $('hari').textContent = pjg(tar); $('pilihHari').hidden = !guru();
  $('tarikh').max = kini(); if ($('tarikh').value !== tar) $('tarikh').value = tar; $('esok').disabled = tar >= kini();
  const bil = (w, g) => { const t = tanda(sid(w), g.id); return murid(g).filter(m => t[m.id]).length; };
  const f = $('waktu').contains(document.activeElement) && document.activeElement.dataset.v;
  $('waktu').innerHTML = UW.map(w => { const n = hidup().reduce((a, g) => a + bil(w, g), 0); return `<button data-a="waktu" data-v="${w}" aria-pressed="${w === wkt}">${WAKTU[w]}<small>${n ? n + ' ditanda' : 'tiada'}</small></button>`; }).join('');
  if (f) $('waktu').querySelector(`[data-v="${f}"]`)?.focus();
  cip($('tingT'), g => `<small>${bil(wkt, g)}/${murid(g).length}</small>`);
  const ms = murid(G()), t = tanda(sid(), ting), r = { H: 0, L: 0, T: 0, B: 0, X: 0 };
  for (const m of ms) r[t[m.id] || 'X']++;
  $('nums').innerHTML = [...Object.entries(STATUS), ['X', 'Belum tanda']].map(([k, l]) => `<div class="${r[k] ? k : ''}"><b>${r[k]}</b>${l}</div>`).join('');
  const sedia = sOK[sid()];
  document.querySelectorAll('[data-a=baki]').forEach(b => { b.disabled = !r.X || !sedia; });
  $('undur').disabled = !undo.some(u => u.id === sid() && u.g === ting); $('kosong').disabled = !Object.keys(t).length;
  $('senarai').inert = !sedia;
  if (!belumSiap() && !$('simpan').classList.contains('err')) {
    const o = sesi[sid()]?.oleh?.[ting];
    status(!sedia ? 'Memuatkan rekod waktu ini…' : !Object.keys(t).length ? `Belum ada rekod ${WAKTU[wkt]}. Waktu ini hanya dikira selepas ditanda.` : 'Tersimpan' + (o ? '. Terakhir ditanda oleh ' + o : ''));
  }
  senarai();
}

/* ---------- paparan: laporan ---------- */
function julat() {
  if (mod === 'minggu') { const a = geser(tr, -D(tr).getUTCDay()), b = geser(a, 6); return [a, b, `${a.slice(0, 7) === b.slice(0, 7) ? D(a).getUTCDate() : hb(a)} hingga ${hb(b)} ${b.slice(0, 4)}`]; }
  if (mod === 'bulan') { const a = tr.slice(0, 7); return [a + '-01', a + '-31', BL[a.slice(5) - 1] + ' ' + a.slice(0, 4)]; }
  const y = tr.slice(0, 4); return [y + '-01-01', y + '-12-31', 'Keseluruhan ' + y];
}
async function ambil() {
  const [a, b] = julat(), k = a + b; if (kunciJulat === k) return; kunciJulat = k; data = null; gagalJulat = false; siramSemua();
  try { const d = gabungSesi(...await Promise.all([...skop].map(x => api.julat(x, a, b)))); if (kunciJulat === k || !kunciJulat) { kunciJulat = k; data = d; } else return; }
  catch { if (kunciJulat !== k) return; gagalJulat = true; }
  lukis();
}
const LAJUR_MAKS = 35;
const namaG = g => g ? `${g.nama}, ${ASRAMA[g.asrama]}` : '';
function jadual() {
  const as = $('lAsr').value, tg = $('lTing').value;
  // Buang rekod asrama lain sebelum mengira jika satu asrama dipilih
  const d = as && !tg ? data.map(s => ({ ...s, t: Object.fromEntries(Object.entries(s.t).filter(([g]) => tingkatan.find(x => x.id === g)?.asrama === as)) })) : data;
  const L = kiraLaporan(d, tingkatan, { ting: tg, waktu: $('lWaktu').value });
  if ($('lSusun').value === 'kerap') L.rows.sort((a, b) => b.T - a.T || (a.p ?? 101) - (b.p ?? 101));
  const satu = $('lWaktu').value, dua = t => +t.slice(8);
  // Julat pendek: satu lajur setiap waktu. Julat panjang: ringkasan hadir/jumlah bagi setiap waktu.
  L.butir = L.lajur.length <= LAJUR_MAKS;
  if (L.butir) {
    L.kepala = L.lajur.map(s => [dua(s.tarikh), satu ? hr(s.tarikh).slice(0, 2) : HURUF[s.waktu]]);
    L.sel = r => r.sel.map(k => [k === 'H' ? '/' : k, k]);
  } else {
    const ws = UW.filter(w => L.ikutWaktu[w]); L.kepala = ws.map(w => [WAKTU[w]]);
    L.sel = r => ws.map(w => { const x = r.w[w]; return [x ? `${x.H + x.L}/${x.H + x.L + x.T}` : '', '']; });
  }
  L.kunci = (L.butir ? '/ hadir, L lewat, T tidak hadir, B bersebab.' + (satu ? '' : ' S Subuh, Z Zohor, A Asar, M Maghrib, I Isyak.') : 'Lajur waktu menunjukkan bilangan hadir daripada jumlah yang dikira.') + ' Lewat dikira hadir. Bersebab tidak dikira dalam peratus.';
  L.skop = (tg ? namaG(tingkatan.find(g => g.id === tg)) : (as || !dua2() ? SKOP[as || skop] : 'Semua asrama')) + ', ' + (satu ? WAKTU[satu] : 'semua waktu');
  return L;
}
const bar = (tajuk, xs) => `<div><h3>${tajuk}</h3><div class="bars">${xs.map(([n, r]) => { const j = r.H + r.L + r.T, p = j ? (r.H + r.L) / j * 100 : null; return `<span>${E(n)}</span><div><u style="width:${p ?? 0}%"></u></div><span>${pc(p)}</span>`; }).join('')}</div></div>`;
function pilihan(el, xs) { const h = xs.map(([v, l]) => `<option value="${E(v)}">${E(l)}</option>`).join(''); if (el._h !== h) { const v = el.value; el.innerHTML = el._h = h; el.value = v; if (el.selectedIndex < 0) el.value = ''; } }
function vLaporan() {
  const [, b, tj] = julat(); $('tajuk').textContent = tj; $('depan').disabled = b >= kini();
  document.querySelectorAll('[data-a=mod]').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === mod));
  $('lA').hidden = !dua2(); pilihan($('lAsr'), [['', 'Lelaki dan perempuan'], ...Object.entries(ASRAMA)]);
  const as = $('lAsr').value; pilihan($('lTing'), [['', 'Semua tingkatan'], ...tingkatan.filter(g => !as || g.asrama === as).map(g => [g.id, dua2() && !as ? namaG(g) : g.nama])]);
  pilihan($('lWaktu'), [['', 'Semua waktu'], ...Object.entries(WAKTU)]);
  ambil(); $('muat').hidden = true;
  if (!data) { $('lap').innerHTML = gagalJulat ? '<p class="note">Laporan tidak dapat dimuatkan. Semak internet. <button data-a="cubaLagi">Cuba lagi</button></p>' : '<p role="status">Memuatkan laporan…</p>'; return; }
  const L = jadual(), J = L.jumlah;
  if (!L.lajur.length) { $('lap').innerHTML = '<p class="note">Tiada kehadiran diambil dalam tempoh ini.</p>'; return; }
  $('muat').hidden = false;
  const wk = UW.filter(w => L.ikutWaktu[w]).map(w => [WAKTU[w], L.ikutWaktu[w]]), tG = tingkatan.filter(g => L.ikutTing[g.id]), campur = new Set(tG.map(g => g.asrama)).size > 1;
  const tg = tG.map(g => [campur ? namaG(g) : g.nama, L.ikutTing[g.id]]);
  const ag = Object.keys(ASRAMA).map(a => [ASRAMA[a], tG.filter(g => g.asrama === a).reduce((o, g) => { for (const k in o) o[k] += L.ikutTing[g.id][k]; return o; }, { H: 0, L: 0, T: 0, B: 0 })]);
  $('lap').innerHTML = `<div class="grup" style="gap:24px"><div><div class="big">${pc(L.p)}</div><p>purata kehadiran, ${E(L.skop)}, ${L.lajur.length} kali kehadiran diambil</p><p class="stat">Hadir ${J.H}, lewat ${J.L}, tidak hadir ${J.T}, bersebab ${J.B}</p></div>
${L.belum.length ? `<p class="note">${L.belum.length} rekod belum lengkap. Nama yang belum ditanda tidak dikira: ${L.belum.slice(0, 5).map(x => `${hb(x.tarikh)} ${WAKTU[x.waktu]} (${x.n} nama)`).join(', ')}${L.belum.length > 5 ? ' dan lain-lain' : ''}.</p>` : ''}
${wk.length > 1 || tg.length > 1 ? `<div class="two"><div class="grup">${campur ? bar('Kehadiran ikut asrama', ag) : ''}${wk.length > 1 ? bar('Kehadiran ikut waktu', wk) : ''}</div>${tg.length > 1 ? bar('Kehadiran ikut tingkatan', tg) : ''}</div>` : ''}
<div class="scroll" tabindex="0" role="region" aria-label="Jadual kehadiran"><table><thead><tr><th class="name">Nama</th>${L.kepala.map(k => `<th>${k.join('<br>')}</th>`).join('')}${['Hadir', 'Lewat', 'Tidak hadir', 'Bersebab', '%'].map(x => `<th class="sum">${x}</th>`).join('')}</tr></thead><tbody>${L.rows.map(r => `<tr><th class="name" scope="row">${E(r.nama)}${$('lTing').value ? '' : `<small>${E(campur ? namaG(r.ting) : r.ting?.nama)}</small>`}</th>${L.sel(r).map(([a, c]) => `<td class="${c}">${a}</td>`).join('')}<td class="sum">${r.H}</td><td class="sum">${r.L}</td><td class="sum">${r.T}</td><td class="sum">${r.B}</td><td class="sum">${pc(r.p)}</td></tr>`).join('')}</tbody></table></div><p class="stat">${L.kunci}</p></div>`;
}

/* ---------- eksport ---------- */
const skrip = {}, muatkan = u => skrip[u] ??= new Promise((y, n) => { const s = document.createElement('script'); s.src = 'lib/' + u; s.onload = y; s.onerror = () => { delete skrip[u]; n(Error('skrip')); }; document.head.append(s); });
async function eksport(f) {
  const s = $('fail'), L = jadual(), [, , tj] = julat(); s.textContent = 'Menyediakan fail…';
  const sum = ['Hadir', 'Lewat', 'Tidak hadir', 'Bersebab', '%'];
  const isi = L.rows.map((r, i) => [i + 1, r.nama, namaG(r.ting), ...L.sel(r).map(x => x[0]), r.H, r.L, r.T, r.B, r.p == null ? '' : Math.round(r.p * 10) / 10]);
  // Dalam fail data, tarikh penuh lebih jelas daripada kepala dua baris
  const kepF = ['Bil', 'Nama', 'Tingkatan', ...(L.butir ? L.lajur.map(x => `${+x.tarikh.slice(8)}/${+x.tarikh.slice(5, 7)} ${WAKTU[x.waktu]}`) : L.kepala.map(k => k[0])), ...sum];
  try {
    let d;
    if (f === 'csv') { const q = v => { v = String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; d = '\ufeff' + [kepF, ...isi].map(r => r.map(q).join(',')).join('\r\n'); }
    else if (f === 'xlsx') {
      await muatkan('xlsx.full.min.js'); const X = self.XLSX, wb = X.utils.book_new(), a = X.utils.aoa_to_sheet([['Kehadiran surau, ' + tj], [L.skop + '. Purata ' + pc(L.p)], [], kepF, ...isi, [], [L.kunci]]);
      a['!cols'] = [{ wch: 5 }, { wch: 36 }, { wch: 14 }, ...L.kepala.map(() => ({ wch: 13 })), ...sum.map(() => ({ wch: 11 }))]; X.utils.book_append_sheet(wb, a, 'Kehadiran'); d = X.write(wb, { type: 'array', bookType: 'xlsx' });
    } else {
      await muatkan('jspdf.umd.min.js'); await muatkan('jspdf.plugin.autotable.min.js');
      const p = new self.jspdf.jsPDF({ orientation: 'landscape' }), n = L.kepala.length, akhir = 3 + n;
      p.setFontSize(15); p.text('Laporan kehadiran surau', 12, 14); p.setFontSize(10); p.text(`${tj}   |   ${L.skop}   |   ${L.lajur.length} kali diambil   |   Purata ${pc(L.p)}`, 12, 20);
      p.autoTable({ head: [['Bil', 'Nama', 'Tingkatan', ...L.kepala.map(k => k.join('\n')), 'Hadir', 'Lewat', 'Tidak\nhadir', 'Ber-\nsebab', '%']], body: isi, startY: 24, margin: { left: 10, right: 10, bottom: 12 }, theme: 'grid',
        styles: { fontSize: n > 20 ? 6.5 : 8, cellPadding: n > 20 ? .7 : 1.1, halign: 'center', textColor: 20, lineColor: 170, lineWidth: .1 }, headStyles: { fillColor: [0, 109, 119], textColor: 255 }, columnStyles: { 0: { cellWidth: 8 }, 1: { halign: 'left', cellWidth: 50 }, 2: { cellWidth: 27 } },
        didParseCell: h => { const c = h.column.index; if (c === 1) h.cell.styles.halign = 'left'; if (h.section === 'body' && L.butir && c > 2 && c < akhir && /[LTB]/.test(h.cell.raw)) { h.cell.styles.fontStyle = 'bold'; if (h.cell.raw === 'T') h.cell.styles.textColor = [200, 29, 58]; } } });
      let y = p.lastAutoTable.finalY + 6; if (y > 180) { p.addPage(); y = 16; } p.setFontSize(8); p.text(L.kunci, 12, y); p.setFontSize(10); p.text('Tandatangan guru: ______________________________        Tarikh: __________________', 12, y + 16); d = p.output('arraybuffer');
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([d])); a.download = `Kehadiran surau ${tj} ${L.skop}.${f}`.replace(/[^\p{L}\p{N}. _-]/gu, ''); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    s.textContent = 'Fail sedia.';
  } catch { s.textContent = 'Fail tidak dapat disediakan. Cuba lagi.'; }
}

/* ---------- paparan: murid dan akses ---------- */
function vMurid() {
  const ada = hidup().length > 0, g = G(), m = murid(g), x = murid(g, false), sorok = tingkatan.filter(g => g.asrama === asr && g.aktif === false);
  $('kosongT').hidden = tingkatan.length > 0; $('isiM').hidden = $('tingNama').hidden = $('tingSorok').hidden = !ada;
  cip($('tingM'), g => `<small>${murid(g).length}</small>`);
  $('mT').textContent = g ? `${g.nama}, ${ASRAMA[asr]}: ${m.length} murid` : '';
  $('mL').innerHTML = m.map((m, i) => `<li><i>${i + 1}</i><span>${E(m.nama)}</span><button data-d="edit" data-v="${E(m.id)}" aria-label="Edit ${E(m.nama)}">Edit</button></li>`).join('') || '<p style="padding:16px 0">Belum ada murid. Tekan Tambah murid dan tampal senarai nama.</p>';
  $('mK').innerHTML = x.length ? `<h3>Sudah dikeluarkan</h3><ol>${x.map(m => `<li><i></i><span>${E(m.nama)}</span><button data-a="masukSemula" data-v="${E(m.id)}">Masukkan semula</button></li>`).join('')}</ol>` : '';
  $('tK').innerHTML = sorok.length ? `<h3>Tingkatan yang disorokkan</h3><ol>${sorok.map(g => `<li><i></i><span>${E(g.nama)}</span><button data-a="tingSemula" data-v="${E(g.id)}">Paparkan semula</button></li>`).join('')}</ol>` : '';
}
const menunggu = () => akses.filter(a => a.peranan === 'menunggu');
function vAkses() {
  const u = Object.keys(PERANAN), w = menunggu(), ada = akses.filter(a => a.peranan in PERANAN), x = akses.filter(a => a.peranan === 'ditolak');
  $('aM').hidden = !w.length;
  $('aM').innerHTML = w.length ? `<h2>${w.length} menunggu kelulusan</h2><ol class="al">${w.map(a => `<li><div><b>${E(a.nama)}</b><br><small>Mohon sebagai ${a.mohon === 'guru' ? 'guru' : 'pengawas'}, ${E(SKOP[a.asrama]?.toLowerCase())}<br>${E(a.emel)}</small></div><div class="row"><button class="pri" data-d="akses" data-v="${E(a.id)}">Semak</button></div></li>`).join('')}</ol>` : '';
  $('aT').textContent = `${ada.length} orang mempunyai akses`;
  $('aL').innerHTML = ada.sort((a, b) => u.indexOf(a.peranan) - u.indexOf(b.peranan) || a.nama.localeCompare(b.nama, 'ms')).map(a => `<li><div><b>${E(a.nama)}</b><br><small>${PERANAN[a.peranan]}, ${SKOP[a.asrama]?.toLowerCase()}<br>${E(a.emel)}</small></div>${a.id === saya.uid ? '<small>Anda</small>' : `<button data-d="akses" data-v="${E(a.id)}" aria-label="Edit ${E(a.nama)}">Edit</button>`}</li>`).join('');
  $('aX').innerHTML = x.length ? `<h3>Ditolak atau dibuang</h3><ol class="al">${x.map(a => `<li><div>${E(a.nama)}<br><small>${E(a.emel)}</small></div><button data-d="akses" data-v="${E(a.id)}">Semak semula</button></li>`).join('')}</ol>` : '';
}

/* ---------- paparan: masalah ---------- */
const semuaMasalah = () => Object.entries(masalah).flatMap(([a, xs]) => xs.map(x => ({ ...x, a }))).sort((a, b) => b.masa - a.masa);
const namaMurid = (a, ids) => ids.map(id => tingkatan.filter(g => g.asrama === a).map(g => g.murid?.[id] && `${g.murid[id].nama} (${g.nama})`).find(Boolean) || 'Nama tidak dijumpai');
function vMasalah() {
  const S = semuaMasalah(), f = $('xS').value, buka = S.filter(x => x.status !== 'selesai').length;
  const xs = S.filter(x => !f || (f === 'buka' ? x.status !== 'selesai' : x.status === f));
  $('xT').textContent = guru() ? `${buka} masalah belum selesai` : 'Laporan masalah saya'; $('xF').hidden = !S.length;
  $('xL').innerHTML = xs.map(x => `<li><div><span class="tanda ${x.status}">${TINDAKAN[x.status]}</span> <b>${E(x.jenis)}</b><p>${E(x.butiran)}</p>${x.murid?.length ? `<p><small>Murid terlibat: ${E(namaMurid(x.a, x.murid).join(', '))}</small></p>` : ''}<small>${pjg(x.tarikh)}, ${WAKTU[x.waktu] || 'luar waktu solat'}${guru() ? `. ${SKOP[x.a]}. Dilapor oleh ${E(x.oleh)}` : ''}</small>${x.balas ? `<p class="balas">Maklum balas: ${E(x.balas)}</p>` : ''}</div>${guru() ? `<button data-d="tindakan" data-v="${E(x.a + '/' + x.id)}" aria-label="Kemas kini ${E(x.jenis)}">Kemas kini</button>` : ''}</li>`).join('') || `<p style="padding:16px 0">${S.length ? 'Tiada masalah dalam pilihan ini.' : 'Belum ada laporan masalah.'}</p>`;
}

/* ---------- papar ---------- */
function lukis() {
  const boleh = { tanda: true, masalah: true, laporan: guru(), murid: admin(), akses: admin() };
  if (peranan && !boleh[tab]) tab = 'tanda';
  if (!hidup().some(g => g.id === ting)) ting = hidup()[0]?.id || null;
  const siap = !!peranan && tOK, v = siap && tab === 'tanda' && !ting ? (admin() ? 'murid' : null) : tab;
  $('load').hidden = !peranan || (tOK && !!v); if (siap && !v) $('load').textContent = 'Pentadbir belum menambah tingkatan dan nama murid.';
  $('v-masuk').hidden = !!peranan; $('nav').hidden = !peranan; $('keluar').hidden = !saya;
  $('fMasuk').hidden = !!saya || !api; $('fMohon').hidden = !(saya && !peranan && borang);
  for (const x in boleh) $('v-' + x).hidden = !(siap && v === x);
  document.querySelectorAll('nav a').forEach(a => { const h = a.hash.slice(1); a.hidden = !boleh[h]; if (h === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  $('asrama').hidden = !(siap && dua2() && (v === 'tanda' || v === 'murid'));
  $('asrama').innerHTML = Object.entries(ASRAMA).map(([a, l]) => `<button data-a="asrama" data-v="${a}" aria-pressed="${a === asr}">Asrama ${l.toLowerCase()}</button>`).join('');
  $('bA').textContent = (admin() && menunggu().length) || ''; $('bM').textContent = (guru() && semuaMasalah().filter(x => x.status === 'baru').length) || '';
  if (v === 'tanda' && siap) $('atas').dataset.w = wkt; else delete $('atas').dataset.w;
  if (siap && v) ({ tanda: vTanda, laporan: vLaporan, murid: vMurid, akses: vAkses, masalah: vMasalah })[v]();
}

/* ---------- tindakan ---------- */
const cuba = p => p.catch(() => alert('Tidak dapat disimpan. Semak internet dan cuba lagi.'));
const setM = (mid, d) => api.simpanTingkatan(asr, ting, { murid: { [mid]: d } });
const A = {
  hariKe: v => keHari(geser(tar, +v)), hariIni: () => keHari(kini()),
  waktu: v => { wkt = v; status(''); lukis(); }, ting: v => { ting = v; status(''); lukis(); },
  tanda: (v, m) => ubah(sid(), ting, { [m]: tanda(sid(), ting)[m] === v ? null : v }),
  baki: v => { const t = tanda(sid(), ting); ubah(sid(), ting, Object.fromEntries(murid(G()).filter(m => !t[m.id]).map(m => [m.id, v]))); },
  kosong: () => ubah(sid(), ting, Object.fromEntries(Object.keys(tanda(sid(), ting)).map(m => [m, null]))),
  undur: () => { const i = undo.findLastIndex(u => u.id === sid() && u.g === ting); if (i >= 0) { const u = undo.splice(i, 1)[0]; ubah(u.id, u.g, u.x, false); } },
  mod: v => { mod = v; $('fail').textContent = ''; lukis(); },
  julatKe: v => { const d = D(tr); if (mod === 'minggu') d.setUTCDate(d.getUTCDate() + 7 * v); else { d.setUTCDate(1); if (mod === 'bulan') d.setUTCMonth(d.getUTCMonth() + +v); else d.setUTCFullYear(d.getUTCFullYear() + +v); } tr = iso(d); $('fail').textContent = ''; lukis(); },
  cubaLagi: () => { kunciJulat = ''; lukis(); },
  eksport,
  semuaTing: () => cuba(Promise.all(Object.keys(ASRAMA).flatMap(a => TINGKATAN.map((nama, i) => api.simpanTingkatan(a, a + 't' + i, { nama, murid: {} }))))),
  asrama: v => { if (v === asr) return; siramSemua(); asr = v; ting = null; status(''); pantauHari(); },
  masukSemula: v => cuba(setM(v, { aktif: true })), tingSemula: v => cuba(api.simpanTingkatan(asr, v, { aktif: true }))
};
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a) A[b.dataset.a](b.dataset.v, b.dataset.m); else if (b.dataset.d) buka(b.dataset.d, b.dataset.v); });
$('tarikh').onchange = e => { if (e.target.value) keHari(e.target.value); };
$('cari').oninput = senarai;
$('xS').onchange = () => lukis();
for (const i of ['lAsr', 'lTing', 'lWaktu', 'lSusun']) $(i).onchange = () => { $('fail').textContent = ''; lukis(); };

/* ---------- dialog ---------- */
const nm = v => v.replace(/\s+/g, ' ').trim();
const med = (l, v = '', x = '') => `<label>${l}<input id="dn" required maxlength="80" value="${E(v)}" ${x}></label>`;
const senaraiNama = v => v.split(/\n/).map(s => nm(s.replace(/^\s*\d+\s*[.):\t]\s*/, ''))).filter(Boolean);
const salah = s => Object.assign(Error(s), { papar: s });
const DL = {
  tambah: { t: () => `Tambah murid ${namaG(G())}`, h: () => '<label>Nama murid, satu nama sebaris<textarea id="dt" required></textarea></label><small>Boleh salin satu lajur nama daripada Excel dan tampal di sini.</small>', ok: 'Tambah', go: async () => {
    const ada = new Set(Object.values(G().murid || {}).map(m => m.nama.toLowerCase())), b = {}; let s = 0;
    for (const n of senaraiNama($('dt').value)) { const k = n.toLowerCase(); if (ada.has(k)) { s++; continue; } ada.add(k); b[uid()] = { nama: n, aktif: true, sejak: kini() }; }
    if (!Object.keys(b).length) throw salah(s ? 'Semua nama ini sudah ada dalam senarai.' : 'Isi sekurang-kurangnya satu nama.');
    await api.simpanTingkatan(asr, ting, { murid: b });
  } },
  edit: { t: () => 'Edit murid', h: v => med('Nama murid', G().murid[v].nama) + `<label>Tingkatan<select id="dg2">${hidup().map(g => `<option value="${E(g.id)}" ${g.id === ting ? 'selected' : ''}>${E(g.nama)}</option>`).join('')}</select></label><label class="ck"><input type="checkbox" id="dk">Keluarkan daripada senarai (rekod lama disimpan)</label>`, ok: 'Simpan', go: v => {
    const m = { ...G().murid[v], nama: nm($('dn').value), aktif: !$('dk').checked }, ke = $('dg2').value;
    return ke === ting ? setM(v, m) : api.pindahMurid(asr, ting, ke, v, m);
  } },
  tingBaru: { t: () => 'Tambah tingkatan', h: () => med('Nama tingkatan'), ok: 'Tambah', go: async () => { const id = asr + uid(); await api.simpanTingkatan(asr, id, { nama: nm($('dn').value), murid: {} }); ting = id; lukis(); } },
  tingNama: { t: () => 'Tukar nama tingkatan', h: () => med('Nama tingkatan', G().nama), ok: 'Simpan', go: () => api.simpanTingkatan(asr, ting, { nama: nm($('dn').value) }) },
  tingSorok: { t: () => `Sorokkan ${G().nama}?`, h: () => '<p>Tingkatan ini tidak lagi muncul untuk ditanda. Nama dan rekod lama kekal dalam laporan, dan boleh dipaparkan semula.</p>', ok: 'Sorokkan', bad: 1, go: () => api.simpanTingkatan(asr, ting, { aktif: false }) },
  akses: { t: v => akses.find(x => x.id === v).peranan === 'menunggu' ? 'Luluskan permohonan' : 'Edit akses', h: v => {
    const a = akses.find(x => x.id === v), baru = !(a.peranan in PERANAN), p = baru ? a.mohon : a.peranan, op = (o, k) => Object.entries(o).map(([v, l]) => `<option value="${v}" ${v === k ? 'selected' : ''}>${l}</option>`).join('');
    return med('Nama', a.nama) + `<p>${E(a.emel)}</p>` + (baru ? '<p class="note">Pastikan orang ini memang mendaftar sendiri sebelum meluluskan.</p>' : '') +
      `<label>Peranan<select id="dp">${op({ pengawas: 'Pengawas: tanda hari ini dan lapor masalah', guru: 'Guru: tanda, laporan dan masalah', admin: 'Pentadbir: semua, termasuk nama dan akses', ditolak: baru ? 'Tolak permohonan' : 'Buang akses' }, p)}</select></label><label>Asrama<select id="da">${op(SKOP, a.asrama)}</select></label>`;
  }, ok: 'Simpan', go: v => {
    const { id, ...a } = akses.find(x => x.id === v), peranan = $('dp').value, asrama = peranan === 'admin' ? 'LP' : $('da').value;
    if (peranan === 'pengawas' && asrama === 'LP') throw salah('Pilih satu asrama sahaja untuk pengawas.');
    return api.simpanAkses(id, { ...a, nama: nm($('dn').value), peranan, asrama });
  } },
  lapor: { t: () => 'Lapor masalah', h: () => '<p class="note">Untuk kecemasan, beritahu warden terus. Jangan tulis sebab uzur murid.</p>' +
    (dua2() ? `<label>Asrama<select id="xa">${Object.entries(ASRAMA).map(([a, l]) => `<option value="${a}" ${a === asr ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : '') +
    `<label>Jenis masalah<select id="xj" required><option value="">Pilih jenis</option>${JENIS.map(j => `<option>${j}</option>`).join('')}</select></label><label>Waktu<select id="xw">${Object.entries(WAKTU).map(([k, l]) => `<option value="${k}" ${k === waktuKini() ? 'selected' : ''}>${l}</option>`).join('')}<option value="lain">Luar waktu solat</option></select></label>
<label>Apa yang berlaku?<textarea id="xb" required maxlength="2000"></textarea></label><div><label>Murid terlibat (tidak wajib)<input type="search" id="xq" placeholder="Cari nama"></label><div class="pilihM" id="xm" hidden></div><p class="stat" id="xn"></p></div>`, ok: 'Hantar laporan', siap: () => {
    const pilih = new Set(), a = () => $('xa')?.value || asr;
    const senarai = () => { const q = $('xq').value.trim().toLowerCase(), m = tingkatan.filter(g => g.asrama === a() && g.aktif !== false).flatMap(g => murid(g).map(m => ({ ...m, g: g.nama }))).filter(m => pilih.has(m.id) || (q && m.nama.toLowerCase().includes(q)));
      $('xm').hidden = !m.length; $('xm').innerHTML = m.slice(0, 40).map(m => `<label class="ck"><input type="checkbox" value="${E(m.id)}" ${pilih.has(m.id) ? 'checked' : ''}><span>${E(m.nama)}<br><small>${E(m.g)}</small></span></label>`).join(''); $('xn').textContent = q && !m.length ? 'Tiada nama yang sepadan.' : pilih.size ? pilih.size + ' murid dipilih' : ''; };
    $('xq').oninput = senarai; $('xm').onchange = e => { if (e.target.checked) pilih.add(e.target.value); else pilih.delete(e.target.value); $('xn').textContent = pilih.size + ' murid dipilih'; };
    if ($('xa')) $('xa').onchange = () => { pilih.clear(); senarai(); }; $('dlg')._pilih = pilih;
  }, go: () => {
    const butiran = $('xb').value.trim(), murid = [...$('dlg')._pilih]; if (!butiran) throw salah('Tulis apa yang berlaku dahulu.'); if (murid.length > 30) throw salah('Pilih tidak lebih daripada 30 murid.');
    return api.hantarMasalah($('xa')?.value || asr, { tarikh: kini(), waktu: $('xw').value, jenis: $('xj').value, murid, butiran, uid: saya.uid, oleh: saya.nama, status: 'baru', balas: '' });
  } },
  tindakan: { t: () => 'Kemas kini masalah', h: v => { const x = semuaMasalah().find(x => x.a + '/' + x.id === v); return `<p>${E(x.jenis)}: ${E(x.butiran)}</p><label>Status<select id="xt">${Object.entries(TINDAKAN).map(([k, l]) => `<option value="${k}" ${k === x.status ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label>Maklum balas kepada pelapor<textarea id="xr" maxlength="1000">${E(x.balas)}</textarea></label>`; }, ok: 'Simpan', go: v => { const [a, id] = v.split('/'); return api.kemasMasalah(a, id, { status: $('xt').value, balas: $('xr').value.trim() }); } }
};
function buka(n, v) {
  const o = DL[n];
  $('dlg').innerHTML = `<form><h2>${E(o.t(v))}</h2>${o.h(v)}<p class="err" id="de" role="alert"></p><div class="row"><button class="${o.bad ? 'bad' : 'pri'}" id="dg">${o.ok}</button><button type="button" id="dx">Batal</button></div></form>`;
  o.siap?.(); $('dlg').showModal(); $('dx').onclick = () => $('dlg').close();
  $('dlg').firstChild.onsubmit = async e => {
    e.preventDefault(); if ($('dn') && !nm($('dn').value)) { $('de').textContent = 'Isi nama dahulu.'; return; }
    $('dg').disabled = true; $('dg').textContent = 'Sebentar…';
    try { await o.go(v); $('dlg').close(); }
    catch (e) { $('de').textContent = e.papar || 'Tidak berjaya. Semak internet dan cuba lagi.'; $('dg').disabled = false; $('dg').textContent = o.ok; }
  };
}

/* ---------- log masuk dan mula ---------- */
const RALAT = {
  'auth/unauthorized-domain': 'Alamat laman ini belum dibenarkan dalam Firebase (Authentication > Settings > Authorized domains).',
  'auth/operation-not-allowed': 'Cara log masuk ini belum dihidupkan dalam Firebase (Authentication > Sign-in method).',
  'auth/configuration-not-found': 'Authentication belum dihidupkan dalam Firebase.',
  'auth/popup-blocked': 'Pelayar menyekat tetingkap log masuk. Benarkan pop-up, kemudian cuba lagi.',
  'auth/popup-closed-by-user': 'Log masuk dibatalkan.', 'auth/cancelled-popup-request': 'Log masuk dibatalkan.',
  'auth/invalid-credential': 'Emel atau kata laluan salah.', 'auth/wrong-password': 'Emel atau kata laluan salah.', 'auth/user-not-found': 'Emel atau kata laluan salah.',
  'auth/email-already-in-use': 'Emel ini sudah didaftarkan. Tekan Saya sudah ada akaun, atau guna Log masuk dengan Google.',
  'auth/weak-password': 'Kata laluan terlalu mudah. Guna sekurang-kurangnya 8 aksara.', 'auth/invalid-email': 'Emel tidak lengkap.',
  'auth/too-many-requests': 'Terlalu banyak cubaan. Tunggu beberapa minit, kemudian cuba lagi.', 'auth/user-disabled': 'Akaun ini telah disekat.',
  'auth/network-request-failed': 'Tiada sambungan internet. Cuba lagi.'
};
const mesej = s => { $('mm').textContent = s; };
const mati = e => mesejMati(e?.code === 'permission-denied' ? 'Akses ditolak. Semak firestore.rules sudah diterbitkan dalam Firebase.' : 'Rekod tidak dapat dicapai. Muat semula halaman ini.');
function mesejMati(s) { tutup(); mesej(s); lukis(); }
function tutup() { henti.forEach(f => f()); henti = []; hentiHari.forEach(f => f()); hentiHari = []; peranan = null; skop = ''; tOK = false; tDapat = {}; tingkatan = []; masalah = {}; akses = []; kunciJulat = ''; data = null; undo = []; }

let borang = false;
function mulaKerja(p, s) {
  if (p === peranan && s === skop) return; siramSemua(); tutup(); borang = false; peranan = p; skop = s; if (!skop.includes(asr)) asr = skop[0]; if (!guru()) tar = kini();
  for (const a of skop) {
    henti.push(api.pantauTingkatan(a, q => { tDapat[a] = q.map(g => ({ ...g, asrama: a })); tingkatan = Object.values(tDapat).flat().map(g => ({ ...g, urutan: susunan(g) })).sort((a, b) => a.urutan - b.urutan); tOK = Object.keys(tDapat).length === skop.length; lukis(); }, mati));
    henti.push(api.pantauMasalah(a, guru() ? null : saya.uid, q => { masalah[a] = q; lukis(); }, () => {}));
  }
  if (admin()) henti.push(api.pantauAkses(q => { akses = q; lukis(); }, () => {}));
  pantauHari();
}
function masukSebagai(u) {
  if (saya && u?.uid !== saya.uid) { location.reload(); return; } // tukar akaun: buang data dari skrin
  if (saya) return;
  if (!u) { mesej('Hanya guru dan pengawas yang diluluskan boleh membuka rekod.'); modLog(false); lukis(); return; }
  saya = u; mesej('Menyemak akses…'); lukis(); let dicuba = false;
  const papar = (tajuk, m, b) => { if (peranan) tutup(); borang = b; $('mH').textContent = tajuk; mesej(m); lukis(); };
  const semak = a => {
    if (!a) { $('pn').value ||= saya.nama; papar('Lengkapkan pendaftaran', `Akaun ${u.emel} sudah dibuat. Isi maklumat ini supaya pentadbir boleh meluluskan.`, true); }
    else if (a.peranan === 'menunggu') papar('Menunggu kelulusan', `Permohonan ${a.nama} sudah dihantar. Halaman ini akan terbuka sendiri selepas pentadbir meluluskan.`, false);
    else papar('Tiada akses', `Akaun ${u.emel} tidak mempunyai akses. Hubungi pentadbir jika ini satu kesilapan.`, false);
  };
  api.pantauSaya(u.uid, async a => {
    if (a?.peranan in PERANAN) { saya.nama = a.nama || saya.nama; mulaKerja(a.peranan, a.peranan === 'admin' ? 'LP' : a.asrama); return; }
    if (dicuba || a?.peranan === 'ditolak') return semak(a); dicuba = true;
    // Pemilik yang dinamakan dalam firestore.rules mendaftar sendiri kali pertama. Orang lain ditolak oleh peraturan.
    try { await api.simpanAkses(u.uid, { nama: a?.nama || u.nama || u.emel, emel: u.emel, mohon: 'guru', peranan: 'admin', asrama: 'LP' }); } catch { semak(a); }
  }, mati);
}
$('fMohon').onsubmit = async e => {
  e.preventDefault(); const nama = nm($('pn').value); if (!nama) return; $('pG').disabled = true;
  try { await api.simpanAkses(saya.uid, { nama, emel: saya.emel, mohon: $('pj').value, asrama: $('pa').value, peranan: 'menunggu' }); }
  catch { mesej('Permohonan tidak dapat dihantar. Semak internet dan cuba lagi.'); }
  $('pG').disabled = false;
};
let daftar = false;
function modLog(d) {
  daftar = d; $('mH').textContent = d ? 'Daftar akaun baharu' : 'Log masuk'; $('fG').textContent = d ? 'Daftar' : 'Log masuk'; $('fT').textContent = d ? 'Saya sudah ada akaun' : 'Daftar akaun baharu';
  $('fL').hidden = d; $('fk').autocomplete = d ? 'new-password' : 'current-password'; $('fk').minLength = d ? 8 : 0;
}
$('fT').onclick = () => { modLog(!daftar); mesej(daftar ? 'Kata laluan sekurang-kurangnya 8 aksara. Pentadbir perlu meluluskan akaun sebelum anda boleh menanda.' : 'Hanya guru dan pengawas yang diluluskan boleh membuka rekod.'); };
const cubaLog = async f => { $('fG').disabled = true; try { await f(); } catch (e) { mesej(RALAT[e.code] || `Tidak berjaya (${e.code || 'ralat'}).`); } $('fG').disabled = false; };
$('fMasuk').onsubmit = e => { e.preventDefault(); const m = $('fe').value.trim(), k = $('fk').value; cubaLog(() => daftar ? api.daftarEmel(m, k) : api.masukEmel(m, k)); };
$('fL').onclick = () => { const m = $('fe').value.trim(); if (!m || !$('fe').checkValidity()) { mesej('Isi emel anda dahulu, kemudian tekan Lupa kata laluan.'); $('fe').focus(); return; } cubaLog(async () => { await api.lupa(m); mesej('Jika emel ini berdaftar, pautan untuk menukar kata laluan sudah dihantar. Semak juga folder spam.'); }); };
$('google').onclick = () => cubaLog(() => api.masukGoogle());
$('keluar').onclick = () => { if (belumSiap()) { siramSemua(); status('Menyimpan… Tunggu sebentar, kemudian log keluar.'); return; } api.keluar(); };
const laluan = () => { tab = location.hash.slice(1) || 'tanda'; lukis(); };
addEventListener('hashchange', laluan); laluan();

const demo = new URLSearchParams(location.search).get('contoh');
if (demo !== null) {
  const { sambungDemo } = await import('./demo.js');
  const p = { guru: { nama: 'Guru Contoh', peranan: 'guru', asrama: 'LP' }, lelaki: { nama: 'Pengawas Contoh', peranan: 'pengawas', asrama: 'L' }, perempuan: { nama: 'Pengawas Contoh', peranan: 'pengawas', asrama: 'P' } }[demo] || { nama: 'Cikgu Contoh', peranan: 'admin', asrama: 'LP' };
  api = sambungDemo(kini(), p, TINGKATAN); $('demo').hidden = false;
  masukSebagai({ uid: 'contoh', emel: 'contoh@surau', nama: p.nama });
} else {
  const { adaConfig, sambung } = await import('./firebase.js');
  if (!adaConfig) { mesej('Firebase belum dipasang. Ikut langkah dalam README, kemudian isi config.js.'); $('contoh').hidden = false; }
  else try { const tunggu = []; let sedia = false; api = await sambung(u => sedia ? masukSebagai(u) : tunggu.push(u)); sedia = true; tunggu.forEach(masukSebagai); }
  catch { mesej('Firebase tidak dapat dimuatkan. Semak internet dan muat semula halaman.'); }
}
