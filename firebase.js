// Log masuk dan simpanan Firestore. Data dipisahkan: asrama/L/... dan asrama/P/...
import { firebaseConfig } from './config.js';
const V = 'https://www.gstatic.com/firebasejs/11.10.0/firebase-';
export const adaConfig = !!firebaseConfig.apiKey;

// tukar(null) apabila log keluar, tukar({uid, emel, nama}) apabila log masuk
export async function sambung(tukar) {
  const [A, U, F] = await Promise.all([import(V + 'app.js'), import(V + 'auth.js'), import(V + 'firestore.js')]);
  const app = A.initializeApp(firebaseConfig), auth = U.getAuth(app), fs = F.getFirestore(app);
  auth.languageCode = 'ms';
  U.onAuthStateChanged(auth, u => tukar(u && { uid: u.uid, emel: u.email.toLowerCase(), nama: u.displayName || '' }));

  const dok = (...p) => F.doc(fs, ...p), kol = (...p) => F.collection(fs, ...p);
  const data = d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) });
  const pantau = (q, ya, ralat) =>
    F.onSnapshot(q, { includeMetadataChanges: true }, s => { if (!s.metadata.fromCache) ya(s.docs.map(data)); }, ralat);

  return {
    masukGoogle() {
      const g = new U.GoogleAuthProvider(); g.setCustomParameters({ prompt: 'select_account' });
      return U.signInWithPopup(auth, g);
    },
    masukEmel: (e, k) => U.signInWithEmailAndPassword(auth, e, k),
    daftarEmel: (e, k) => U.createUserWithEmailAndPassword(auth, e, k),
    lupa: e => U.sendPasswordResetEmail(auth, e),
    keluar: () => U.signOut(auth),

    pantauSaya: (uid, ya, ralat) =>
      F.onSnapshot(dok('akses', uid), { includeMetadataChanges: true }, d => { if (!d.metadata.fromCache && !d.metadata.hasPendingWrites) ya(d.exists() ? d.data() : null); }, ralat),
    pantauAkses: (ya, ralat) => pantau(kol('akses'), ya, ralat),
    simpanAkses: (uid, d) => F.setDoc(dok('akses', uid), d),

    pantauTingkatan: (a, ya, ralat) => pantau(kol('asrama', a, 'tingkatan'), ya, ralat),
    // d digabungkan dengan data sedia ada, jadi dua orang boleh mengedit serentak
    simpanTingkatan: (a, id, d) => F.setDoc(dok('asrama', a, 'tingkatan', id), d, { merge: true }),
    pindahMurid(a, dari, ke, mid, m) {
      const b = F.writeBatch(fs);
      b.set(dok('asrama', a, 'tingkatan', dari), { murid: { [mid]: F.deleteField() } }, { merge: true });
      b.set(dok('asrama', a, 'tingkatan', ke), { murid: { [mid]: m } }, { merge: true });
      return b.commit();
    },

    // ya(data atau null, adakah daripada pelayan)
    pantauSesi: (a, id, ya, ralat) =>
      F.onSnapshot(dok('asrama', a, 'sesi', id), { includeMetadataChanges: true }, d => ya(d.exists() ? d.data() : null, !d.metadata.fromCache), ralat),
    // null dalam t bermaksud tanda dibuang
    tulisSesi(a, id, d) {
      const t = {};
      for (const [k, x] of Object.entries(d.t)) t[k] = Object.fromEntries(Object.entries(x).map(([m, s]) => [m, s ?? F.deleteField()]));
      return F.setDoc(dok('asrama', a, 'sesi', id), { ...d, t }, { merge: true });
    },
    julat: async (a, dari, hingga) =>
      (await F.getDocsFromServer(F.query(kol('asrama', a, 'sesi'), F.where('tarikh', '>=', dari), F.where('tarikh', '<=', hingga)))).docs.map(d => d.data()),

    // uid diberi untuk pengawas: laporan sendiri sahaja
    pantauMasalah: (a, uid, ya, ralat) =>
      pantau(uid ? F.query(kol('asrama', a, 'masalah'), F.where('uid', '==', uid)) : F.query(kol('asrama', a, 'masalah'), F.orderBy('masa', 'desc'), F.limit(200)),
        q => ya(q.map(d => ({ ...d, masa: d.masa?.toMillis?.() ?? 0 }))), ralat),
    hantarMasalah: (a, d) => F.addDoc(kol('asrama', a, 'masalah'), { ...d, masa: F.serverTimestamp() }),
    kemasMasalah: (a, id, d) => F.updateDoc(dok('asrama', a, 'masalah', id), d)
  };
}
