// ============================================================
// KONFIGURASI WAJIB: ganti baris di bawah dengan URL Web App
// Apps Script Anda (Deploy > Manage deployments > URL, akhiran /exec).
// Contoh: https://script.google.com/macros/s/AKfyxxxxxxxx/exec
// ============================================================
var API_URL = ''https://script.google.com/macros/s/AKfycbxQKgwlU2wcCueI0U9Ntqvn1xSaI480NNui8HxSHjhQdG8q10W39XXEtYCBxYdHZDUQ/exec' ;
// KONFIGURASI WAJIB: ganti baris di bawah dengan URL Web App
// Apps Script Anda (Deploy > Manage deployments > URL, akhiran /exec).
// Contoh: https://script.google.com/macros/s/AKfyxxxxxxxx/exec
// ============================================================
var API_URL = 'https://script.google.com/macros/s/AKfycbxQKgwlU2wcCueI0U9Ntqvn1xSaI480NNui8HxSHjhQdG8q10W39XXEtYCBxYdHZDUQ/exec';

var SESSION_KEY = 'fe_login_session';
function saveSession(p){ try { localStorage.setItem(SESSION_KEY, JSON.stringify({ email: p.email||'', role: p.role||'', name: p.name||'' })); } catch(e){} }
function loadSession(){ try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch(e){ return null; } }
function clearSession(){ try { localStorage.removeItem(SESSION_KEY); } catch(e){} }

// ---------------- helpers ----------------
function el(id){ return document.getElementById(id); }
function fmt(n){ var v = Number(n || 0); return v.toLocaleString('id-ID'); }
function numOnly(n){ return Number(String(n || '').replace(/[^0-9\-]/g,'')) || 0; }
function toID(iso){ if(!iso) return ''; var p = iso.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
function toISO(dmy){ if(!dmy) return ''; var p = String(dmy).split('/'); return p.length === 3 ? p[2] + '-' + p[1] + '-' + p[0] : ''; }
function esc_(s){ return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;'); }
function toast(msg, type){
  var t = document.createElement('div');
  t.className = 'toast ' + (type || '');
  t.textContent = msg;
  el('toast-wrap').appendChild(t);
  setTimeout(function(){ t.remove(); }, 3200);
}
// Pemanggil backend lewat JSONP (tag <script>), supaya tidak diblokir CORS.
// fn = nama fungsi di Apps Script; args = array argumen; ok = callback hasil.
var JSONP_SEQ = 0;
function call(fn, args, ok){
  var sess = loadSession() || {};
  var cb = 'fe_cb_' + (++JSONP_SEQ) + '_' + Date.now();
  window[cb] = function(res){
    try { delete window[cb]; } catch(e){ window[cb] = undefined; }
    var tag = document.getElementById(cb);
    if (tag && tag.parentNode) tag.parentNode.removeChild(tag);
    if (!res){ toast('Tidak ada respon server.','err'); return; }
    if (res.ok === false){ toast(res.error || 'Terjadi kesalahan.','err'); return; }
    ok(res.data !== undefined ? res.data : res);
  };
  var q = new URLSearchParams();
  q.set('api', '1');
  q.set('action', fn);
  q.set('args', JSON.stringify(args || []));
  if (sess.email) q.set('email', sess.email);
  q.set('callback', cb);
  var tag = document.createElement('script');
  tag.id = cb;
  tag.src = API_URL + (API_URL.indexOf('?') >= 0 ? '&' : '?') + q.toString();
  tag.onerror = function(){
    try { delete window[cb]; } catch(e){}
    if (tag.parentNode) tag.parentNode.removeChild(tag);
    toast('Gagal menghubungi server. Isi API_URL dengan URL Web App dan pastikan deployment access = Anyone.', 'err');
  };
  document.body.appendChild(tag);
}
function openModal(title, bodyHtml, footHtml){
  el('modal-title').textContent = title;
  el('modal-body').innerHTML = bodyHtml;
  el('modal-foot').innerHTML = footHtml || '';
  el('modal-overlay').classList.add('show');
}
function closeModal(){ el('modal-overlay').classList.remove('show'); }

// ---------------- Akses user (login + role Admin/Staf) ----------------
var ME = { authorized:false, role:'', name:'', email:'', firstRun:false };
function applyAdminVisibility(){
  var admin = (ME.role === 'Admin') || ME.firstRun;
  document.querySelectorAll('[data-admin]').forEach(function(n){ n.style.display = admin ? '' : 'none'; });
}
// Sembunyikan tombol/admin-action yang dirender dinamis (tabel) untuk Staf
new MutationObserver(function(){ applyAdminVisibility(); }).observe(document.documentElement, { childList:true, subtree:true });
function enterApp(p){
  ME = { authorized:true, role:p.role || 'Admin', name:p.name || '', email:p.email || '', firstRun:!!p.firstRun };
  saveSession(p);
  el('login-overlay').classList.add('hidden');
  el('user-name').textContent = ME.name || ME.email || 'Admin';
  el('user-role').textContent = ME.role || 'Admin';
  applyAdminVisibility();
  if (ME.firstRun) toast('Pertama jalan: Anda sebagai Admin. Daftarkan email Anda di menu Web Access.', 'warn');
  buildNav();
  switchPanel('dashboard');
  renderCOA('');
}
function bootAuth(){
  buildNav(); switchPanel('dashboard');
  var s = loadSession();
  if (!s || !s.email){ el('login-overlay').classList.remove('hidden'); return; }
  el('lg-email').value = s.email;
  call('getUserProfile', [s.email], function(p){
    if (p && p.authorized){ enterApp(p); return; }
    el('login-overlay').classList.remove('hidden');
    if (p && p.pinRequired){ el('login-err').textContent = 'Akun ini memakai PIN — masukkan PIN untuk melanjutkan.'; el('login-err').style.display = 'block'; }
    else if (p && p.message){ el('login-err').textContent = p.message; el('login-err').style.display = 'block'; }
  });
}
el('form-login').addEventListener('submit', function(e){
  e.preventDefault();
  var email = el('lg-email').value.trim();
  var pin = el('lg-pin').value;
  call('verifyLogin', [email, pin], function(p){
    if (p && p.ok){ saveSession(p); enterApp(p); }
    else { el('login-err').textContent = (p && p.error) || 'Gagal login.'; el('login-err').style.display = 'block'; }
  });
});

// ---------------- navigasi sidebar + ribbon ----------------
var NAV = [
  { g:'Dasbor', items:[{id:'dashboard',label:'🏠 Dashboard'}] },
  { g:'Sales (Penjualan)', items:[{id:'faktur',label:'🧾 Invoice / Faktur'},{id:'piutang',label:'👥 Piutang Usaha (AR)'}] },
  { g:'Purchases (Pembelian)', items:[{id:'utang',label:'🛒 Utang Usaha (AP)'}] },
  { g:'Banking', items:[{id:'kasbank',label:'🏦 Kas & Bank'},{id:'rekonsiliasi',label:'🔄 Rekonsiliasi Bank'}] },
  { g:'Transaksi', items:[{id:'jurnal',label:'📒 Jurnal Umum'},{id:'penyesuaian',label:'🧩 Jurnal Penyesuaian'}] },
  { g:'Proses Akuntansi', items:[{id:'bukubesar',label:'📖 Buku Besar'},{id:'neracasaldo',label:'⚖ Neraca Saldo'},{id:'tutupbuku',label:'🔒 Penutupan Buku'}] },
  { g:'Laporan Keuangan', items:[{id:'labarugi',label:'📈 Laba Rugi'},{id:'neraca',label:'📊 Neraca'},{id:'aruskas',label:'💧 Arus Kas'},{id:'ekuitas',label:'👤 Perubahan Ekuitas'},{id:'calk',label:'📝 CaLK'}] },
  { g:'Perpajakan', items:[{id:'pphbadan',label:'🏛 Ekualisasi PPh Badan'},{id:'pph21',label:'👥 Ekualisasi PPh 21'},{id:'ppn',label:'🧮 Ekualisasi PPN'}] },
  { g:'Setup', admin:true, items:[{id:'profil',label:'⚙ Profil & Periode'},{id:'coa',label:'🗂 Chart of Account'},{id:'pajak',label:'🏷 Pajak & Mata Uang'},{id:'users',label:'👥 Akses Pengguna'}] }
];
var LOADERS = {};
function buildNav(){
  var nav = el('mainnav');
  nav.innerHTML = '';
  var admin = (ME.role === 'Admin') || ME.firstRun;
  NAV.forEach(function(grp){
    if (grp.admin && !admin) return;
    var g = document.createElement('div'); g.className = 'side-group';
    var h = document.createElement('div'); h.className = 'side-head'; h.textContent = grp.g; g.appendChild(h);
    grp.items.forEach(function(it){
      var b = document.createElement('button');
      b.className = 'side-item'; b.textContent = it.label; b.setAttribute('data-panel', it.id);
      b.addEventListener('click', function(){ switchPanel(it.id); });
      g.appendChild(b);
    });
    nav.appendChild(g);
  });
}
var TAB_MAP = { home:'dashboard', sales:'faktur', purchases:'utang', banking:'kasbank', reports:'labarugi', setup:'coa' };
document.querySelectorAll('#ribbon-tabs .tab').forEach(function(b){
  b.addEventListener('click', function(){
    document.querySelectorAll('#ribbon-tabs .tab').forEach(function(x){ x.classList.remove('active'); });
    b.classList.add('active');
    switchPanel(TAB_MAP[b.getAttribute('data-tab')]);
  });
});
function switchPanel(id){
  document.querySelectorAll('.side-item').forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-panel') === id); });
  document.querySelectorAll('.panel').forEach(function(p){ p.classList.remove('active'); });
  var target = el('panel-' + id);
  if (target) target.classList.add('active');
  if (LOADERS[id]) LOADERS[id]();
}

// ---------------- state ----------------
var S = { coa:[], users:[], fixNo:'', pg:{ jurnal:{ off:0, lim:10, q:'' }, kas:{ off:0, lim:10, q:'' } } };
var modalState = { no: '' };

// ---------------- dashboard ----------------
LOADERS.dashboard = function(){
  call('getDashboard', [], function(d){
    if (el('badge-periode')) el('badge-periode').textContent = 'Periode ' + d.periode;
    el('sm-kas').textContent = 'Rp ' + fmt(d.kas);
    el('sm-bank').textContent = 'Rp ' + fmt(d.bank);
    el('sm-ar').textContent = 'Rp ' + fmt(d.totalPiutang);
    el('sm-ap').textContent = 'Rp ' + fmt(d.totalUtang);
    el('sm-income').textContent = 'Rp ' + fmt(d.pendapatan);
    el('sm-profit').textContent = 'Rp ' + fmt(d.labaBulanIni);
    el('dash-cards').innerHTML =
      card('Total Piutang Usaha', fmt(d.totalPiutang)) +
      card('Total Utang Usaha', fmt(d.totalUtang), true) +
      card('Kas & Bank', fmt(d.kasBank)) +
      card('Faktur Belum Lunas', d.fakturBelumBayar + ' faktur', true) +
      card('Laba Bulan Ini', fmt(d.labaBulanIni)) +
      card('Periode Berjalan', d.periode, true);
  });
};
function card(label, value, yellow){
  return '<div class="stat' + (yellow ? ' yellow' : '') + '"><div class="label">' + label + '</div><div class="value">' + value + '</div></div>';
}

// ---------------- profil & pajak ----------------
LOADERS.profil = function(){
  call('getProfil', [], function(p){
    document.querySelectorAll('#form-profil [data-field]').forEach(function(inp){
      inp.value = p[inp.getAttribute('data-field')] || '';
    });
  });
};
el('form-profil').addEventListener('submit', function(e){
  e.preventDefault();
  var obj = {};
  document.querySelectorAll('#form-profil [data-field]').forEach(function(inp){ obj[inp.getAttribute('data-field')] = inp.value; });
  call('saveProfil', [obj], function(r){ toast(r.message, 'ok'); LOADERS.profil(); });
});
LOADERS.pajak = function(){
  call('getProfil', [], function(p){
    el('f-ppn').value = p['Tarif PPN (%)'] || '';
    el('f-pph').value = p['Jenis PPh'] || '';
    el('f-matauang2').value = p['Mata Uang Dasar'] || '';
  });
};
el('form-pajak').addEventListener('submit', function(e){
  e.preventDefault();
  call('saveProfil', [{ 'Tarif PPN (%)': el('f-ppn').value, 'Jenis PPh': el('f-pph').value, 'Mata Uang Dasar': el('f-matauang2').value }], function(r){ toast(r.message, 'ok'); });
});

// ---------------- users (akses user) ----------------
LOADERS.users = function(){ loadUsers(); };
function loadUsers(){
  call('getUsers', [], function(rows){
    S.users = rows;
    var tb = el('tbl-users').querySelector('tbody');
    if (!rows.length){ tb.innerHTML = '<tr><td colspan="6" class="empty">Belum ada pengguna. Klik + Tambah Pengguna.</td></tr>'; return; }
    tb.innerHTML = rows.map(function(r){
      var tag = r.Peran === 'Admin' ? 'blue' : 'warn';
      return '<tr><td>' + esc_(r.Email) + '</td><td>' + esc_(r.Nama) + '</td><td><span class="tag ' + tag + '">' + r.Peran + '</span></td><td>' + r.Status +
        '</td><td style="font-size:12px">' + esc_(r.Keterangan) + '</td><td>' +
        '<button class="btn btn-ghost btn-sm" data-act="user-edit" data-k="' + esc_(r.Email) + '">Edit</button> ' +
        '<button class="btn btn-danger btn-sm" data-act="user-del" data-k="' + esc_(r.Email) + '" data-admin="1">Hapus</button></td></tr>';
    }).join('');
  });
}
function userForm(data){
  data = data || {};
  var body =
    '<div class="row"><div><label class="f">Email (Google Account)</label><input id="u-email" value="' + esc_(data.Email) + '" ' + (data.Email ? 'readonly' : '') + '></div>' +
    '<div><label class="f">Nama Lengkap</label><input id="u-nama" value="' + esc_(data.Nama) + '"></div></div>' +
    '<div class="row"><div><label class="f">Peran</label><select id="u-peran"><option>Admin</option><option>Staf</option></select></div>' +
    '<div><label class="f">Status</label><select id="u-status"><option>Aktif</option><option>Nonaktif</option></select></div></div>' +
    '<div class="row"><div><label class="f">PIN (opsional, kosongkan jika tidak ada)</label><input id="u-pin" type="password" placeholder="••••"></div>' +
    '<div><label class="f">Keterangan</label><input id="u-ket" value="' + esc_(data.Keterangan) + '"></div></div>';
  openModal(data.Email ? 'Edit Pengguna ' + data.Email : 'Tambah Pengguna Baru', body,
    '<button class="btn btn-ghost" data-act="modal-close">Batal</button><button class="btn btn-primary" data-act="user-save">Simpan</button>');
  if (data.Peran) el('u-peran').value = data.Peran;
  if (data.Status) el('u-status').value = data.Status;
}

// ---------------- COA ----------------
LOADERS.coa = function(){ renderCOA(''); loadOpeningTrial(); };
function renderCOA(q){
  call('getCOA', [q], function(rows){
    S.coa = rows;
    var opts = '<option value=""></option>' + rows.map(function(r){ return '<option value="' + r['Kode'] + '">' + r['Kode'] + ' - ' + esc_(r['Nama Akun']) + '</option>'; }).join('');
    el('dl-coa').innerHTML = opts;
    el('gb-kode').innerHTML = opts;
    var tb = el('tbl-coa').querySelector('tbody');
    if (!rows.length){ tb.innerHTML = '<tr><td colspan="7" class="empty">Belum ada akun. Klik + Tambah Akun.</td></tr>'; return; }
    tb.innerHTML = rows.map(function(r){
      return '<tr><td>' + r['Kode'] + '</td><td>' + esc_(r['Nama Akun']) + '</td><td><span class="tag blue">' + r['Kategori'] + '</span></td><td>' + r['Tipe Normal'] +
      '</td><td class="num">' + fmt(r['Saldo Awal']) + '</td><td>' + esc_(r['Keterangan']) + '</td><td>' +
      '<button class="btn btn-ghost btn-sm" data-act="coa-edit" data-k="' + r['Kode'] + '" data-admin="1">Edit</button> ' +
      '<button class="btn btn-danger btn-sm" data-act="coa-del" data-k="' + r['Kode'] + '" data-admin="1">Hapus</button></td></tr>';
    }).join('');
  });
}
function loadOpeningTrial(){ call('getOpeningTrial', [], renderOpeningTrial); }
function renderOpeningTrial(op){
  var elb = el('coa-open-badge'); if (!elb) return;
  if (!op){ elb.innerHTML = ''; return; }
  // Saldo pembukaan dihitung untuk akun riil saja; akun Laba Rugi (4xxx/5xxx) = 0.
  var cek = openingCheck_(op);
  var items = op.items || [];
  var realItems = items.filter(function(i){ return !isNominalAkun_(i) && (Number(i.saldo) || 0) !== 0; });
  var nominalNonzero = items.filter(function(i){ return isNominalAkun_(i) && (Number(i.saldo) || 0) !== 0; });
  var rows = realItems.map(function(i){
    return '<tr><td>' + i.kode + '</td><td>' + esc_(i.nama) + '</td><td>' + i.kategori + '</td><td>' + i.normal + '</td><td class="num">' + fmt(i.saldo) + '</td></tr>';
  }).join('');
  var note = '';
  if (nominalNonzero.length){
    note = '<div class="tag warn" style="display:inline-block;margin:0 0 6px 0;">Catatan: akun Laba Rugi berikut terisi Saldo Awal di COA namun diabaikan (saldo awal akun nominal harus 0) — kosongkan nilainya: ' +
      nominalNonzero.map(function(i){ return esc_(i.kode + ' ' + i.nama); }).join(', ') + '</div>';
  }
  if (cek.balanced && !nominalNonzero.length){
    elb.innerHTML = '<span class="tag ok">✔ Saldo awal seimbang — Debet ' + fmt(cek.totalDebet) + ' = Kredit ' + fmt(cek.totalKredit) + '</span>';
    return;
  }
  elb.innerHTML = note +
    (cek.balanced
      ? '<span class="tag ok" style="display:inline-block;margin-bottom:6px;">✔ Saldo awal akun riil seimbang — Debet ' + fmt(cek.totalDebet) + ' = Kredit ' + fmt(cek.totalKredit) + '</span>'
      : '<div class="tag err" style="display:inline-block;margin-bottom:6px;">✘ Saldo awal akun riil BELUM seimbang — Debet ' + fmt(cek.totalDebet) +
        ' vs Kredit ' + fmt(cek.totalKredit) + ' (selisih ' + fmt(cek.selisih) + '). Tambahkan saldo awal di sisi yang kurang.</div>') +
    '<div class="tablewrap" style="max-height:180px;"><table><thead><tr><th>Kode</th><th>Nama Akun</th><th>Kategori</th><th>Normal</th><th class="num">Saldo Awal</th></tr></thead><tbody>' +
    (rows || '<tr><td colspan="5" class="empty">Tidak ada akun riil bersaldo.</td></tr>') + '</tbody></table></div>';
}
var kodeTouched = false;
var NORMAL_KATEGORI = { 'Aset': 'Debet', 'Kewajiban': 'Kredit', 'Modal': 'Kredit', 'Pendapatan': 'Kredit', 'Beban': 'Debet' };
function suggestKode(){
  if (kodeTouched) return;
  var cat = el('m-kategori').value;
  call('nextKodeCOA', [cat], function(r){ if (!kodeTouched && el('m-kode')) el('m-kode').value = r.kode; });
}
function coaForm(data){
  data = data || {};
  var body =
    '<div class="row"><div><label class="f">Kode Akun</label><input id="m-kode" value="' + esc_(data['Kode']) + '" placeholder="Otomatis berurutan jika dikosongkan"></div>' +
    '<div><label class="f">Nama Akun</label><input id="m-nama" value="' + esc_(data['Nama Akun']) + '"></div></div>' +
    '<div class="row"><div><label class="f">Kategori</label><select id="m-kategori"><option>Aset</option><option>Kewajiban</option><option>Modal</option><option>Pendapatan</option><option>Beban</option></select></div>' +
    '<div><label class="f">Tipe Normal</label><select id="m-normal"><option>Debet</option><option>Kredit</option></select></div></div>' +
    '<div class="row"><div><label class="f">Saldo Awal</label><input id="m-saldo" value="' + esc_(data['Saldo Awal'] || 0) + '"></div>' +
    '<div><label class="f">Keterangan</label><input id="m-ket" value="' + esc_(data['Keterangan']) + '"></div></div>';
  openModal(data['Kode'] ? 'Edit Akun ' + data['Kode'] : 'Tambah Akun Baru', body,
    '<button class="btn btn-ghost" data-act="modal-close">Batal</button><button class="btn btn-primary" data-act="coa-save" data-k="' + esc_(data['Kode']) + '">Simpan</button>');
  if (data['Kategori']){ el('m-kategori').value = data['Kategori']; }
  if (data['Tipe Normal']){ el('m-normal').value = data['Tipe Normal']; }
  kodeTouched = !!data['Kode'];
  el('m-kode').addEventListener('input', function(){ kodeTouched = true; });
  el('m-kategori').addEventListener('change', function(){
    var g = NORMAL_KATEGORI[el('m-kategori').value];
    if (g) el('m-normal').value = g;
    suggestKode();
  });
  if (!data['Kode']){ suggestKode(); }
}

// ---------------- jurnal umum ----------------
function jline(containerId, prefix){
  var div = document.createElement('div');
  div.className = 'jline';
  div.innerHTML = '<input class="j-kode" list="dl-coa" placeholder="Kode akun (mis. 1110)">' +
    '<input class="j-debet" inputmode="numeric" placeholder="Debet">' +
    '<input class="j-kredit" inputmode="numeric" placeholder="Kredit">' +
    '<button type="button" class="btn btn-danger btn-sm" data-act="' + prefix + '-rm">✕</button>';
  el(containerId).appendChild(div);
}
jline('jurnal-lines', 'jln');
jline('adj-lines', 'adj');
function jTotals(containerId, tdId, tkId, infoId){
  var d = 0, k = 0;
  el(containerId).querySelectorAll('.jline').forEach(function(row){
    d += numOnly(row.querySelector('.j-debet').value);
    k += numOnly(row.querySelector('.j-kredit').value);
  });
  el(tdId).textContent = fmt(d);
  el(tkId).textContent = fmt(k);
  var info = el(infoId);
  info.textContent = (Math.abs(d - k) < 1) ? '✔ Seimbang' : '✘ Belum seimbang (selisih ' + fmt(Math.abs(d - k)) + ')';
  info.className = Math.abs(d - k) < 1 ? 'tag ok' : 'tag err';
}
el('jurnal-lines').addEventListener('input', function(){ jTotals('jurnal-lines','j-totd','j-totk','j-balance-info'); });
el('adj-lines').addEventListener('input', function(){ jTotals('adj-lines','a-totd','a-totk','a-info'); });

function collectLines(containerId){
  var lines = [];
  el(containerId).querySelectorAll('.jline').forEach(function(row){
    var kode = row.querySelector('.j-kode').value.trim();
    var d = numOnly(row.querySelector('.j-debet').value);
    var k = numOnly(row.querySelector('.j-kredit').value);
    if (kode || d || k) lines.push({ kode: kode, debet: d, kredit: k });
  });
  return lines;
}
function resetJurnalForm(){
  el('form-jurnal').reset();
  el('jurnal-lines').innerHTML = '';
  jline('jurnal-lines','jln');
  jTotals('jurnal-lines','j-totd','j-totk','j-balance-info');
  S.fixNo = '';
  el('j-fixinfo').style.display = 'none';
  el('j-cancelfix').style.display = 'none';
  el('j-submit').textContent = '📝 Posting Jurnal';
}
// Mode koreksi: muat ulang satu NoJurnal ke form agar disejajarkan Dr = Cr lalu disimpan ulang
function openJurnalFix(no){
  call('getJurnalDetail', [no], function(d){
    if (!d){ toast('Jurnal ' + no + ' tidak ditemukan.','err'); return; }
    S.fixNo = no;
    el('j-tanggal').value = toISO(d.tanggal);
    el('f-jenisjurnal').value = d.jenis || 'Umum';
    el('j-ref').value = d.ref || '';
    el('j-deskripsi').value = d.deskripsi || '';
    el('jurnal-lines').innerHTML = '';
    (d.lines.length ? d.lines : [{ kode:'', debet:0, kredit:0 }]).forEach(function(l){
      jline('jurnal-lines','jln');
      var row = el('jurnal-lines').lastElementChild;
      row.querySelector('.j-kode').value = l.kode || '';
      row.querySelector('.j-debet').value = l.debet ? l.debet : '';
      row.querySelector('.j-kredit').value = l.kredit ? l.kredit : '';
    });
    jTotals('jurnal-lines','j-totd','j-totk','j-balance-info');
    el('j-fixinfo').style.display = 'inline-block';
    el('j-fixinfo').textContent = 'Mengoreksi ' + no + ' — Dr ' + fmt(d.debet) + ' vs Cr ' + fmt(d.kredit) + '. Lengkapi pasangan akun sampai Total Debet = Total Kredit, lalu Simpan Koreksi.';
    el('j-cancelfix').style.display = 'inline-block';
    el('j-submit').textContent = '💾 Simpan Koreksi (Dr = Cr)';
    switchPanel('jurnal');
  });
}
function cancelJurnalFix(){ resetJurnalForm(); toast('Mode koreksi dibatalkan.','warn'); }

el('form-jurnal').addEventListener('submit', function(e){
  e.preventDefault();
  var lines = collectLines('jurnal-lines');
  if (!lines.length){ toast('Isi minimal satu baris akun sebelum menyimpan.','err'); return; }
  var sd = 0, sk = 0;
  lines.forEach(function(l){ sd += l.debet; sk += l.kredit; });
  if (Math.abs(sd - sk) > 1){
    toast('Jurnal belum balance: Debet ' + fmt(sd) + ' vs Kredit ' + fmt(sk) + ' (selisih ' + fmt(Math.abs(sd - sk)) + '). Lengkapi pasangan akun sebelum simpan.', 'err');
    return;
  }
  var payload = {
    header: { tanggal: toID(el('j-tanggal').value), jenis: el('f-jenisjurnal').value, ref: el('j-ref').value, deskripsi: el('j-deskripsi').value },
    lines: lines
  };
  if (S.fixNo){
    call('updateJurnal', [S.fixNo, payload], function(r){
      toast(r.message, r.ok ? 'ok' : 'err');
      if (r.ok){ resetJurnalForm(); loadJurnal(); }
    });
    return;
  }
  call('saveJurnal', [payload], function(r){
    toast(r.message, r.ok ? 'ok' : 'err');
    if (r.ok){ resetJurnalForm(); loadJurnal(); }
  });
});
function loadJrBad(){ call('getJurnalTidakBalance', [], renderJrBad); }
function renderJrBad(d){
  var elb = el('jr-bad'); if (!elb) return;
  if (!d || !d.rows.length){
    elb.innerHTML = '<span class="tag ok">✔ Semua jurnal terposting berpasangan (Total Debet = Total Kredit).</span>';
    return;
  }
  var rows = d.rows.map(function(b){
    return '<tr><td>' + b.nojurnal + '</td><td>' + b.tanggal + '</td><td>' + esc_(b.deskripsi) +
      '</td><td class="num">' + fmt(b.debet) + '</td><td class="num">' + fmt(b.kredit) + '</td><td class="num">' + fmt(b.selisih) +
      '</td><td><button class="btn btn-primary btn-sm" data-act="jr-fix" data-k="' + b.nojurnal + '" data-admin="1">✎ Perbaiki</button></td></tr>';
  }).join('');
  elb.innerHTML =
    '<div class="tag err" style="display:inline-block;margin-bottom:6px;">✘ ' + d.jumlah + ' jurnal TIDAK seimbang — klik tombol <b>✎ Perbaiki</b>, lengkapi pasangan akun sampai Total Debet = Total Kredit, lalu Simpan Koreksi:</div>' +
    '<div class="tablewrap"><table><thead><tr><th>NoJurnal</th><th>Tanggal</th><th>Deskripsi</th><th class="num">Debet</th><th class="num">Kredit</th><th class="num">Selisih</th><th>Aksi</th></tr></thead><tbody>' +
    rows + '</tbody></table></div>';
}
LOADERS.jurnal = function(){ loadJurnal(); };
function loadJurnal(){
  var p = S.pg.jurnal;
  call('getJurnal', [p.lim, p.off, p.q], function(d){
    var totD = d.totalDebet || 0, totK = d.totalKredit || 0;
    el('jurnal-info').textContent = 'Total ' + d.total + ' baris | hal ' + (Math.floor(d.off / d.lim) + 1) +
      ' | Total Debet ' + fmt(totD) + ' vs Kredit ' + fmt(totK) + (Math.abs(totD - totK) < 1 ? ' ✔' : ' ✘');
    var tb = el('tbl-jurnal').querySelector('tbody');
    var rowsHtml = d.rows.length ? d.rows.map(function(r){
      return '<tr><td>' + r['NoJurnal'] + '</td><td>' + r['Tanggal'] + '</td><td>' + r['Jenis'] + '</td><td>' + esc_(r['Ref']) +
        '</td><td>' + esc_(r['Deskripsi']) + '</td><td>' + r['Kode Akun'] + ' ' + esc_(r['Nama Akun']) + '</td><td class="num">' + fmt(r['Debet']) +
        '</td><td class="num">' + fmt(r['Kredit']) + '</td><td><span class="tag ok">' + r['Status'] + '</span></td><td>' +
        '<button class="btn btn-ghost btn-sm" data-act="jr-fix" data-k="' + r['NoJurnal'] + '" data-admin="1" title="Koreksi jurnal">✎ Koreksi</button> ' +
        '<button class="btn btn-danger btn-sm" data-act="jurnal-del" data-k="' + r['NoJurnal'] + '" data-admin="1">Hapus</button></td></tr>';
    }).join('') : '<tr><td colspan="10" class="empty">Belum ada jurnal.</td></tr>';
    var totalRow = '<tr style="font-weight:800;background:var(--blue-50)"><td colspan="6">TOTAL nilai Jurnal Umum (seluruh ' + d.total + ' baris' + (p.q ? ', sesuai carian' : '') + ')</td>' +
      '<td class="num">' + fmt(totD) + '</td><td class="num">' + fmt(totK) + '</td><td colspan="2"></td></tr>';
    tb.innerHTML = rowsHtml + totalRow;
    loadJrBad();
  });
}

// ---------------- kas bank ----------------
LOADERS.kasbank = function(){ loadKas(); };
function loadKas(){
  var p = S.pg.kas;
  call('getKasBank', [p.lim, p.off, p.q], function(d){
    el('kas-info').textContent = 'Total ' + d.total + ' baris';
    var tb = el('tbl-kas').querySelector('tbody');
    if (!d.rows.length){ tb.innerHTML = '<tr><td colspan="9" class="empty">Belum ada transaksi kas/bank.</td></tr>'; return; }
    tb.innerHTML = d.rows.map(function(r){
      return '<tr><td>' + r['NoTrans'] + '</td><td>' + r['Tanggal'] + '</td><td><span class="tag blue">' + r['Jenis'] + '</span></td><td>' + esc_(r['Rekening']) +
      '</td><td>' + r['Akun Lawan'] + '</td><td>' + esc_(r['Deskripsi']) + '</td><td class="num">' + fmt(r['Debet']) + '</td><td class="num">' + fmt(r['Kredit']) +
      '</td><td><button class="btn btn-danger btn-sm" data-act="kas-del" data-k="' + r['NoTrans'] + '" data-admin="1">Hapus</button></td></tr>';
    }).join('');
  });
}
el('form-kas').addEventListener('submit', function(e){
  e.preventDefault();
  call('saveKasBank', [{ tanggal: toID(el('k-tanggal').value), jenis: el('k-jenis').value, rekening: el('k-rekening').value,
    akunLawan: el('k-akun').value, deskripsi: el('k-deskripsi').value, debet: numOnly(el('k-debet').value),
    kredit: numOnly(el('k-kredit').value), ref: el('k-ref').value }], function(r){ toast(r.message, 'ok'); el('form-kas').reset(); loadKas(); });
});

// ---------------- rekonsiliasi ----------------
LOADERS.rekonsiliasi = function(){ loadRek(); };
function loadRek(){
  call('getRekonsiliasi', [], function(rows){
    var tb = el('tbl-rek').querySelector('tbody');
    if (!rows.length){ tb.innerHTML = '<tr><td colspan="9" class="empty">Belum ada data rekonsiliasi.</td></tr>'; return; }
    tb.innerHTML = rows.map(function(r){
      var tag = r['Status'] === 'Selaras' ? 'ok' : 'err';
      return '<tr><td>' + r['NoRek'] + '</td><td>' + r['Tanggal'] + '</td><td>' + esc_(r['Rekening']) + '</td><td class="num">' + fmt(r['Saldo Buku']) +
      '</td><td class="num">' + fmt(r['Saldo Bank']) + '</td><td class="num">' + fmt(r['Selisih']) + '</td><td>' + esc_(r['Keterangan']) +
      '</td><td><span class="tag ' + tag + '">' + r['Status'] + '</span></td><td><button class="btn btn-danger btn-sm" data-act="rek-del" data-k="' + r['NoRek'] + '" data-admin="1">Hapus</button></td></tr>';
    }).join('');
  });
}
el('form-rek').addEventListener('submit', function(e){
  e.preventDefault();
  call('saveRekonsiliasi', [{ tanggal: toID(el('r-tanggal').value), rekening: el('r-rekening').value, saldoBuku: numOnly(el('r-buku').value),
    saldoBank: numOnly(el('r-bank').value), keterangan: el('r-ket').value }], function(r){ toast(r.message, 'ok'); el('form-rek').reset(); loadRek(); });
});

// ---------------- piutang (Sales -> AR -> GL) ----------------
LOADERS.piutang = function(){ loadAR(); };
function loadAR(){
  call('getPiutang', [], function(rows){
    var tb = el('tbl-ar').querySelector('tbody');
    if (!rows.length){ tb.innerHTML = '<tr><td colspan="10" class="empty">Belum ada piutang.</td></tr>'; return; }
    tb.innerHTML = rows.map(function(r){
      var cls = r['Status'] === 'Lunas' ? 'ok' : (r['Status'] === 'Jatuh Tempo' ? 'err' : 'warn');
      return '<tr><td>' + r['NoInvoice'] + '</td><td>' + esc_(r['Pelanggan']) + '</td><td>' + r['Tanggal Faktur'] + '</td><td>' + r['Jatuh Tempo'] +
      '</td><td class="num">' + fmt(r['Total']) + '</td><td class="num">' + fmt(r['Terbayar']) + '</td><td class="num">' + fmt(r['Sisa']) +
      '</td><td>' + (r['Umur Hari'] || 0) + ' hr</td><td><span class="tag ' + cls + '">' + r['Status'] + '</span></td><td>' +
      (r['Sisa'] > 0 ? '<button class="btn btn-primary btn-sm" data-act="ar-pay" data-k="' + r['NoInvoice'] + '">Bayar</button> ' : '') +
      '<button class="btn btn-danger btn-sm" data-act="ar-del" data-k="' + r['NoInvoice'] + '" data-admin="1">Hapus</button></td></tr>';
    }).join('');
  });
}
el('form-ar').addEventListener('submit', function(e){
  e.preventDefault();
  call('savePiutang', [{ pelanggan: el('ar-pelanggan').value, tanggal: toID(el('ar-tanggal').value), jatuhTempo: toID(el('ar-jatuh').value),
    total: numOnly(el('ar-total').value), terbayar: numOnly(el('ar-bayar').value), deskripsi: el('ar-deskripsi').value }],
    function(r){ toast(r.message, 'ok'); el('form-ar').reset(); el('ar-bayar').value = 0; loadAR(); });
});
function payModal(title, no, backend){
  modalState.no = no;
  openModal(title + ' - ' + no,
    '<label class="f">Jumlah Pembayaran</label><input id="pay-amount" inputmode="numeric" placeholder="0">',
    '<button class="btn btn-ghost" data-act="modal-close">Batal</button><button class="btn btn-primary" data-act="pay-confirm" data-bk="' + backend + '">Proses Pembayaran</button>');
}

// ---------------- utang (Purchases -> AP -> GL) ----------------
LOADERS.utang = function(){ loadAP(); };
function loadAP(){
  call('getUtang', [], function(rows){
    var tb = el('tbl-ap').querySelector('tbody');
    if (!rows.length){ tb.innerHTML = '<tr><td colspan="9" class="empty">Belum ada utang.</td></tr>'; return; }
    tb.innerHTML = rows.map(function(r){
      var cls = r['Status'] === 'Lunas' ? 'ok' : (r['Status'] === 'Jatuh Tempo' ? 'err' : 'warn');
      return '<tr><td>' + r['NoTagihan'] + '</td><td>' + esc_(r['Supplier']) + '</td><td>' + r['Tanggal'] + '</td><td>' + r['Jatuh Tempo'] +
      '</td><td class="num">' + fmt(r['Total']) + '</td><td class="num">' + fmt(r['Dibayar']) + '</td><td class="num">' + fmt(r['Sisa']) +
      '</td><td><span class="tag ' + cls + '">' + r['Status'] + '</span></td><td>' +
      (r['Sisa'] > 0 ? '<button class="btn btn-primary btn-sm" data-act="ap-pay" data-k="' + r['NoTagihan'] + '">Bayar</button> ' : '') +
      '<button class="btn btn-danger btn-sm" data-act="ap-del" data-k="' + r['NoTagihan'] + '" data-admin="1">Hapus</button></td></tr>';
    }).join('');
  });
}
el('form-ap').addEventListener('submit', function(e){
  e.preventDefault();
  call('saveUtang', [{ supplier: el('ap-supplier').value, tanggal: toID(el('ap-tanggal').value), jatuhTempo: toID(el('ap-jatuh').value),
    total: numOnly(el('ap-total').value), dibayar: numOnly(el('ap-bayar').value), akunLawan: el('ap-lawan').value || '5200', deskripsi: el('ap-deskripsi').value }],
    function(r){ toast(r.message, 'ok'); el('form-ap').reset(); el('ap-bayar').value = 0; loadAP(); });
});

// ---------------- faktur ----------------
LOADERS.faktur = function(){ loadFak(); };
el('fak-sub').addEventListener('input', function(){
  var sub = numOnly(el('fak-sub').value);
  el('fak-ppn').value = fmt(Math.round(sub * 11 / 100));
  el('fak-total').value = fmt(sub + Math.round(sub * 11 / 100));
});
function loadFak(){
  call('getFaktur', [], function(rows){
    var tb = el('tbl-fak').querySelector('tbody');
    if (!rows.length){ tb.innerHTML = '<tr><td colspan="10" class="empty">Belum ada faktur.</td></tr>'; return; }
    tb.innerHTML = rows.map(function(r){
      var cls = r['Status Bayar'] === 'Lunas' ? 'ok' : (r['Status Bayar'] === 'Proforma' ? 'blue' : 'warn');
      return '<tr><td>' + r['NoFaktur'] + '</td><td>' + r['Tipe'] + '</td><td>' + esc_(r['Pelanggan']) + '</td><td>' + r['Tanggal'] + '</td><td>' + r['Jatuh Tempo'] +
      '</td><td class="num">' + fmt(r['Subtotal']) + '</td><td class="num">' + fmt(r['PPN']) + '</td><td class="num">' + fmt(r['Total']) +
      '</td><td><span class="tag ' + cls + '">' + r['Status Bayar'] + '</span></td><td>' +
      (r['Status Bayar'] !== 'Lunas' && r['Tipe'] !== 'Proforma' ? '<button class="btn btn-yellow btn-sm" data-act="fak-lunas" data-k="' + r['NoFaktur'] + '">Tandai Lunas</button> ' : '') +
      '<button class="btn btn-danger btn-sm" data-act="fak-del" data-k="' + r['NoFaktur'] + '" data-admin="1">Hapus</button></td></tr>';
    }).join('');
  });
}
el('form-fak').addEventListener('submit', function(e){
  e.preventDefault();
  call('saveFaktur', [{ tipe: el('fak-tipe').value, pelanggan: el('fak-pelanggan').value, tanggal: toID(el('fak-tanggal').value),
    jatuhTempo: toID(el('fak-jatuh').value), subtotal: numOnly(el('fak-sub').value), deskripsi: el('fak-deskripsi').value }],
    function(r){ toast(r.message, 'ok'); el('form-fak').reset(); el('fak-ppn').value=''; el('fak-total').value=''; loadFak(); });
});

// ---------------- buku besar ----------------
LOADERS.bukubesar = function(){ renderCOA(''); };
function loadGB(){
  if (!el('gb-kode').value.trim()){ toast('Isi / pilih kode akun dulu (mis. 1110, 1200, 4100).', 'warn'); return; }
  call('getBukuBesar', [el('gb-kode').value.trim(), el('gb-periode').value], function(d){
    // Akun Laba Rugi (4xxx/5xxx) tidak punya saldo awal: saldo akhir = mutasi netto.
    var nominalGb = isNominalAkun_(d);
    var normalGb = normalAkun_(d);
    var awalGb = nominalGb ? 0 : (Number(d.saldoAwal) || 0);
    var tdGb = Number(d.totalDebet) || 0, tkGb = Number(d.totalKredit) || 0;
    var akhirGb = nominalGb
      ? (normalGb === 'Debet' ? tdGb - tkGb : tkGb - tdGb)
      : (Number(d.saldoAkhir) || 0);
    el('gb-summary').innerHTML = '<div class="report-summary">' +
      kv('Akun', d.kode + ' - ' + esc_(d.nama)) + kv('Kategori / Normal', d.kategori + ' / ' + d.normal) +
      kv('Saldo Awal', fmt(awalGb) + (nominalGb ? ' (nominal: 0)' : '')) + kv('Total Debet Mutasi', fmt(tdGb)) +
      kv('Total Kredit Mutasi', fmt(tkGb)) + kv('Saldo Akhir', fmt(akhirGb), true) + '</div>';
    var tb = el('tbl-gb').querySelector('tbody');
    if (!d.lines.length){ tb.innerHTML = '<tr><td colspan="6" class="empty">Tidak ada mutasi pada akun/periode ini.</td></tr>'; return; }
    tb.innerHTML = d.lines.map(function(r){
      return '<tr><td>' + r.no + '</td><td>' + r.tanggal + '</td><td>' + esc_(r.ref) + '</td><td>' + esc_(r.deskripsi) +
      '</td><td class="num">' + fmt(r.debet) + '</td><td class="num">' + fmt(r.kredit) + '</td></tr>';
    }).join('');
  });
}
function kv(k, v, yellow){ return '<div class="kv' + (yellow ? ' stat yellow' : '') + '"><div class="k">' + k + '</div><div class="v">' + v + '</div></div>'; }

// ---------------- Aturan saldo akun Laba Rugi (akun nominal) ----------------
// Kepala akun 4 = Pendapatan, 5 = Beban: Saldo Awal SELALU 0 setiap periode
// (akun nominal ditutup setiap akhir periode). Saldo akhir = mutasi netto periode
// berjalan saja, TIDAK menambah saldo awal. Akun riil 1 Aset / 2 Kewajiban /
// 3 Modal tetap memakai saldo awal dari COA / saldo akhir periode lalu.
function isNominalAkun_(r){
  var h = String((r && r.kode) || '').charAt(0);
  return h === '4' || h === '5' ||
    (!!r && (r.kategori === 'Pendapatan' || r.kategori === 'Beban'));
}
function normalAkun_(r){
  if (r && r.normal) return r.normal;
  if (r && r.kategori === 'Pendapatan') return 'Kredit';
  if (r && r.kategori === 'Beban') return 'Debet';
  var h = String((r && r.kode) || '').charAt(0);
  return (h === '2' || h === '3' || h === '4') ? 'Kredit' : 'Debet';
}
// Cek keseimbangan saldo awal hanya untuk akun riil; akun Laba Rugi diabaikan.
function openingCheck_(op){
  var items = (op && op.items) || [];
  var td = 0, tk = 0;
  items.forEach(function(i){
    if (isNominalAkun_(i)) return;
    var s = Number(i.saldo) || 0;
    if (i.normal === 'Kredit') tk += s; else td += s;
  });
  return { balanced: Math.abs(td - tk) < 1, totalDebet: td, totalKredit: tk, selisih: Math.abs(td - tk) };
}

// ---------------- neraca saldo ----------------
LOADERS.neracasaldo = function(){ loadTB(); loadAnalisis(); };
function loadTB(){
  call('getNeracaSaldo', [el('tb-periode').value], function(d){
    // Saldo awal hanya untuk akun riil; akun Laba Rugi (4xxx/5xxx) dipaksa 0.
    var op = openingCheck_(d.opening || { items: [] });
    var badJ = d.badJournals || [];
    var parts = [];
    parts.push(d.totalsBalanced ? 'postingan D=' + fmt(d.totalDebet) + ' = K=' + fmt(d.totalKredit)
      : 'postingan D=' + fmt(d.totalDebet) + ' != K=' + fmt(d.totalKredit));
    parts.push(op.balanced ? 'saldo awal OK' : 'saldo awal belum seimbang (selisih ' + fmt(op.selisih) + ')');
    parts.push(badJ.length ? badJ.length + ' jurnal belum balance' : 'semua jurnal balance');
    el('tb-badge').innerHTML = d.balanced
      ? '<span class="tag ok">✔ SEIMBANG — ' + parts.join(' · ') + '</span>'
      : '<span class="tag err">✘ BELUM SEIMBANG — ' + parts.join(' · ') + '</span>';

    var badHtml = '';
    if (badJ.length){
      var rows = badJ.map(function(b){
        return '<tr><td>' + b.nojurnal + '</td><td>' + b.tanggal + '</td><td>' + esc_(b.deskripsi) +
          '</td><td class="num">' + fmt(b.debet) + '</td><td class="num">' + fmt(b.kredit) + '</td><td class="num">' + fmt(b.selisih) + '</td></tr>';
      }).join('');
      badHtml += '<div class="tag err" style="display:inline-block;margin-bottom:6px;">NoJurnal yang belum balance (menu Jurnal Umum):</div>' +
        '<div class="tablewrap" style="margin-bottom:8px;"><table><thead><tr><th>NoJurnal</th><th>Tanggal</th><th>Deskripsi</th><th class="num">Debet</th><th class="num">Kredit</th><th class="num">Selisih</th></tr></thead><tbody>' +
        rows + '</tbody></table></div>';
    }
    if (!op.balanced){
      badHtml += '<div class="tag err" style="display:inline-block;">Saldo awal COA belum seimbang: Debet ' + fmt(op.totalDebet) +
        ' vs Kredit ' + fmt(op.totalKredit) + ' (selisih ' + fmt(op.selisih) + ') — lengkapi di menu Setup > Chart of Account.</div>';
    }
    el('tb-bad').innerHTML = badHtml;

    var tb = el('tbl-tb').querySelector('tbody');
    // Normalisasi aturan akuntansi: akun Laba Rugi (4xxx Pendapatan, 5xxx Beban)
    // Saldo Awal = 0; Saldo Akhir = mutasi netto periode berjalan saja.
    var awalNet = 0, mutDr = 0, mutCr = 0, akhirNet = 0;
    var rowsHtml = (d.rows || []).map(function(r){
      var nominal = isNominalAkun_(r);
      var normal = normalAkun_(r);
      var awal = nominal ? 0 : (Number(r.saldoAwal) || 0);
      var dr = Number(r.debet) || 0;
      var cr = Number(r.kredit) || 0;
      var akhir = nominal
        ? (normal === 'Debet' ? dr - cr : cr - dr)
        : (normal === 'Debet' ? awal + dr - cr : awal + cr - dr);
      awalNet += (normal === 'Debet' ? awal : -awal);
      mutDr += dr; mutCr += cr;
      akhirNet += (normal === 'Debet' ? akhir : -akhir);
      var tagBaru = r.baru ? ' <span class="tag warn" title="Akun dipakai jurnal tapi belum ada di Chart of Account">belum di COA</span>' : '';
      var tagNom = nominal ? ' <span class="tag blue" title="Akun Laba Rugi (nominal): saldo awal selalu 0, saldo akhir = mutasi periode ini">Laba Rugi</span>' : '';
      return '<tr><td>' + r.kode + '</td><td>' + esc_(r.nama) + tagBaru + tagNom + '</td>' +
      '<td class="num">' + fmt(awal) + '</td>' +
      '<td class="num">' + fmt(dr) + '</td><td class="num">' + fmt(cr) + '</td>' +
      '<td class="num">' + fmt(akhir) + '</td></tr>';
    }).join('');
    tb.innerHTML = rowsHtml +
    '<tr style="font-weight:800;background:var(--blue-50)"><td colspan="2">TOTAL</td>' +
    '<td class="num">' + fmt(awalNet) + '</td>' +
    '<td class="num">' + fmt(mutDr) + '</td><td class="num">' + fmt(mutCr) + '</td>' +
    '<td class="num">' + fmt(akhirNet) + '</td></tr>';
  });
}
// 🧭 Analisa otomatis penyebab Neraca Saldo tidak balance
function loadAnalisis(){
  call('getAnalisisSelisih', [el('tb-periode').value], function(d){
    var box = el('tb-analysis');
    if (!box) return;
    if (d.balanced){ box.innerHTML = '<span class="tag ok">✔ Total Debet = Kredit pada periode ini — tidak ada selisih.</span>'; return; }
    var html = '<div class="tag err" style="display:inline-block;margin-bottom:8px;">✘ SELISIH ' + fmt(d.selisih) + ' — Debet ' + fmt(d.totalDebet) + ' / Kredit ' + fmt(d.totalKredit) + ' (periode ' + d.periode + ')</div>';
    html += '<div class="report-summary">' + d.saran.map(function(s){
      return '<div class="kv"><div class="k">Petunjuk</div><div class="v" style="font-size:13px;line-height:1.5">' + esc_(s) + '</div></div>';
    }).join('') + '</div>';
    if (d.jurnalBad.length){
      html += '<div class="tablewrap" style="margin-bottom:10px;"><table><thead><tr><th>NoJurnal</th><th>Tanggal</th><th>Ref</th><th>Deskripsi</th><th class="num">Debet</th><th class="num">Kredit</th><th class="num">Selisih</th><th>Kaki Akun (D/K)</th><th>Aksi</th></tr></thead><tbody>';
      d.jurnalBad.forEach(function(g){
        var kaki = g.lines.map(function(l){
          var side = l.debet ? 'D ' + fmt(l.debet) : 'K ' + fmt(l.kredit);
          return esc_(l.kode) + ' ' + esc_(l.nama) + ' — ' + side;
        }).join('<br>');
        html += '<tr><td>' + esc_(g.nojurnal) + '</td><td>' + g.tanggal + '</td><td>' + esc_(g.ref) + '</td><td>' + esc_(g.deskripsi) +
          '</td><td class="num">' + fmt(g.debet) + '</td><td class="num">' + fmt(g.kredit) + '</td><td class="num">' + fmt(g.selisih) +
          '</td><td style="font-size:12px;white-space:normal;min-width:220px">' + kaki +
          '</td><td><button class="btn btn-ghost btn-sm" data-act="analytic-open" data-k="' + esc_(g.nojurnal) + '">Buka di Jurnal</button></td></tr>';
      });
      html += '</tbody></table></div>';
    } else {
      html += '<div class="tag warn" style="display:inline-block;margin-bottom:8px;">Tidak ada NoJurnal yang berdiri sendiri tidak balance. Cek baris tanpa nomor jurnal, kaki yang hilang, dan tabel akun sisi berlawanan di bawah.</div>';
    }
    if (d.akunWarn.length){
      html += '<div class="tablewrap"><table><thead><tr><th>Kode</th><th>Nama Akun</th><th>Normal</th><th class="num">Debet</th><th class="num">Kredit</th><th>Aksi</th></tr></thead><tbody>';
      d.akunWarn.forEach(function(a){
        html += '<tr><td>' + a.kode + '</td><td>' + esc_(a.nama) + '</td><td>' + a.normal +
          '</td><td class="num">' + fmt(a.debet) + '</td><td class="num">' + fmt(a.kredit) +
          '</td><td><button class="btn btn-ghost btn-sm" data-act="analytic-open-kode" data-kode="' + a.kode + '">Telusuri Buku Besar</button></td></tr>';
      });
      html += '</tbody></table></div>';
    }
    box.innerHTML = html;
  });
}

// 🧪 Diagnosa Mutasi: temukan baris persis yang membuat total Dr != Cr
function loadDiag(){
  call('getDiagnosaMutasi', [el('tb-periode').value], function(d){
    var box = el('tb-diag');
    if (!box) return;
    var html = '<div class="tag ' + (d.balanced ? 'ok' : 'err') + '" style="display:inline-block;margin-bottom:8px;">' +
      (d.balanced ? '✔ Total Dr ' + fmt(d.totalDr) + ' = Cr ' + fmt(d.totalCr) + ' (' + d.periode + ')'
        : '✘ Dr ' + fmt(d.totalDr) + ' ≠ Cr ' + fmt(d.totalCr) + ' (selisih ' + fmt(d.selisih) + ' — ' + d.periode + ')') + '</div>';
    if (d.badGroups.length){
      html += '<div class="tag err" style="display:inline-block;margin:0 6px 6px 0;">Grup NoJurnal tidak balance: ' + d.badGroups.length + '</div>' +
      '<div class="tablewrap" style="margin-bottom:10px;"><table><thead><tr><th>NoJurnal</th><th>Tanggal</th><th>Ref</th><th>Deskripsi</th><th class="num">Dr</th><th class="num">Cr</th><th class="num">Selisih</th></tr></thead><tbody>';
      d.badGroups.forEach(function(g){
        html += '<tr><td>' + esc_(g.nojurnal) + '</td><td>' + g.tanggal + '</td><td>' + esc_(g.ref) + '</td><td>' + esc_(g.deskripsi) +
          '</td><td class="num">' + fmt(g.debet) + '</td><td class="num">' + fmt(g.kredit) + '</td><td class="num">' + fmt(g.selisih) + '</td></tr>';
      });
      html += '</tbody></table></div>';
    }
    if (d.anomalies.length){
      html += '<div class="tag warn" style="display:inline-block;margin:0 6px 6px 0;">Baris bermasalah: ' + d.anomalies.length + '</div>' +
      '<div class="tablewrap"><table><thead><tr><th>Masalah</th><th>NoJurnal</th><th>Tanggal</th><th>Ref</th><th>Deskripsi</th><th>Detail perbaikan</th></tr></thead><tbody>';
      d.anomalies.forEach(function(a){
        html += '<tr><td><span class="tag err">' + esc_(a.tipe) + '</span></td><td>' + esc_(a.no) + '</td><td>' + a.tanggal +
          '</td><td>' + esc_(a.ref) + '</td><td>' + esc_(a.deskripsi) + '</td><td style="font-size:12px;white-space:normal;min-width:240px">' + esc_(a.detail) + '</td></tr>';
      });
      html += '</tbody></table></div>';
    } else if (!d.badGroups.length){
      html += '<div class="tag ok" style="display:inline-block;">Tidak ada anomali baris. Selisih kemungkinan berasal dari selisih pembulatan PPN per baris — cek pasangan Dr/Cr di Jurnal Umum satu per satu.</div>';
    }
    box.innerHTML = html;
  });
}

// Checklist tutup buku
function loadChecklist(){
  var periode = currentPeriode_();
  call('getChecklistTutupBuku', [periode], function(c){
    var items = c.items.map(function(it){
      return '<tr><td>' + it.no + '</td><td>' + esc_(it.nama) + '</td><td>' +
        (it.lulus ? '<span class="tag ok">✔ LULUS</span>' : '<span class="tag err">✘ BELUM</span>') +
        '</td><td style="font-size:12px">' + esc_(it.detail) + '</td></tr>';
    }).join('');
    var btn = el('btn-close-do');
    if (btn){
      btn.disabled = !c.lulusSemua;
      btn.classList.toggle('disabled', !c.lulusSemua);
    }
    var lock = el('close-lock-msg');
    if (lock){
      if (c.lulusSemua){
        lock.innerHTML = '<div class="tag ok" style="margin-top:6px">✔ Semua syarat LULUS — tombol Tutup Periode aktif.</div>';
      } else {
        var gagal = c.items.filter(function(x){ return !x.lulus; }).map(function(x){ return '• ' + x.no + '. ' + x.nama; });
        lock.innerHTML = '<div class="tag err" style="margin-top:6px">✘ Tombol Tutup Periode dinonaktifkan sampai item berikut LULUS:<br>' + gagal.join('<br>') + '</div>';
      }
    }
    el('close-checklist').innerHTML =
      (c.lulusSemua
        ? '<div class="tag ok" style="margin-bottom:8px;">✔ SEMUA SYARAT TERPENUHI — periode siap ditutup & diekspor PDF.</div>'
        : '<div class="tag err" style="margin-bottom:8px;">✘ Ada syarat yang belum terpenuhi — perbaiki item ✘ sebelum menutup buku.</div>') +
      '<div class="tablewrap"><table><thead><tr><th>No</th><th>Syarat</th><th>Status</th><th>Detail / Nilai</th></tr></thead><tbody>' +
      items + '</tbody></table></div>';
    loadHist();
  });
}
function loadHist(){
  call('getChecklistHistory', [currentPeriode_()], function(d){
    var tb = el('tbl-checklist-hist').querySelector('tbody');
    if (!d.rows.length){ tb.innerHTML = '<tr><td colspan="7" class="empty">Belum ada arsip checklist. Klik “Simpan Checklist Periode Ini”.</td></tr>'; return; }
    tb.innerHTML = d.rows.map(function(r){
      return '<tr><td>' + r['Periode'] + '</td><td>' + r['Waktu Cek'] + '</td><td>' + r['No Item'] + '</td><td>' + esc_(r['Syarat']) + '</td><td>' +
        (r['Status'] === 'LULUS' ? '<span class="tag ok">LULUS</span>' : '<span class="tag err">BELUM</span>') +
        '</td><td style="font-size:12px">' + esc_(r['Detail']) + '</td><td>' + esc_(r['Sumber']) + '</td></tr>';
    }).join('');
  });
}
function currentPeriode_(){
  var v = (el('close-periode') && el('close-periode').value) || '';
  var p = v.split('|');
  if (p.length === 2) return p[0] + '-' + ('0' + p[1]).slice(-2);
  return el('tb-periode') ? el('tb-periode').value : '';
}

// ---------------- jurnal penyesuaian ----------------
LOADERS.penyesuaian = function(){ loadAdj(); };
function loadAdj(){
  call('getJurnal', [500, 0, ''], function(d){
    var rows = d.rows.filter(function(r){ return r['Jenis'] === 'Penyesuaian'; });
    var tb = el('tbl-adj').querySelector('tbody');
    if (!rows.length){ tb.innerHTML = '<tr><td colspan="7" class="empty">Belum ada jurnal penyesuaian.</td></tr>'; return; }
    tb.innerHTML = rows.map(function(r){
      return '<tr><td>' + r['NoJurnal'] + '</td><td>' + r['Tanggal'] + '</td><td>' + esc_(r['Ref']) + '</td><td>' + esc_(r['Deskripsi']) +
      '</td><td>' + r['Kode Akun'] + '</td><td class="num">' + fmt(r['Debet']) + '</td><td class="num">' + fmt(r['Kredit']) + '</td></tr>';
    }).join('');
  });
}
el('form-adj').addEventListener('submit', function(e){
  e.preventDefault();
  call('saveJurnal', [{ header: { tanggal: toID(el('a-tanggal').value), jenis: 'Penyesuaian', ref: el('a-ref').value,
    deskripsi: el('a-jenis').value }, lines: collectLines('adj-lines') }], function(r){
    toast(r.message, 'ok'); el('form-adj').reset(); el('adj-lines').innerHTML=''; jline('adj-lines','adj');
    jTotals('adj-lines','a-totd','a-totk','a-info'); loadAdj();
  });
});

// ---------------- tutup buku ----------------
LOADERS.tutupbuku = function(){
  call('getDaftarPeriode', [], function(rows){
    el('close-periode').innerHTML = rows.map(function(r){
      return '<option value="' + r['Tahun'] + '|' + r['Bulan'] + '">' + r['Nama Periode'] + ' (' + r['Status'] + ')</option>';
    }).join('');
    loadChecklist();
  });
  loadSync();
};
function loadSync(){
  call('getSinkronisasi', [], function(d){
    var tb = el('tbl-sync').querySelector('tbody');
    tb.innerHTML = d.rows.map(function(r){
      var tag = r.selaras ? '<span class="tag ok">Selaras</span>' : '<span class="tag err">Selisih ' + fmt(r.selisih) + '</span>';
      return '<tr><td>' + esc_(r.nama) + '</td><td class="num">' + fmt(r.kartu) + '</td><td class="num">' + fmt(r.gl) +
      '</td><td class="num">' + fmt(r.selisih) + '</td><td>' + tag + '</td></tr>';
    }).join('');
  });
  var fungsi = {
    'Users': 'Akses pengguna & role Admin/Staf',
    'Profil': 'Identitas usaha, periode buku, PPN & mata uang',
    'COA': 'Chart of Account / daftar akun',
    'JurnalUmum': 'Jurnal double-entry sumber Buku Besar',
    'KasBank': 'Kas masuk, kas keluar, mutasi bank',
    'Rekonsiliasi': 'Pencocokan saldo buku vs laporan bank',
    'Piutang': 'Kartu piutang usaha (AR) + umur',
    'Utang': 'Kartu utang usaha (AP)',
    'Faktur': 'Invoice penjualan & proforma',
    'Periode': 'Daftar periode buku terbuka/tutup',
    'Checklist': 'Arsip checklist tutup buku'
  };
  call('getDaftarSheet', [], function(d){
    var tb = el('tbl-sheets').querySelector('tbody');
    tb.innerHTML = d.rows.map(function(r){
      var tag = r.ada ? '<span class="tag ok">Ada</span>' : '<span class="tag err">BELUM ADA</span>';
      return '<tr><td><b>' + r.sheet + '</b></td><td>' + (fungsi[r.sheet] || '-') + '</td><td>' + tag + '</td></tr>';
    }).join('');
    if (!d.semua) toast('Masih ada sheet yang belum dibuat. Jalankan menu Finance Express > safeInit, lalu deploy ulang.', 'warn');
  });
}
function closeCheck(){
  var parts = el('close-periode').value.split('|');
  call('getNeracaSaldo', [parts[0] + '-' + ('0' + parts[1]).slice(-2)], function(d){
    el('close-status').innerHTML = '<div class="report-summary">' +
      kv('Status Neraca Saldo', d.balanced ? '✔ Seimbang' : '✘ Belum seimbang') +
      kv('Total Debet', fmt(d.totalDebet)) + kv('Total Kredit', fmt(d.totalKredit)) + '</div>' +
      (d.balanced ? '<p style="color:var(--ok);font-size:13px;font-weight:600">Aman untuk ditutup: semua saldo seimbang.</p>'
      : '<p style="color:var(--err);font-size:13px;font-weight:600">Perbaiki jurnal yang belum seimbang sebelum menutup buku.</p>');
  });
}

// ---------------- laporan (format tabel standar; angka diambil dari Neraca Saldo; akun terurut) ----------------
function stdReportHead(title, periode, cols){
  var h = '<div style="margin:2px 0 10px;">' +
    '<div style="font-weight:800;font-size:14px;text-transform:uppercase;letter-spacing:.3px;">' + esc_(title) + '</div>' +
    '<div style="font-size:12.5px;color:var(--muted);">Periode: ' + esc_(periode || '-') + '</div></div>';
  h += '<div class="tablewrap"><table><thead><tr>' + cols.map(function(c){
    return '<th' + (c.num ? ' class="num"' : '') + '>' + c.t + '</th>';
  }).join('') + '</tr></thead><tbody>';
  return h;
}
function stdSec(cols, label){
  return '<tr><td colspan="' + cols + '" style="font-weight:800;background:#f1f5f9;text-transform:uppercase;font-size:12px;">' + esc_(label) + '</td></tr>';
}
function stdAmt3(label, val, strong){
  return '<tr' + (strong ? ' style="font-weight:800;background:var(--blue-50);"' : '') + '><td colspan="2">' + esc_(label) + '</td><td class="num">' + fmt(val) + '</td></tr>';
}
function stdAmt2(label, val, strong){
  return '<tr' + (strong ? ' style="font-weight:800;background:var(--blue-50);"' : '') + '><td>' + esc_(label) + '</td><td class="num">' + fmt(val) + '</td></tr>';
}
function stdAcc3(r){
  return '<tr><td>' + esc_(r.kode) + '</td><td>' + esc_(r.nama) + '</td><td class="num">' + fmt(r.jumlah) + '</td></tr>';
}

LOADERS.labarugi = function(){ loadLR(); };
function loadLR(){
  call('getLabaRugi', [el('lr-periode').value], function(d){
    var h = stdReportHead('Laporan Laba Rugi', d.periode, [{ t:'Kode' },{ t:'Nama Akun' },{ t:'Jumlah', num:1 }]);
    h += stdSec(3, 'Pendapatan');
    h += d.pendapatan.map(stdAcc3).join('');
    h += stdAmt3('Total Pendapatan', d.totalPendapatan, true);
    h += stdSec(3, 'Beban-beban');
    h += d.beban.map(stdAcc3).join('');
    h += stdAmt3('Total Beban', d.totalBeban, true);
    h += stdAmt3(d.labaBersih >= 0 ? 'Laba Bersih' : 'Rugi Bersih', d.labaBersih, true);
    h += '</tbody></table></div>';
    el('lr-report').innerHTML = h;
  });
}
LOADERS.neraca = function(){ loadNR(); };
function loadNR(){
  call('getNeraca', [el('nr-periode').value], function(d){
    el('nr-badge').innerHTML = d.balanced
      ? '<span class="tag ok">✔ TOTAL ASET = TOTAL KEWAJIBAN + EKUITAS (' + fmt(d.totalAset) + ')</span>'
      : '<span class="tag warn">Selisih ' + fmt(Math.abs(d.selisih || 0)) + ' — pastikan Neraca Saldo seimbang lebih dulu</span>';
    var h = stdReportHead('Neraca (Laporan Posisi Keuangan)', d.periode, [{ t:'Kode' },{ t:'Nama Akun' },{ t:'Saldo Akhir', num:1 }]);
    h += stdSec(3, 'Aset');
    h += d.aset.map(stdAcc3).join('');
    h += stdAmt3('Total Aset', d.totalAset, true);
    h += stdSec(3, 'Liabilitas (Kewajiban)');
    h += d.liab.map(stdAcc3).join('');
    h += stdAmt3('Total Liabilitas', d.totalLiabilitas);
    h += stdSec(3, 'Ekuitas (Modal)');
    h += d.modal.map(stdAcc3).join('');
    h += stdAmt3('Total Ekuitas', d.totalEkuitas);
    h += stdAmt3('Total Liabilitas + Ekuitas', d.totalLiabilitas + d.totalEkuitas, true);
    h += '</tbody></table></div>';
    el('nr-report').innerHTML = h;
  });
}
LOADERS.aruskas = function(){ loadCF(); };
function loadCF(){
  // Arus Kas dibangun dari mutasi sheet Kas & Bank, dipetakan ke Operasi/Investasi/Pendanaan.
  call('getArusKasBank', [el('cf-periode').value], function(d){
    var h = stdReportHead('Laporan Arus Kas', d.periode, [{ t:'Keterangan' },{ t:'Jumlah', num:1 }]);
    h += stdSec(2, 'Arus Kas dari Aktivitas Operasi');
    h += d.operasiRows.map(function(r){ return '<tr><td>' + esc_(r.nama) + '</td><td class="num">' + fmt(r.jumlah) + '</td></tr>'; }).join('');
    h += stdAmt2('Kas Bersih Operasi', d.operasi, true);
    h += stdSec(2, 'Arus Kas dari Aktivitas Investasi');
    h += d.investasiRows.map(function(r){ return '<tr><td>' + esc_(r.nama) + '</td><td class="num">' + fmt(r.jumlah) + '</td></tr>'; }).join('');
    h += stdAmt2('Kas Bersih Investasi', d.investasi, true);
    h += stdSec(2, 'Arus Kas dari Aktivitas Pendanaan');
    h += d.pendanaanRows.map(function(r){ return '<tr><td>' + esc_(r.nama) + '</td><td class="num">' + fmt(r.jumlah) + '</td></tr>'; }).join('');
    h += stdAmt2('Kas Bersih Pendanaan', d.pendanaan, true);
    h += stdAmt2('Kas Awal Periode', d.kasAwal);
    h += stdAmt2('Kenaikan (Penurunan) Kas Bersih', d.kasBersih);
    h += stdAmt2('Kas Akhir Periode', d.kasAkhir, true);
    if (d.detailKas.length){
      h += stdSec(2, 'Rekening Kas / Bank Penyusun');
      h += d.detailKas.map(function(r){ return '<tr><td>' + esc_(r.kode) + ' ' + esc_(r.nama) + '</td><td class="num">' + fmt(r.jumlah) + '</td></tr>'; }).join('');
    }
    h += '</tbody></table></div>';
    el('cf-report').innerHTML = h;
  });
}
LOADERS.ekuitas = function(){ loadEQ(); };
function loadEQ(){
  call('getPerubahanEkuitas', [el('eq-periode').value], function(d){
    el('tbl-eq').querySelector('tbody').innerHTML =
      '<tr><td>Modal Awal</td><td class="num">' + fmt(d.modalAwal) + '</td></tr>' +
      '<tr><td>Tambahan Modal</td><td class="num">' + fmt(d.tambahanModal) + '</td></tr>' +
      '<tr><td>Laba Berjalan Periode Ini</td><td class="num">' + fmt(d.labaBerjalan) + '</td></tr>' +
      '<tr><td>Prive Pemilik</td><td class="num">(' + fmt(d.prive) + ')</td></tr>' +
      '<tr style="font-weight:800;background:var(--yellow-100)"><td>Modal Akhir</td><td class="num">' + fmt(d.modalAkhir) + '</td></tr>';
  });
}
LOADERS.calk = function(){ loadCL(); };
function loadCL(){
  call('getCaLK', [el('cl-periode').value], function(d){
    el('calk-list').innerHTML = d.lines.map(function(line){ return '<li>' + esc_(line) + '</li>'; }).join('');
  });
}

// ---------------- modul perpajakan ----------------
// 1) Ekualisasi PPh Badan: Komersial dari Laba Rugi; kolom koreksi dapat diedit lalu disimpan.
LOADERS.pphbadan = function(){ loadFB(); };
function loadFB(){
  call('getPPhBadan', [el('fb-periode').value], function(d){
    el('fb-summary').innerHTML =
      kv('Laba Komersial (Laba Rugi)', fmt(d.labaKomersial)) +
      kv('Total Koreksi Positif', fmt(d.koreksiPlus)) +
      kv('Total Koreksi Negatif', fmt(d.koreksiMinus)) +
      kv('Laba Fiskal (Koreksi PPh Badan)', fmt(d.labaFiskal), true);
    var h = '';
    d.rows.forEach(function(r){
      var canon = r.canonical || '';
      h += '<tr data-canonical="' + canon + '">' +
        '<td><input class="f-inp f-ket" value="' + esc_(r.keterangan) + '"' + (canon ? ' readonly' : '') + '></td>' +
        '<td class="num"><input class="f-inp f-kom numonly" value="' + fmt(r.komersial) + '" readonly></td>' +
        '<td class="num"><input class="f-inp f-plus numonly" value="' + (r.plus ? fmt(r.plus) : '') + '"></td>' +
        '<td class="num"><input class="f-inp f-minus numonly" value="' + (r.minus ? fmt(r.minus) : '') + '"></td>' +
        '<td class="num f-fiskal">' + fmt(r.fiskal) + '</td>' +
        '<td><input class="f-inp f-final" value="' + esc_(r.final) + '" placeholder="A"></td>' +
        '<td><input class="f-inp f-nonfinal" value="' + esc_(r.nonfinal) + '" placeholder="B"></td>' +
        '<td><input class="f-inp f-cat" value="' + esc_(r.catatan) + '"></td></tr>';
    });
    h += '<tr data-canonical="">' +
      '<td><input class="f-inp f-ket" placeholder="Koreksi baru, mis. Denda/sanksi pajak, biaya hobi, hiburan"></td>' +
      '<td class="num"><input class="f-inp f-kom numonly" placeholder="0"></td>' +
      '<td class="num"><input class="f-inp f-plus numonly" placeholder="0"></td>' +
      '<td class="num"><input class="f-inp f-minus numonly" placeholder="0"></td>' +
      '<td class="num f-fiskal">–</td>' +
      '<td><input class="f-inp f-final"></td><td><input class="f-inp f-nonfinal"></td><td><input class="f-inp f-cat"></td></tr>';
    el('tbl-fiskal').querySelector('tbody').innerHTML = h;
  });
}
function fbCollect(){
  var out = [];
  el('tbl-fiskal').querySelectorAll('tbody tr').forEach(function(tr){
    var canon = tr.getAttribute('data-canonical') || '';
    if (canon === 'laba' || canon === 'hasil') return;
    var ket = tr.querySelector('.f-ket').value.trim();
    if (!ket) return;
    out.push({
      keterangan: ket, komersial: numOnly(tr.querySelector('.f-kom').value),
      plus: numOnly(tr.querySelector('.f-plus').value), minus: numOnly(tr.querySelector('.f-minus').value),
      final: tr.querySelector('.f-final').value, nonfinal: tr.querySelector('.f-nonfinal').value,
      catatan: tr.querySelector('.f-cat').value, canonical: canon
    });
  });
  return out;
}

// 2) Ekualisasi PPh 21: beban gaji buku vs PPh 21 terutang (diisi manual, lalu simpan).
LOADERS.pph21 = function(){ loadP21(); };
function loadP21(){
  call('getPPh21', [el('p21-periode').value], function(d){
    P21_CACHE = d;
    el('p21-summary').innerHTML =
      kv('Total Beban Gaji (Buku)', fmt(d.totalBeban)) +
      kv('Total PPh 21 Terutang', fmt(d.totalTerutang)) +
      kv('Selisih', fmt(d.totalBeban - d.totalTerutang), true);
    var h = d.rows.map(function(r, i){
      return '<tr data-i="' + i + '">' +
        '<td>' + esc_(r.kode) + '</td>' +
        '<td>' + esc_(r.nama) + '</td>' +
        '<td class="num">' + fmt(r.beban) + '</td>' +
        '<td class="num"><input class="f-inp f-terutang numonly" value="' + (r.terutang ? fmt(r.terutang) : '') + '"></td>' +
        '<td class="num f-selisih">' + fmt(r.selisih) + '</td>' +
        '<td><input class="f-inp f-ket" value="' + esc_(r.keterangan) + '"></td></tr>';
    }).join('');
    if (!d.rows.length) h = '<tr><td colspan="6" class="empty">Belum ada akun beban gaji (mis. 5100 Beban Gaji & Upah) pada COA.</td></tr>';
    el('tbl-pph21').querySelector('tbody').innerHTML = h;
    el('tbl-pph21').querySelectorAll('input.f-terutang').forEach(function(inp){
      inp.addEventListener('input', function(){
        var tr = inp.closest('tr');
        var beban = numOnly(tr.cells[2].textContent);
        tr.querySelector('.f-selisih').textContent = fmt(beban - numOnly(inp.value));
      });
    });
  });
}
function p21Collect(d){
  var out = [];
  el('tbl-pph21').querySelectorAll('tbody tr[data-i]').forEach(function(tr){
    var i = Number(tr.getAttribute('data-i'));
    var r = d.rows[i]; if (!r) return;
    out.push({ periode: d.periode, kode: r.kode, nama: r.nama, beban: r.beban,
      terutang: numOnly(tr.querySelector('.f-terutang').value),
      keterangan: tr.querySelector('.f-ket').value });
  });
  return out;
}
var P21_CACHE = null;

// 3) Ekualisasi PPN: penjualan vs PPN Keluaran; pembelian vs PPN Masukan.
LOADERS.ppn = function(){ loadPPN(); };
function numRow(label, val, strong){
  return '<tr' + (strong ? ' style="font-weight:800;background:var(--blue-50);"' : '') + '><td>' + esc_(label) + '</td><td class="num">' + fmt(val) + '</td></tr>';
}
function loadPPN(){
  call('getPPNCompare', [el('ppn-periode').value], function(d){
    el('ppn-report').innerHTML =
      '<div class="report-summary">' + kv('Periode', d.periode) + kv('Tarif PPN', d.tarif + '%') + '</div>' +
      '<div class="tablewrap"><table><thead><tr><th>Penjualan vs PPN Keluaran</th><th class="num">Nilai</th></tr></thead><tbody>' +
        numRow('Penjualan / DPP (Laba Rugi)', d.penjualan) +
        numRow('PPN Keluaran tercatat (akun 2110, Kredit)', d.ppnKeluaran) +
        numRow('PPN Keluaran seharusnya (DPP × ' + d.tarif + '%)', d.ppnKeluaranSeharusnya) +
        numRow('Selisih Keluaran (tercatat − seharusnya)', d.selisihKeluaran, true) +
      '</tbody></table></div>' +
      '<div class="tablewrap"><table><thead><tr><th>Pembelian/HPP vs PPN Masukan</th><th class="num">Nilai</th></tr></thead><tbody>' +
        numRow('Pembelian / HPP tercatat (5200/1300/1400, Debet)', d.pembelian) +
        numRow('PPN Masukan tercatat (akun PPN Masukan, Debet)', d.ppnMasukan) +
        numRow('PPN Masukan seharusnya (DPP × ' + d.tarif + '%)', d.ppnMasukanSeharusnya) +
        numRow('Selisih Masukan (tercatat − seharusnya)', d.selisihMasukan, true) +
      '</tbody></table></div>';
  });
}

// ---------------- delegasi aksi (tile/tool/toolbar) ----------------
document.addEventListener('click', function(e){
  var tile = e.target.closest('[data-panel]');
  if (tile && !tile.getAttribute('data-act')){ switchPanel(tile.getAttribute('data-panel')); return; }

  var t = e.target.closest('[data-act]');
  if (!t) return;
  var act = t.getAttribute('data-act');
  var k = t.getAttribute('data-k');
  if (act === 'modal-close'){ closeModal(); return; }
  if (act === 'logout'){
    // Akhiri sesi di backend, lalu tampilkan layar login (tanpa reload agar tidak putih)
    call('logoutSession', [ME.email], function(){
      clearSession();
      ME = { authorized:false, role:'', name:'', email:'' };
      el('user-name').textContent = 'Belum login';
      el('user-role').textContent = '-';
      applyAdminVisibility();
      document.querySelectorAll('.panel').forEach(function(p){ p.classList.remove('active'); });
      var d = el('panel-dashboard'); if (d) d.classList.add('active');
      el('login-err').style.display = 'none';
      el('lg-pin').value = '';
      el('login-overlay').classList.remove('hidden');
    });
    return;
  }
  if (act === 'menu-toggle'){ var side = el('mainnav'); side.style.display = side.style.display === 'none' ? '' : 'none'; return; }
  if (act === 'jln-add'){ jline('jurnal-lines','jln'); jTotals('jurnal-lines','j-totd','j-totk','j-balance-info'); return; }
  if (act === 'adj-add'){ jline('adj-lines','adj'); jTotals('adj-lines','a-totd','a-totk','a-info'); return; }
  if (act === 'jln-rm'){ t.closest('.jline').remove(); jTotals('jurnal-lines','j-totd','j-totk','j-balance-info'); return; }
  if (act === 'adj-rm'){ t.closest('.jline').remove(); jTotals('adj-lines','a-totd','a-totk','a-info'); return; }
  if (act === 'coa-search'){ renderCOA(el('coa-q').value); return; }
  if (act === 'coa-add'){ coaForm(null); return; }
  if (act === 'coa-sync'){
    call('syncCOAFromJurnal', [], function(r){
      if (r.jumlah > 0){ toast(r.jumlah + ' akun baru didaftarkan: ' + r.baru.map(function(b){ return b.kode; }).join(', '), 'ok'); }
      else { toast('Semua kode akun di jurnal sudah ada di COA.', 'ok'); }
      renderCOA('');
    });
    return;
  }
  if (act === 'coa-edit'){ var row = S.coa.filter(function(r){ return r['Kode'] === k; })[0]; coaForm(row); return; }
  if (act === 'coa-save'){
    var rec = { 'Kode': el('m-kode').value, 'Nama Akun': el('m-nama').value, 'Kategori': el('m-kategori').value,
      'Tipe Normal': el('m-normal').value, 'Saldo Awal': numOnly(el('m-saldo').value), 'Keterangan': el('m-ket').value };
    call('saveCOA', [rec], function(r){
      if (r.openingWarning){ toast(r.openingWarning, 'err'); } else { toast(r.message, 'ok'); }
      closeModal(); renderCOA(''); loadOpeningTrial();
    }); return;
  }
  if (act === 'coa-del'){ call('deleteCOA', [k], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); renderCOA(''); }); return; }
  if (act === 'user-add'){ userForm(null); return; }
  if (act === 'user-edit'){ var u = S.users.filter(function(r){ return r.Email === k; })[0]; userForm(u); return; }
  if (act === 'user-save'){
    call('saveUser', [{ Email: el('u-email').value.trim(), Nama: el('u-nama').value, Peran: el('u-peran').value,
      Status: el('u-status').value, PIN: el('u-pin').value, Keterangan: el('u-ket').value }],
      function(r){ toast(r.message, 'ok'); closeModal(); loadUsers(); });
    return;
  }
  if (act === 'user-del'){ call('deleteUser', [k], function(r){ toast(r.message, 'ok'); loadUsers(); }); return; }
  if (act === 'jurnal-search'){ S.pg.jurnal.q = el('jurnal-q').value; S.pg.jurnal.off = 0; loadJurnal(); return; }
  if (act === 'jurnal-prev'){ if (S.pg.jurnal.off >= 10){ S.pg.jurnal.off -= 10; loadJurnal(); } return; }
  if (act === 'jurnal-next'){ S.pg.jurnal.off += 10; loadJurnal(); return; }
  if (act === 'jr-fix'){ openJurnalFix(k); return; }
  if (act === 'jurnal-cancelfix'){ cancelJurnalFix(); return; }
  if (act === 'jurnal-del'){ call('deleteJurnal', [k], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); loadJurnal(); }); return; }
  if (act === 'kas-search'){ S.pg.kas.q = el('kas-q').value; S.pg.kas.off = 0; loadKas(); return; }
  if (act === 'kas-prev'){ if (S.pg.kas.off >= 10){ S.pg.kas.off -= 10; loadKas(); } return; }
  if (act === 'kas-next'){ S.pg.kas.off += 10; loadKas(); return; }
  if (act === 'kas-del'){ call('deleteKasBank', [k], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); loadKas(); }); return; }
  if (act === 'rek-del'){ call('deleteRek', [k], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); loadRek(); }); return; }
  if (act === 'ar-pay'){ payModal('Pembayaran Piutang', k, 'bayarPiutang'); t.setAttribute('data-no', k); return; }
  if (act === 'ar-del'){ call('deletePiutang', [k], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); loadAR(); }); return; }
  if (act === 'ap-pay'){ payModal('Pembayaran Utang', k, 'bayarUtang'); t.setAttribute('data-no', k); return; }
  if (act === 'ap-del'){ call('deleteUtang', [k], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); loadAP(); }); return; }
  if (act === 'pay-confirm'){
    var amount = numOnly(el('pay-amount').value);
    var bk = t.getAttribute('data-bk');
    call(bk, [modalState.no, amount], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); closeModal(); loadAR(); loadAP(); loadFak(); });
    return;
  }
  if (act === 'fak-lunas'){ call('updateStatusFaktur', [k, 'Lunas'], function(r){ toast(r.message, 'ok'); loadFak(); }); return; }
  if (act === 'fak-del'){ call('deleteFaktur', [k], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); loadFak(); }); return; }
  if (act === 'gb-load'){ loadGB(); return; }
  if (act === 'tb-load'){ loadTB(); return; }
  if (act === 'tb-analyze'){ loadAnalisis(); return; }
  if (act === 'tb-diag'){ loadDiag(); return; }
  if (act === 'tb-sync-coa'){
    call('syncCOAFromJurnal', [], function(r){
      toast(r.message || (r.jumlah + ' akun disinkron.'), r.ok ? 'ok' : 'err');
      loadTB(); loadAnalisis(); loadDiag();
      if (typeof renderCOA === 'function') renderCOA('');
    });
    return;
  }
  if (act === 'analytic-open'){ el('jurnal-q').value = k; S.pg.jurnal.q = k; S.pg.jurnal.off = 0; switchPanel('jurnal'); loadJurnal(); return; }
  if (act === 'analytic-open-kode'){ el('gb-kode').value = t.getAttribute('data-kode'); switchPanel('bukubesar'); loadGB(); return; }
  if (act === 'close-check'){ closeCheck(); return; }
  if (act === 'close-checklist'){ loadChecklist(); return; }
  if (act === 'close-pdf'){
    var periode = currentPeriode_();
    call('getWebAppUrl', [], function(u){
      if (!u || !u.url){ toast('URL web app tidak tersedia di mode ini; buka lewat URL deployment web app.', 'err'); return; }
      window.open(u.url + '?export=checklist&periode=' + encodeURIComponent(periode), '_blank');
    });
    return;
  }
  if (act === 'close-do'){
    call('getChecklistTutupBuku', [currentPeriode_()], function(c){
      if (!c.lulusSemua){ toast('Checklist belum lengkap — perbaiki item ✘ sebelum menutup buku.', 'err'); loadChecklist(); return; }
      var parts = el('close-periode').value.split('|');
      openModal('Konfirmasi Penutupan Buku',
        'Tutup dan kunci periode <b>' + parts[0] + '-' + ('0'+parts[1]).slice(-2) + '</b>? Setelah ditutup, jurnal periode ini tidak dapat diubah. Checklist otomatis diarsipkan ke sheet Checklist.',
        '<button class="btn btn-ghost" data-act="modal-close">Batal</button><button class="btn btn-yellow" data-act="close-yes">Ya, Tutup Periode</button>');
    });
    return;
  }
  if (act === 'close-hist-save'){
    call('saveChecklistHistory', [currentPeriode_()], function(r){ toast(r.message, r.lulusSemua ? 'ok' : 'warn'); loadHist(); });
    return;
  }
  if (act === 'close-hist-load'){ loadHist(); return; }
  if (act === 'close-yes'){
    var parts = el('close-periode').value.split('|');
    call('closePeriode', [Number(parts[0]), Number(parts[1])], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); closeModal(); LOADERS.tutupbuku(); });
    return;
  }
  if (act === 'lr-load'){ loadLR(); return; }
  if (act === 'nr-load'){ loadNR(); return; }
  if (act === 'cf-load'){ loadCF(); return; }
  if (act === 'eq-load'){ loadEQ(); return; }
  if (act === 'cl-load'){ loadCL(); return; }
  if (act === 'fb-load'){ loadFB(); return; }
  if (act === 'fb-save'){ call('savePPhBadan', [fbCollect()], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); loadFB(); }); return; }
  if (act === 'p21-load'){ loadP21(); return; }
  if (act === 'p21-save'){
    if (!P21_CACHE){ toast('Muat data PPh 21 terlebih dahulu.','warn'); return; }
    call('savePPh21', [p21Collect(P21_CACHE)], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); loadP21(); });
    return;
  }
  if (act === 'ppn-load'){ loadPPN(); return; }
});

// init: cek akses user dulu, baru render menu
bootAuth();';

var SESSION_KEY = 'fe_login_session';
function saveSession(p){ try { localStorage.setItem(SESSION_KEY, JSON.stringify({ email: p.email||'', role: p.role||'', name: p.name||'' })); } catch(e){} }
function loadSession(){ try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch(e){ return null; } }
function clearSession(){ try { localStorage.removeItem(SESSION_KEY); } catch(e){} }

// ---------------- helpers ----------------
function el(id){ return document.getElementById(id); }
function fmt(n){ var v = Number(n || 0); return v.toLocaleString('id-ID'); }
function numOnly(n){ return Number(String(n || '').replace(/[^0-9\-]/g,'')) || 0; }
function toID(iso){ if(!iso) return ''; var p = iso.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
function toISO(dmy){ if(!dmy) return ''; var p = String(dmy).split('/'); return p.length === 3 ? p[2] + '-' + p[1] + '-' + p[0] : ''; }
function esc_(s){ return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;'); }
function toast(msg, type){
  var t = document.createElement('div');
  t.className = 'toast ' + (type || '');
  t.textContent = msg;
  el('toast-wrap').appendChild(t);
  setTimeout(function(){ t.remove(); }, 3200);
}
// Pemanggil backend lewat JSONP (tag <script>), supaya tidak diblokir CORS.
// fn = nama fungsi di Apps Script; args = array argumen; ok = callback hasil.
var JSONP_SEQ = 0;
function call(fn, args, ok){
  var sess = loadSession() || {};
  var cb = 'fe_cb_' + (++JSONP_SEQ) + '_' + Date.now();
  window[cb] = function(res){
    try { delete window[cb]; } catch(e){ window[cb] = undefined; }
    var tag = document.getElementById(cb);
    if (tag && tag.parentNode) tag.parentNode.removeChild(tag);
    if (!res){ toast('Tidak ada respon server.','err'); return; }
    if (res.ok === false){ toast(res.error || 'Terjadi kesalahan.','err'); return; }
    ok(res.data !== undefined ? res.data : res);
  };
  var q = new URLSearchParams();
  q.set('api', '1');
  q.set('action', fn);
  q.set('args', JSON.stringify(args || []));
  if (sess.email) q.set('email', sess.email);
  q.set('callback', cb);
  var tag = document.createElement('script');
  tag.id = cb;
  tag.src = API_URL + (API_URL.indexOf('?') >= 0 ? '&' : '?') + q.toString();
  tag.onerror = function(){
    try { delete window[cb]; } catch(e){}
    if (tag.parentNode) tag.parentNode.removeChild(tag);
    toast('Gagal menghubungi server. Isi API_URL dengan URL Web App dan pastikan deployment access = Anyone.', 'err');
  };
  document.body.appendChild(tag);
}
function openModal(title, bodyHtml, footHtml){
  el('modal-title').textContent = title;
  el('modal-body').innerHTML = bodyHtml;
  el('modal-foot').innerHTML = footHtml || '';
  el('modal-overlay').classList.add('show');
}
function closeModal(){ el('modal-overlay').classList.remove('show'); }

// ---------------- Akses user (login + role Admin/Staf) ----------------
var ME = { authorized:false, role:'', name:'', email:'', firstRun:false };
function applyAdminVisibility(){
  var admin = (ME.role === 'Admin') || ME.firstRun;
  document.querySelectorAll('[data-admin]').forEach(function(n){ n.style.display = admin ? '' : 'none'; });
}
// Sembunyikan tombol/admin-action yang dirender dinamis (tabel) untuk Staf
new MutationObserver(function(){ applyAdminVisibility(); }).observe(document.documentElement, { childList:true, subtree:true });
function enterApp(p){
  ME = { authorized:true, role:p.role || 'Admin', name:p.name || '', email:p.email || '', firstRun:!!p.firstRun };
  saveSession(p);
  el('login-overlay').classList.add('hidden');
  el('user-name').textContent = ME.name || ME.email || 'Admin';
  el('user-role').textContent = ME.role || 'Admin';
  applyAdminVisibility();
  if (ME.firstRun) toast('Pertama jalan: Anda sebagai Admin. Daftarkan email Anda di menu Web Access.', 'warn');
  buildNav();
  switchPanel('dashboard');
  renderCOA('');
}
function bootAuth(){
  buildNav(); switchPanel('dashboard');
  var s = loadSession();
  if (!s || !s.email){ el('login-overlay').classList.remove('hidden'); return; }
  el('lg-email').value = s.email;
  call('getUserProfile', [s.email], function(p){
    if (p && p.authorized){ enterApp(p); return; }
    el('login-overlay').classList.remove('hidden');
    if (p && p.pinRequired){ el('login-err').textContent = 'Akun ini memakai PIN — masukkan PIN untuk melanjutkan.'; el('login-err').style.display = 'block'; }
    else if (p && p.message){ el('login-err').textContent = p.message; el('login-err').style.display = 'block'; }
  });
}
el('form-login').addEventListener('submit', function(e){
  e.preventDefault();
  var email = el('lg-email').value.trim();
  var pin = el('lg-pin').value;
  call('verifyLogin', [email, pin], function(p){
    if (p && p.ok){ saveSession(p); enterApp(p); }
    else { el('login-err').textContent = (p && p.error) || 'Gagal login.'; el('login-err').style.display = 'block'; }
  });
});

// ---------------- navigasi sidebar + ribbon ----------------
var NAV = [
  { g:'Dasbor', items:[{id:'dashboard',label:'🏠 Dashboard'}] },
  { g:'Sales (Penjualan)', items:[{id:'faktur',label:'🧾 Invoice / Faktur'},{id:'piutang',label:'👥 Piutang Usaha (AR)'}] },
  { g:'Purchases (Pembelian)', items:[{id:'utang',label:'🛒 Utang Usaha (AP)'}] },
  { g:'Banking', items:[{id:'kasbank',label:'🏦 Kas & Bank'},{id:'rekonsiliasi',label:'🔄 Rekonsiliasi Bank'}] },
  { g:'Transaksi', items:[{id:'jurnal',label:'📒 Jurnal Umum'},{id:'penyesuaian',label:'🧩 Jurnal Penyesuaian'}] },
  { g:'Proses Akuntansi', items:[{id:'bukubesar',label:'📖 Buku Besar'},{id:'neracasaldo',label:'⚖ Neraca Saldo'},{id:'tutupbuku',label:'🔒 Penutupan Buku'}] },
  { g:'Laporan Keuangan', items:[{id:'labarugi',label:'📈 Laba Rugi'},{id:'neraca',label:'📊 Neraca'},{id:'aruskas',label:'💧 Arus Kas'},{id:'ekuitas',label:'👤 Perubahan Ekuitas'},{id:'calk',label:'📝 CaLK'}] },
  { g:'Perpajakan', items:[{id:'pphbadan',label:'🏛 Ekualisasi PPh Badan'},{id:'pph21',label:'👥 Ekualisasi PPh 21'},{id:'ppn',label:'🧮 Ekualisasi PPN'}] },
  { g:'Setup', admin:true, items:[{id:'profil',label:'⚙ Profil & Periode'},{id:'coa',label:'🗂 Chart of Account'},{id:'pajak',label:'🏷 Pajak & Mata Uang'},{id:'users',label:'👥 Akses Pengguna'}] }
];
var LOADERS = {};
function buildNav(){
  var nav = el('mainnav');
  nav.innerHTML = '';
  var admin = (ME.role === 'Admin') || ME.firstRun;
  NAV.forEach(function(grp){
    if (grp.admin && !admin) return;
    var g = document.createElement('div'); g.className = 'side-group';
    var h = document.createElement('div'); h.className = 'side-head'; h.textContent = grp.g; g.appendChild(h);
    grp.items.forEach(function(it){
      var b = document.createElement('button');
      b.className = 'side-item'; b.textContent = it.label; b.setAttribute('data-panel', it.id);
      b.addEventListener('click', function(){ switchPanel(it.id); });
      g.appendChild(b);
    });
    nav.appendChild(g);
  });
}
var TAB_MAP = { home:'dashboard', sales:'faktur', purchases:'utang', banking:'kasbank', reports:'labarugi', setup:'coa' };
document.querySelectorAll('#ribbon-tabs .tab').forEach(function(b){
  b.addEventListener('click', function(){
    document.querySelectorAll('#ribbon-tabs .tab').forEach(function(x){ x.classList.remove('active'); });
    b.classList.add('active');
    switchPanel(TAB_MAP[b.getAttribute('data-tab')]);
  });
});
function switchPanel(id){
  document.querySelectorAll('.side-item').forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-panel') === id); });
  document.querySelectorAll('.panel').forEach(function(p){ p.classList.remove('active'); });
  var target = el('panel-' + id);
  if (target) target.classList.add('active');
  if (LOADERS[id]) LOADERS[id]();
}

// ---------------- state ----------------
var S = { coa:[], users:[], fixNo:'', pg:{ jurnal:{ off:0, lim:10, q:'' }, kas:{ off:0, lim:10, q:'' } } };
var modalState = { no: '' };

// ---------------- dashboard ----------------
LOADERS.dashboard = function(){
  call('getDashboard', [], function(d){
    if (el('badge-periode')) el('badge-periode').textContent = 'Periode ' + d.periode;
    el('sm-kas').textContent = 'Rp ' + fmt(d.kas);
    el('sm-bank').textContent = 'Rp ' + fmt(d.bank);
    el('sm-ar').textContent = 'Rp ' + fmt(d.totalPiutang);
    el('sm-ap').textContent = 'Rp ' + fmt(d.totalUtang);
    el('sm-income').textContent = 'Rp ' + fmt(d.pendapatan);
    el('sm-profit').textContent = 'Rp ' + fmt(d.labaBulanIni);
    el('dash-cards').innerHTML =
      card('Total Piutang Usaha', fmt(d.totalPiutang)) +
      card('Total Utang Usaha', fmt(d.totalUtang), true) +
      card('Kas & Bank', fmt(d.kasBank)) +
      card('Faktur Belum Lunas', d.fakturBelumBayar + ' faktur', true) +
      card('Laba Bulan Ini', fmt(d.labaBulanIni)) +
      card('Periode Berjalan', d.periode, true);
  });
};
function card(label, value, yellow){
  return '<div class="stat' + (yellow ? ' yellow' : '') + '"><div class="label">' + label + '</div><div class="value">' + value + '</div></div>';
}

// ---------------- profil & pajak ----------------
LOADERS.profil = function(){
  call('getProfil', [], function(p){
    document.querySelectorAll('#form-profil [data-field]').forEach(function(inp){
      inp.value = p[inp.getAttribute('data-field')] || '';
    });
  });
};
el('form-profil').addEventListener('submit', function(e){
  e.preventDefault();
  var obj = {};
  document.querySelectorAll('#form-profil [data-field]').forEach(function(inp){ obj[inp.getAttribute('data-field')] = inp.value; });
  call('saveProfil', [obj], function(r){ toast(r.message, 'ok'); LOADERS.profil(); });
});
LOADERS.pajak = function(){
  call('getProfil', [], function(p){
    el('f-ppn').value = p['Tarif PPN (%)'] || '';
    el('f-pph').value = p['Jenis PPh'] || '';
    el('f-matauang2').value = p['Mata Uang Dasar'] || '';
  });
};
el('form-pajak').addEventListener('submit', function(e){
  e.preventDefault();
  call('saveProfil', [{ 'Tarif PPN (%)': el('f-ppn').value, 'Jenis PPh': el('f-pph').value, 'Mata Uang Dasar': el('f-matauang2').value }], function(r){ toast(r.message, 'ok'); });
});

// ---------------- users (akses user) ----------------
LOADERS.users = function(){ loadUsers(); };
function loadUsers(){
  call('getUsers', [], function(rows){
    S.users = rows;
    var tb = el('tbl-users').querySelector('tbody');
    if (!rows.length){ tb.innerHTML = '<tr><td colspan="6" class="empty">Belum ada pengguna. Klik + Tambah Pengguna.</td></tr>'; return; }
    tb.innerHTML = rows.map(function(r){
      var tag = r.Peran === 'Admin' ? 'blue' : 'warn';
      return '<tr><td>' + esc_(r.Email) + '</td><td>' + esc_(r.Nama) + '</td><td><span class="tag ' + tag + '">' + r.Peran + '</span></td><td>' + r.Status +
        '</td><td style="font-size:12px">' + esc_(r.Keterangan) + '</td><td>' +
        '<button class="btn btn-ghost btn-sm" data-act="user-edit" data-k="' + esc_(r.Email) + '">Edit</button> ' +
        '<button class="btn btn-danger btn-sm" data-act="user-del" data-k="' + esc_(r.Email) + '" data-admin="1">Hapus</button></td></tr>';
    }).join('');
  });
}
function userForm(data){
  data = data || {};
  var body =
    '<div class="row"><div><label class="f">Email (Google Account)</label><input id="u-email" value="' + esc_(data.Email) + '" ' + (data.Email ? 'readonly' : '') + '></div>' +
    '<div><label class="f">Nama Lengkap</label><input id="u-nama" value="' + esc_(data.Nama) + '"></div></div>' +
    '<div class="row"><div><label class="f">Peran</label><select id="u-peran"><option>Admin</option><option>Staf</option></select></div>' +
    '<div><label class="f">Status</label><select id="u-status"><option>Aktif</option><option>Nonaktif</option></select></div></div>' +
    '<div class="row"><div><label class="f">PIN (opsional, kosongkan jika tidak ada)</label><input id="u-pin" type="password" placeholder="••••"></div>' +
    '<div><label class="f">Keterangan</label><input id="u-ket" value="' + esc_(data.Keterangan) + '"></div></div>';
  openModal(data.Email ? 'Edit Pengguna ' + data.Email : 'Tambah Pengguna Baru', body,
    '<button class="btn btn-ghost" data-act="modal-close">Batal</button><button class="btn btn-primary" data-act="user-save">Simpan</button>');
  if (data.Peran) el('u-peran').value = data.Peran;
  if (data.Status) el('u-status').value = data.Status;
}

// ---------------- COA ----------------
LOADERS.coa = function(){ renderCOA(''); loadOpeningTrial(); };
function renderCOA(q){
  call('getCOA', [q], function(rows){
    S.coa = rows;
    var opts = '<option value=""></option>' + rows.map(function(r){ return '<option value="' + r['Kode'] + '">' + r['Kode'] + ' - ' + esc_(r['Nama Akun']) + '</option>'; }).join('');
    el('dl-coa').innerHTML = opts;
    el('gb-kode').innerHTML = opts;
    var tb = el('tbl-coa').querySelector('tbody');
    if (!rows.length){ tb.innerHTML = '<tr><td colspan="7" class="empty">Belum ada akun. Klik + Tambah Akun.</td></tr>'; return; }
    tb.innerHTML = rows.map(function(r){
      return '<tr><td>' + r['Kode'] + '</td><td>' + esc_(r['Nama Akun']) + '</td><td><span class="tag blue">' + r['Kategori'] + '</span></td><td>' + r['Tipe Normal'] +
      '</td><td class="num">' + fmt(r['Saldo Awal']) + '</td><td>' + esc_(r['Keterangan']) + '</td><td>' +
      '<button class="btn btn-ghost btn-sm" data-act="coa-edit" data-k="' + r['Kode'] + '" data-admin="1">Edit</button> ' +
      '<button class="btn btn-danger btn-sm" data-act="coa-del" data-k="' + r['Kode'] + '" data-admin="1">Hapus</button></td></tr>';
    }).join('');
  });
}
function loadOpeningTrial(){ call('getOpeningTrial', [], renderOpeningTrial); }
function renderOpeningTrial(op){
  var elb = el('coa-open-badge'); if (!elb) return;
  if (!op){ elb.innerHTML = ''; return; }
  // Saldo pembukaan dihitung untuk akun riil saja; akun Laba Rugi (4xxx/5xxx) = 0.
  var cek = openingCheck_(op);
  var items = op.items || [];
  var realItems = items.filter(function(i){ return !isNominalAkun_(i) && (Number(i.saldo) || 0) !== 0; });
  var nominalNonzero = items.filter(function(i){ return isNominalAkun_(i) && (Number(i.saldo) || 0) !== 0; });
  var rows = realItems.map(function(i){
    return '<tr><td>' + i.kode + '</td><td>' + esc_(i.nama) + '</td><td>' + i.kategori + '</td><td>' + i.normal + '</td><td class="num">' + fmt(i.saldo) + '</td></tr>';
  }).join('');
  var note = '';
  if (nominalNonzero.length){
    note = '<div class="tag warn" style="display:inline-block;margin:0 0 6px 0;">Catatan: akun Laba Rugi berikut terisi Saldo Awal di COA namun diabaikan (saldo awal akun nominal harus 0) — kosongkan nilainya: ' +
      nominalNonzero.map(function(i){ return esc_(i.kode + ' ' + i.nama); }).join(', ') + '</div>';
  }
  if (cek.balanced && !nominalNonzero.length){
    elb.innerHTML = '<span class="tag ok">✔ Saldo awal seimbang — Debet ' + fmt(cek.totalDebet) + ' = Kredit ' + fmt(cek.totalKredit) + '</span>';
    return;
  }
  elb.innerHTML = note +
    (cek.balanced
      ? '<span class="tag ok" style="display:inline-block;margin-bottom:6px;">✔ Saldo awal akun riil seimbang — Debet ' + fmt(cek.totalDebet) + ' = Kredit ' + fmt(cek.totalKredit) + '</span>'
      : '<div class="tag err" style="display:inline-block;margin-bottom:6px;">✘ Saldo awal akun riil BELUM seimbang — Debet ' + fmt(cek.totalDebet) +
        ' vs Kredit ' + fmt(cek.totalKredit) + ' (selisih ' + fmt(cek.selisih) + '). Tambahkan saldo awal di sisi yang kurang.</div>') +
    '<div class="tablewrap" style="max-height:180px;"><table><thead><tr><th>Kode</th><th>Nama Akun</th><th>Kategori</th><th>Normal</th><th class="num">Saldo Awal</th></tr></thead><tbody>' +
    (rows || '<tr><td colspan="5" class="empty">Tidak ada akun riil bersaldo.</td></tr>') + '</tbody></table></div>';
}
var kodeTouched = false;
var NORMAL_KATEGORI = { 'Aset': 'Debet', 'Kewajiban': 'Kredit', 'Modal': 'Kredit', 'Pendapatan': 'Kredit', 'Beban': 'Debet' };
function suggestKode(){
  if (kodeTouched) return;
  var cat = el('m-kategori').value;
  call('nextKodeCOA', [cat], function(r){ if (!kodeTouched && el('m-kode')) el('m-kode').value = r.kode; });
}
function coaForm(data){
  data = data || {};
  var body =
    '<div class="row"><div><label class="f">Kode Akun</label><input id="m-kode" value="' + esc_(data['Kode']) + '" placeholder="Otomatis berurutan jika dikosongkan"></div>' +
    '<div><label class="f">Nama Akun</label><input id="m-nama" value="' + esc_(data['Nama Akun']) + '"></div></div>' +
    '<div class="row"><div><label class="f">Kategori</label><select id="m-kategori"><option>Aset</option><option>Kewajiban</option><option>Modal</option><option>Pendapatan</option><option>Beban</option></select></div>' +
    '<div><label class="f">Tipe Normal</label><select id="m-normal"><option>Debet</option><option>Kredit</option></select></div></div>' +
    '<div class="row"><div><label class="f">Saldo Awal</label><input id="m-saldo" value="' + esc_(data['Saldo Awal'] || 0) + '"></div>' +
    '<div><label class="f">Keterangan</label><input id="m-ket" value="' + esc_(data['Keterangan']) + '"></div></div>';
  openModal(data['Kode'] ? 'Edit Akun ' + data['Kode'] : 'Tambah Akun Baru', body,
    '<button class="btn btn-ghost" data-act="modal-close">Batal</button><button class="btn btn-primary" data-act="coa-save" data-k="' + esc_(data['Kode']) + '">Simpan</button>');
  if (data['Kategori']){ el('m-kategori').value = data['Kategori']; }
  if (data['Tipe Normal']){ el('m-normal').value = data['Tipe Normal']; }
  kodeTouched = !!data['Kode'];
  el('m-kode').addEventListener('input', function(){ kodeTouched = true; });
  el('m-kategori').addEventListener('change', function(){
    var g = NORMAL_KATEGORI[el('m-kategori').value];
    if (g) el('m-normal').value = g;
    suggestKode();
  });
  if (!data['Kode']){ suggestKode(); }
}

// ---------------- jurnal umum ----------------
function jline(containerId, prefix){
  var div = document.createElement('div');
  div.className = 'jline';
  div.innerHTML = '<input class="j-kode" list="dl-coa" placeholder="Kode akun (mis. 1110)">' +
    '<input class="j-debet" inputmode="numeric" placeholder="Debet">' +
    '<input class="j-kredit" inputmode="numeric" placeholder="Kredit">' +
    '<button type="button" class="btn btn-danger btn-sm" data-act="' + prefix + '-rm">✕</button>';
  el(containerId).appendChild(div);
}
jline('jurnal-lines', 'jln');
jline('adj-lines', 'adj');
function jTotals(containerId, tdId, tkId, infoId){
  var d = 0, k = 0;
  el(containerId).querySelectorAll('.jline').forEach(function(row){
    d += numOnly(row.querySelector('.j-debet').value);
    k += numOnly(row.querySelector('.j-kredit').value);
  });
  el(tdId).textContent = fmt(d);
  el(tkId).textContent = fmt(k);
  var info = el(infoId);
  info.textContent = (Math.abs(d - k) < 1) ? '✔ Seimbang' : '✘ Belum seimbang (selisih ' + fmt(Math.abs(d - k)) + ')';
  info.className = Math.abs(d - k) < 1 ? 'tag ok' : 'tag err';
}
el('jurnal-lines').addEventListener('input', function(){ jTotals('jurnal-lines','j-totd','j-totk','j-balance-info'); });
el('adj-lines').addEventListener('input', function(){ jTotals('adj-lines','a-totd','a-totk','a-info'); });

function collectLines(containerId){
  var lines = [];
  el(containerId).querySelectorAll('.jline').forEach(function(row){
    var kode = row.querySelector('.j-kode').value.trim();
    var d = numOnly(row.querySelector('.j-debet').value);
    var k = numOnly(row.querySelector('.j-kredit').value);
    if (kode || d || k) lines.push({ kode: kode, debet: d, kredit: k });
  });
  return lines;
}
function resetJurnalForm(){
  el('form-jurnal').reset();
  el('jurnal-lines').innerHTML = '';
  jline('jurnal-lines','jln');
  jTotals('jurnal-lines','j-totd','j-totk','j-balance-info');
  S.fixNo = '';
  el('j-fixinfo').style.display = 'none';
  el('j-cancelfix').style.display = 'none';
  el('j-submit').textContent = '📝 Posting Jurnal';
}
// Mode koreksi: muat ulang satu NoJurnal ke form agar disejajarkan Dr = Cr lalu disimpan ulang
function openJurnalFix(no){
  call('getJurnalDetail', [no], function(d){
    if (!d){ toast('Jurnal ' + no + ' tidak ditemukan.','err'); return; }
    S.fixNo = no;
    el('j-tanggal').value = toISO(d.tanggal);
    el('f-jenisjurnal').value = d.jenis || 'Umum';
    el('j-ref').value = d.ref || '';
    el('j-deskripsi').value = d.deskripsi || '';
    el('jurnal-lines').innerHTML = '';
    (d.lines.length ? d.lines : [{ kode:'', debet:0, kredit:0 }]).forEach(function(l){
      jline('jurnal-lines','jln');
      var row = el('jurnal-lines').lastElementChild;
      row.querySelector('.j-kode').value = l.kode || '';
      row.querySelector('.j-debet').value = l.debet ? l.debet : '';
      row.querySelector('.j-kredit').value = l.kredit ? l.kredit : '';
    });
    jTotals('jurnal-lines','j-totd','j-totk','j-balance-info');
    el('j-fixinfo').style.display = 'inline-block';
    el('j-fixinfo').textContent = 'Mengoreksi ' + no + ' — Dr ' + fmt(d.debet) + ' vs Cr ' + fmt(d.kredit) + '. Lengkapi pasangan akun sampai Total Debet = Total Kredit, lalu Simpan Koreksi.';
    el('j-cancelfix').style.display = 'inline-block';
    el('j-submit').textContent = '💾 Simpan Koreksi (Dr = Cr)';
    switchPanel('jurnal');
  });
}
function cancelJurnalFix(){ resetJurnalForm(); toast('Mode koreksi dibatalkan.','warn'); }

el('form-jurnal').addEventListener('submit', function(e){
  e.preventDefault();
  var lines = collectLines('jurnal-lines');
  if (!lines.length){ toast('Isi minimal satu baris akun sebelum menyimpan.','err'); return; }
  var sd = 0, sk = 0;
  lines.forEach(function(l){ sd += l.debet; sk += l.kredit; });
  if (Math.abs(sd - sk) > 1){
    toast('Jurnal belum balance: Debet ' + fmt(sd) + ' vs Kredit ' + fmt(sk) + ' (selisih ' + fmt(Math.abs(sd - sk)) + '). Lengkapi pasangan akun sebelum simpan.', 'err');
    return;
  }
  var payload = {
    header: { tanggal: toID(el('j-tanggal').value), jenis: el('f-jenisjurnal').value, ref: el('j-ref').value, deskripsi: el('j-deskripsi').value },
    lines: lines
  };
  if (S.fixNo){
    call('updateJurnal', [S.fixNo, payload], function(r){
      toast(r.message, r.ok ? 'ok' : 'err');
      if (r.ok){ resetJurnalForm(); loadJurnal(); }
    });
    return;
  }
  call('saveJurnal', [payload], function(r){
    toast(r.message, r.ok ? 'ok' : 'err');
    if (r.ok){ resetJurnalForm(); loadJurnal(); }
  });
});
function loadJrBad(){ call('getJurnalTidakBalance', [], renderJrBad); }
function renderJrBad(d){
  var elb = el('jr-bad'); if (!elb) return;
  if (!d || !d.rows.length){
    elb.innerHTML = '<span class="tag ok">✔ Semua jurnal terposting berpasangan (Total Debet = Total Kredit).</span>';
    return;
  }
  var rows = d.rows.map(function(b){
    return '<tr><td>' + b.nojurnal + '</td><td>' + b.tanggal + '</td><td>' + esc_(b.deskripsi) +
      '</td><td class="num">' + fmt(b.debet) + '</td><td class="num">' + fmt(b.kredit) + '</td><td class="num">' + fmt(b.selisih) +
      '</td><td><button class="btn btn-primary btn-sm" data-act="jr-fix" data-k="' + b.nojurnal + '" data-admin="1">✎ Perbaiki</button></td></tr>';
  }).join('');
  elb.innerHTML =
    '<div class="tag err" style="display:inline-block;margin-bottom:6px;">✘ ' + d.jumlah + ' jurnal TIDAK seimbang — klik tombol <b>✎ Perbaiki</b>, lengkapi pasangan akun sampai Total Debet = Total Kredit, lalu Simpan Koreksi:</div>' +
    '<div class="tablewrap"><table><thead><tr><th>NoJurnal</th><th>Tanggal</th><th>Deskripsi</th><th class="num">Debet</th><th class="num">Kredit</th><th class="num">Selisih</th><th>Aksi</th></tr></thead><tbody>' +
    rows + '</tbody></table></div>';
}
LOADERS.jurnal = function(){ loadJurnal(); };
function loadJurnal(){
  var p = S.pg.jurnal;
  call('getJurnal', [p.lim, p.off, p.q], function(d){
    var totD = d.totalDebet || 0, totK = d.totalKredit || 0;
    el('jurnal-info').textContent = 'Total ' + d.total + ' baris | hal ' + (Math.floor(d.off / d.lim) + 1) +
      ' | Total Debet ' + fmt(totD) + ' vs Kredit ' + fmt(totK) + (Math.abs(totD - totK) < 1 ? ' ✔' : ' ✘');
    var tb = el('tbl-jurnal').querySelector('tbody');
    var rowsHtml = d.rows.length ? d.rows.map(function(r){
      return '<tr><td>' + r['NoJurnal'] + '</td><td>' + r['Tanggal'] + '</td><td>' + r['Jenis'] + '</td><td>' + esc_(r['Ref']) +
        '</td><td>' + esc_(r['Deskripsi']) + '</td><td>' + r['Kode Akun'] + ' ' + esc_(r['Nama Akun']) + '</td><td class="num">' + fmt(r['Debet']) +
        '</td><td class="num">' + fmt(r['Kredit']) + '</td><td><span class="tag ok">' + r['Status'] + '</span></td><td>' +
        '<button class="btn btn-ghost btn-sm" data-act="jr-fix" data-k="' + r['NoJurnal'] + '" data-admin="1" title="Koreksi jurnal">✎ Koreksi</button> ' +
        '<button class="btn btn-danger btn-sm" data-act="jurnal-del" data-k="' + r['NoJurnal'] + '" data-admin="1">Hapus</button></td></tr>';
    }).join('') : '<tr><td colspan="10" class="empty">Belum ada jurnal.</td></tr>';
    var totalRow = '<tr style="font-weight:800;background:var(--blue-50)"><td colspan="6">TOTAL nilai Jurnal Umum (seluruh ' + d.total + ' baris' + (p.q ? ', sesuai carian' : '') + ')</td>' +
      '<td class="num">' + fmt(totD) + '</td><td class="num">' + fmt(totK) + '</td><td colspan="2"></td></tr>';
    tb.innerHTML = rowsHtml + totalRow;
    loadJrBad();
  });
}

// ---------------- kas bank ----------------
LOADERS.kasbank = function(){ loadKas(); };
function loadKas(){
  var p = S.pg.kas;
  call('getKasBank', [p.lim, p.off, p.q], function(d){
    el('kas-info').textContent = 'Total ' + d.total + ' baris';
    var tb = el('tbl-kas').querySelector('tbody');
    if (!d.rows.length){ tb.innerHTML = '<tr><td colspan="9" class="empty">Belum ada transaksi kas/bank.</td></tr>'; return; }
    tb.innerHTML = d.rows.map(function(r){
      return '<tr><td>' + r['NoTrans'] + '</td><td>' + r['Tanggal'] + '</td><td><span class="tag blue">' + r['Jenis'] + '</span></td><td>' + esc_(r['Rekening']) +
      '</td><td>' + r['Akun Lawan'] + '</td><td>' + esc_(r['Deskripsi']) + '</td><td class="num">' + fmt(r['Debet']) + '</td><td class="num">' + fmt(r['Kredit']) +
      '</td><td><button class="btn btn-danger btn-sm" data-act="kas-del" data-k="' + r['NoTrans'] + '" data-admin="1">Hapus</button></td></tr>';
    }).join('');
  });
}
el('form-kas').addEventListener('submit', function(e){
  e.preventDefault();
  call('saveKasBank', [{ tanggal: toID(el('k-tanggal').value), jenis: el('k-jenis').value, rekening: el('k-rekening').value,
    akunLawan: el('k-akun').value, deskripsi: el('k-deskripsi').value, debet: numOnly(el('k-debet').value),
    kredit: numOnly(el('k-kredit').value), ref: el('k-ref').value }], function(r){ toast(r.message, 'ok'); el('form-kas').reset(); loadKas(); });
});

// ---------------- rekonsiliasi ----------------
LOADERS.rekonsiliasi = function(){ loadRek(); };
function loadRek(){
  call('getRekonsiliasi', [], function(rows){
    var tb = el('tbl-rek').querySelector('tbody');
    if (!rows.length){ tb.innerHTML = '<tr><td colspan="9" class="empty">Belum ada data rekonsiliasi.</td></tr>'; return; }
    tb.innerHTML = rows.map(function(r){
      var tag = r['Status'] === 'Selaras' ? 'ok' : 'err';
      return '<tr><td>' + r['NoRek'] + '</td><td>' + r['Tanggal'] + '</td><td>' + esc_(r['Rekening']) + '</td><td class="num">' + fmt(r['Saldo Buku']) +
      '</td><td class="num">' + fmt(r['Saldo Bank']) + '</td><td class="num">' + fmt(r['Selisih']) + '</td><td>' + esc_(r['Keterangan']) +
      '</td><td><span class="tag ' + tag + '">' + r['Status'] + '</span></td><td><button class="btn btn-danger btn-sm" data-act="rek-del" data-k="' + r['NoRek'] + '" data-admin="1">Hapus</button></td></tr>';
    }).join('');
  });
}
el('form-rek').addEventListener('submit', function(e){
  e.preventDefault();
  call('saveRekonsiliasi', [{ tanggal: toID(el('r-tanggal').value), rekening: el('r-rekening').value, saldoBuku: numOnly(el('r-buku').value),
    saldoBank: numOnly(el('r-bank').value), keterangan: el('r-ket').value }], function(r){ toast(r.message, 'ok'); el('form-rek').reset(); loadRek(); });
});

// ---------------- piutang (Sales -> AR -> GL) ----------------
LOADERS.piutang = function(){ loadAR(); };
function loadAR(){
  call('getPiutang', [], function(rows){
    var tb = el('tbl-ar').querySelector('tbody');
    if (!rows.length){ tb.innerHTML = '<tr><td colspan="10" class="empty">Belum ada piutang.</td></tr>'; return; }
    tb.innerHTML = rows.map(function(r){
      var cls = r['Status'] === 'Lunas' ? 'ok' : (r['Status'] === 'Jatuh Tempo' ? 'err' : 'warn');
      return '<tr><td>' + r['NoInvoice'] + '</td><td>' + esc_(r['Pelanggan']) + '</td><td>' + r['Tanggal Faktur'] + '</td><td>' + r['Jatuh Tempo'] +
      '</td><td class="num">' + fmt(r['Total']) + '</td><td class="num">' + fmt(r['Terbayar']) + '</td><td class="num">' + fmt(r['Sisa']) +
      '</td><td>' + (r['Umur Hari'] || 0) + ' hr</td><td><span class="tag ' + cls + '">' + r['Status'] + '</span></td><td>' +
      (r['Sisa'] > 0 ? '<button class="btn btn-primary btn-sm" data-act="ar-pay" data-k="' + r['NoInvoice'] + '">Bayar</button> ' : '') +
      '<button class="btn btn-danger btn-sm" data-act="ar-del" data-k="' + r['NoInvoice'] + '" data-admin="1">Hapus</button></td></tr>';
    }).join('');
  });
}
el('form-ar').addEventListener('submit', function(e){
  e.preventDefault();
  call('savePiutang', [{ pelanggan: el('ar-pelanggan').value, tanggal: toID(el('ar-tanggal').value), jatuhTempo: toID(el('ar-jatuh').value),
    total: numOnly(el('ar-total').value), terbayar: numOnly(el('ar-bayar').value), deskripsi: el('ar-deskripsi').value }],
    function(r){ toast(r.message, 'ok'); el('form-ar').reset(); el('ar-bayar').value = 0; loadAR(); });
});
function payModal(title, no, backend){
  modalState.no = no;
  openModal(title + ' - ' + no,
    '<label class="f">Jumlah Pembayaran</label><input id="pay-amount" inputmode="numeric" placeholder="0">',
    '<button class="btn btn-ghost" data-act="modal-close">Batal</button><button class="btn btn-primary" data-act="pay-confirm" data-bk="' + backend + '">Proses Pembayaran</button>');
}

// ---------------- utang (Purchases -> AP -> GL) ----------------
LOADERS.utang = function(){ loadAP(); };
function loadAP(){
  call('getUtang', [], function(rows){
    var tb = el('tbl-ap').querySelector('tbody');
    if (!rows.length){ tb.innerHTML = '<tr><td colspan="9" class="empty">Belum ada utang.</td></tr>'; return; }
    tb.innerHTML = rows.map(function(r){
      var cls = r['Status'] === 'Lunas' ? 'ok' : (r['Status'] === 'Jatuh Tempo' ? 'err' : 'warn');
      return '<tr><td>' + r['NoTagihan'] + '</td><td>' + esc_(r['Supplier']) + '</td><td>' + r['Tanggal'] + '</td><td>' + r['Jatuh Tempo'] +
      '</td><td class="num">' + fmt(r['Total']) + '</td><td class="num">' + fmt(r['Dibayar']) + '</td><td class="num">' + fmt(r['Sisa']) +
      '</td><td><span class="tag ' + cls + '">' + r['Status'] + '</span></td><td>' +
      (r['Sisa'] > 0 ? '<button class="btn btn-primary btn-sm" data-act="ap-pay" data-k="' + r['NoTagihan'] + '">Bayar</button> ' : '') +
      '<button class="btn btn-danger btn-sm" data-act="ap-del" data-k="' + r['NoTagihan'] + '" data-admin="1">Hapus</button></td></tr>';
    }).join('');
  });
}
el('form-ap').addEventListener('submit', function(e){
  e.preventDefault();
  call('saveUtang', [{ supplier: el('ap-supplier').value, tanggal: toID(el('ap-tanggal').value), jatuhTempo: toID(el('ap-jatuh').value),
    total: numOnly(el('ap-total').value), dibayar: numOnly(el('ap-bayar').value), akunLawan: el('ap-lawan').value || '5200', deskripsi: el('ap-deskripsi').value }],
    function(r){ toast(r.message, 'ok'); el('form-ap').reset(); el('ap-bayar').value = 0; loadAP(); });
});

// ---------------- faktur ----------------
LOADERS.faktur = function(){ loadFak(); };
el('fak-sub').addEventListener('input', function(){
  var sub = numOnly(el('fak-sub').value);
  el('fak-ppn').value = fmt(Math.round(sub * 11 / 100));
  el('fak-total').value = fmt(sub + Math.round(sub * 11 / 100));
});
function loadFak(){
  call('getFaktur', [], function(rows){
    var tb = el('tbl-fak').querySelector('tbody');
    if (!rows.length){ tb.innerHTML = '<tr><td colspan="10" class="empty">Belum ada faktur.</td></tr>'; return; }
    tb.innerHTML = rows.map(function(r){
      var cls = r['Status Bayar'] === 'Lunas' ? 'ok' : (r['Status Bayar'] === 'Proforma' ? 'blue' : 'warn');
      return '<tr><td>' + r['NoFaktur'] + '</td><td>' + r['Tipe'] + '</td><td>' + esc_(r['Pelanggan']) + '</td><td>' + r['Tanggal'] + '</td><td>' + r['Jatuh Tempo'] +
      '</td><td class="num">' + fmt(r['Subtotal']) + '</td><td class="num">' + fmt(r['PPN']) + '</td><td class="num">' + fmt(r['Total']) +
      '</td><td><span class="tag ' + cls + '">' + r['Status Bayar'] + '</span></td><td>' +
      (r['Status Bayar'] !== 'Lunas' && r['Tipe'] !== 'Proforma' ? '<button class="btn btn-yellow btn-sm" data-act="fak-lunas" data-k="' + r['NoFaktur'] + '">Tandai Lunas</button> ' : '') +
      '<button class="btn btn-danger btn-sm" data-act="fak-del" data-k="' + r['NoFaktur'] + '" data-admin="1">Hapus</button></td></tr>';
    }).join('');
  });
}
el('form-fak').addEventListener('submit', function(e){
  e.preventDefault();
  call('saveFaktur', [{ tipe: el('fak-tipe').value, pelanggan: el('fak-pelanggan').value, tanggal: toID(el('fak-tanggal').value),
    jatuhTempo: toID(el('fak-jatuh').value), subtotal: numOnly(el('fak-sub').value), deskripsi: el('fak-deskripsi').value }],
    function(r){ toast(r.message, 'ok'); el('form-fak').reset(); el('fak-ppn').value=''; el('fak-total').value=''; loadFak(); });
});

// ---------------- buku besar ----------------
LOADERS.bukubesar = function(){ renderCOA(''); };
function loadGB(){
  if (!el('gb-kode').value.trim()){ toast('Isi / pilih kode akun dulu (mis. 1110, 1200, 4100).', 'warn'); return; }
  call('getBukuBesar', [el('gb-kode').value.trim(), el('gb-periode').value], function(d){
    // Akun Laba Rugi (4xxx/5xxx) tidak punya saldo awal: saldo akhir = mutasi netto.
    var nominalGb = isNominalAkun_(d);
    var normalGb = normalAkun_(d);
    var awalGb = nominalGb ? 0 : (Number(d.saldoAwal) || 0);
    var tdGb = Number(d.totalDebet) || 0, tkGb = Number(d.totalKredit) || 0;
    var akhirGb = nominalGb
      ? (normalGb === 'Debet' ? tdGb - tkGb : tkGb - tdGb)
      : (Number(d.saldoAkhir) || 0);
    el('gb-summary').innerHTML = '<div class="report-summary">' +
      kv('Akun', d.kode + ' - ' + esc_(d.nama)) + kv('Kategori / Normal', d.kategori + ' / ' + d.normal) +
      kv('Saldo Awal', fmt(awalGb) + (nominalGb ? ' (nominal: 0)' : '')) + kv('Total Debet Mutasi', fmt(tdGb)) +
      kv('Total Kredit Mutasi', fmt(tkGb)) + kv('Saldo Akhir', fmt(akhirGb), true) + '</div>';
    var tb = el('tbl-gb').querySelector('tbody');
    if (!d.lines.length){ tb.innerHTML = '<tr><td colspan="6" class="empty">Tidak ada mutasi pada akun/periode ini.</td></tr>'; return; }
    tb.innerHTML = d.lines.map(function(r){
      return '<tr><td>' + r.no + '</td><td>' + r.tanggal + '</td><td>' + esc_(r.ref) + '</td><td>' + esc_(r.deskripsi) +
      '</td><td class="num">' + fmt(r.debet) + '</td><td class="num">' + fmt(r.kredit) + '</td></tr>';
    }).join('');
  });
}
function kv(k, v, yellow){ return '<div class="kv' + (yellow ? ' stat yellow' : '') + '"><div class="k">' + k + '</div><div class="v">' + v + '</div></div>'; }

// ---------------- Aturan saldo akun Laba Rugi (akun nominal) ----------------
// Kepala akun 4 = Pendapatan, 5 = Beban: Saldo Awal SELALU 0 setiap periode
// (akun nominal ditutup setiap akhir periode). Saldo akhir = mutasi netto periode
// berjalan saja, TIDAK menambah saldo awal. Akun riil 1 Aset / 2 Kewajiban /
// 3 Modal tetap memakai saldo awal dari COA / saldo akhir periode lalu.
function isNominalAkun_(r){
  var h = String((r && r.kode) || '').charAt(0);
  return h === '4' || h === '5' ||
    (!!r && (r.kategori === 'Pendapatan' || r.kategori === 'Beban'));
}
function normalAkun_(r){
  if (r && r.normal) return r.normal;
  if (r && r.kategori === 'Pendapatan') return 'Kredit';
  if (r && r.kategori === 'Beban') return 'Debet';
  var h = String((r && r.kode) || '').charAt(0);
  return (h === '2' || h === '3' || h === '4') ? 'Kredit' : 'Debet';
}
// Cek keseimbangan saldo awal hanya untuk akun riil; akun Laba Rugi diabaikan.
function openingCheck_(op){
  var items = (op && op.items) || [];
  var td = 0, tk = 0;
  items.forEach(function(i){
    if (isNominalAkun_(i)) return;
    var s = Number(i.saldo) || 0;
    if (i.normal === 'Kredit') tk += s; else td += s;
  });
  return { balanced: Math.abs(td - tk) < 1, totalDebet: td, totalKredit: tk, selisih: Math.abs(td - tk) };
}

// ---------------- neraca saldo ----------------
LOADERS.neracasaldo = function(){ loadTB(); loadAnalisis(); };
function loadTB(){
  call('getNeracaSaldo', [el('tb-periode').value], function(d){
    // Saldo awal hanya untuk akun riil; akun Laba Rugi (4xxx/5xxx) dipaksa 0.
    var op = openingCheck_(d.opening || { items: [] });
    var badJ = d.badJournals || [];
    var parts = [];
    parts.push(d.totalsBalanced ? 'postingan D=' + fmt(d.totalDebet) + ' = K=' + fmt(d.totalKredit)
      : 'postingan D=' + fmt(d.totalDebet) + ' != K=' + fmt(d.totalKredit));
    parts.push(op.balanced ? 'saldo awal OK' : 'saldo awal belum seimbang (selisih ' + fmt(op.selisih) + ')');
    parts.push(badJ.length ? badJ.length + ' jurnal belum balance' : 'semua jurnal balance');
    el('tb-badge').innerHTML = d.balanced
      ? '<span class="tag ok">✔ SEIMBANG — ' + parts.join(' · ') + '</span>'
      : '<span class="tag err">✘ BELUM SEIMBANG — ' + parts.join(' · ') + '</span>';

    var badHtml = '';
    if (badJ.length){
      var rows = badJ.map(function(b){
        return '<tr><td>' + b.nojurnal + '</td><td>' + b.tanggal + '</td><td>' + esc_(b.deskripsi) +
          '</td><td class="num">' + fmt(b.debet) + '</td><td class="num">' + fmt(b.kredit) + '</td><td class="num">' + fmt(b.selisih) + '</td></tr>';
      }).join('');
      badHtml += '<div class="tag err" style="display:inline-block;margin-bottom:6px;">NoJurnal yang belum balance (menu Jurnal Umum):</div>' +
        '<div class="tablewrap" style="margin-bottom:8px;"><table><thead><tr><th>NoJurnal</th><th>Tanggal</th><th>Deskripsi</th><th class="num">Debet</th><th class="num">Kredit</th><th class="num">Selisih</th></tr></thead><tbody>' +
        rows + '</tbody></table></div>';
    }
    if (!op.balanced){
      badHtml += '<div class="tag err" style="display:inline-block;">Saldo awal COA belum seimbang: Debet ' + fmt(op.totalDebet) +
        ' vs Kredit ' + fmt(op.totalKredit) + ' (selisih ' + fmt(op.selisih) + ') — lengkapi di menu Setup > Chart of Account.</div>';
    }
    el('tb-bad').innerHTML = badHtml;

    var tb = el('tbl-tb').querySelector('tbody');
    // Normalisasi aturan akuntansi: akun Laba Rugi (4xxx Pendapatan, 5xxx Beban)
    // Saldo Awal = 0; Saldo Akhir = mutasi netto periode berjalan saja.
    var awalNet = 0, mutDr = 0, mutCr = 0, akhirNet = 0;
    var rowsHtml = (d.rows || []).map(function(r){
      var nominal = isNominalAkun_(r);
      var normal = normalAkun_(r);
      var awal = nominal ? 0 : (Number(r.saldoAwal) || 0);
      var dr = Number(r.debet) || 0;
      var cr = Number(r.kredit) || 0;
      var akhir = nominal
        ? (normal === 'Debet' ? dr - cr : cr - dr)
        : (normal === 'Debet' ? awal + dr - cr : awal + cr - dr);
      awalNet += (normal === 'Debet' ? awal : -awal);
      mutDr += dr; mutCr += cr;
      akhirNet += (normal === 'Debet' ? akhir : -akhir);
      var tagBaru = r.baru ? ' <span class="tag warn" title="Akun dipakai jurnal tapi belum ada di Chart of Account">belum di COA</span>' : '';
      var tagNom = nominal ? ' <span class="tag blue" title="Akun Laba Rugi (nominal): saldo awal selalu 0, saldo akhir = mutasi periode ini">Laba Rugi</span>' : '';
      return '<tr><td>' + r.kode + '</td><td>' + esc_(r.nama) + tagBaru + tagNom + '</td>' +
      '<td class="num">' + fmt(awal) + '</td>' +
      '<td class="num">' + fmt(dr) + '</td><td class="num">' + fmt(cr) + '</td>' +
      '<td class="num">' + fmt(akhir) + '</td></tr>';
    }).join('');
    tb.innerHTML = rowsHtml +
    '<tr style="font-weight:800;background:var(--blue-50)"><td colspan="2">TOTAL</td>' +
    '<td class="num">' + fmt(awalNet) + '</td>' +
    '<td class="num">' + fmt(mutDr) + '</td><td class="num">' + fmt(mutCr) + '</td>' +
    '<td class="num">' + fmt(akhirNet) + '</td></tr>';
  });
}
// 🧭 Analisa otomatis penyebab Neraca Saldo tidak balance
function loadAnalisis(){
  call('getAnalisisSelisih', [el('tb-periode').value], function(d){
    var box = el('tb-analysis');
    if (!box) return;
    if (d.balanced){ box.innerHTML = '<span class="tag ok">✔ Total Debet = Kredit pada periode ini — tidak ada selisih.</span>'; return; }
    var html = '<div class="tag err" style="display:inline-block;margin-bottom:8px;">✘ SELISIH ' + fmt(d.selisih) + ' — Debet ' + fmt(d.totalDebet) + ' / Kredit ' + fmt(d.totalKredit) + ' (periode ' + d.periode + ')</div>';
    html += '<div class="report-summary">' + d.saran.map(function(s){
      return '<div class="kv"><div class="k">Petunjuk</div><div class="v" style="font-size:13px;line-height:1.5">' + esc_(s) + '</div></div>';
    }).join('') + '</div>';
    if (d.jurnalBad.length){
      html += '<div class="tablewrap" style="margin-bottom:10px;"><table><thead><tr><th>NoJurnal</th><th>Tanggal</th><th>Ref</th><th>Deskripsi</th><th class="num">Debet</th><th class="num">Kredit</th><th class="num">Selisih</th><th>Kaki Akun (D/K)</th><th>Aksi</th></tr></thead><tbody>';
      d.jurnalBad.forEach(function(g){
        var kaki = g.lines.map(function(l){
          var side = l.debet ? 'D ' + fmt(l.debet) : 'K ' + fmt(l.kredit);
          return esc_(l.kode) + ' ' + esc_(l.nama) + ' — ' + side;
        }).join('<br>');
        html += '<tr><td>' + esc_(g.nojurnal) + '</td><td>' + g.tanggal + '</td><td>' + esc_(g.ref) + '</td><td>' + esc_(g.deskripsi) +
          '</td><td class="num">' + fmt(g.debet) + '</td><td class="num">' + fmt(g.kredit) + '</td><td class="num">' + fmt(g.selisih) +
          '</td><td style="font-size:12px;white-space:normal;min-width:220px">' + kaki +
          '</td><td><button class="btn btn-ghost btn-sm" data-act="analytic-open" data-k="' + esc_(g.nojurnal) + '">Buka di Jurnal</button></td></tr>';
      });
      html += '</tbody></table></div>';
    } else {
      html += '<div class="tag warn" style="display:inline-block;margin-bottom:8px;">Tidak ada NoJurnal yang berdiri sendiri tidak balance. Cek baris tanpa nomor jurnal, kaki yang hilang, dan tabel akun sisi berlawanan di bawah.</div>';
    }
    if (d.akunWarn.length){
      html += '<div class="tablewrap"><table><thead><tr><th>Kode</th><th>Nama Akun</th><th>Normal</th><th class="num">Debet</th><th class="num">Kredit</th><th>Aksi</th></tr></thead><tbody>';
      d.akunWarn.forEach(function(a){
        html += '<tr><td>' + a.kode + '</td><td>' + esc_(a.nama) + '</td><td>' + a.normal +
          '</td><td class="num">' + fmt(a.debet) + '</td><td class="num">' + fmt(a.kredit) +
          '</td><td><button class="btn btn-ghost btn-sm" data-act="analytic-open-kode" data-kode="' + a.kode + '">Telusuri Buku Besar</button></td></tr>';
      });
      html += '</tbody></table></div>';
    }
    box.innerHTML = html;
  });
}

// 🧪 Diagnosa Mutasi: temukan baris persis yang membuat total Dr != Cr
function loadDiag(){
  call('getDiagnosaMutasi', [el('tb-periode').value], function(d){
    var box = el('tb-diag');
    if (!box) return;
    var html = '<div class="tag ' + (d.balanced ? 'ok' : 'err') + '" style="display:inline-block;margin-bottom:8px;">' +
      (d.balanced ? '✔ Total Dr ' + fmt(d.totalDr) + ' = Cr ' + fmt(d.totalCr) + ' (' + d.periode + ')'
        : '✘ Dr ' + fmt(d.totalDr) + ' ≠ Cr ' + fmt(d.totalCr) + ' (selisih ' + fmt(d.selisih) + ' — ' + d.periode + ')') + '</div>';
    if (d.badGroups.length){
      html += '<div class="tag err" style="display:inline-block;margin:0 6px 6px 0;">Grup NoJurnal tidak balance: ' + d.badGroups.length + '</div>' +
      '<div class="tablewrap" style="margin-bottom:10px;"><table><thead><tr><th>NoJurnal</th><th>Tanggal</th><th>Ref</th><th>Deskripsi</th><th class="num">Dr</th><th class="num">Cr</th><th class="num">Selisih</th></tr></thead><tbody>';
      d.badGroups.forEach(function(g){
        html += '<tr><td>' + esc_(g.nojurnal) + '</td><td>' + g.tanggal + '</td><td>' + esc_(g.ref) + '</td><td>' + esc_(g.deskripsi) +
          '</td><td class="num">' + fmt(g.debet) + '</td><td class="num">' + fmt(g.kredit) + '</td><td class="num">' + fmt(g.selisih) + '</td></tr>';
      });
      html += '</tbody></table></div>';
    }
    if (d.anomalies.length){
      html += '<div class="tag warn" style="display:inline-block;margin:0 6px 6px 0;">Baris bermasalah: ' + d.anomalies.length + '</div>' +
      '<div class="tablewrap"><table><thead><tr><th>Masalah</th><th>NoJurnal</th><th>Tanggal</th><th>Ref</th><th>Deskripsi</th><th>Detail perbaikan</th></tr></thead><tbody>';
      d.anomalies.forEach(function(a){
        html += '<tr><td><span class="tag err">' + esc_(a.tipe) + '</span></td><td>' + esc_(a.no) + '</td><td>' + a.tanggal +
          '</td><td>' + esc_(a.ref) + '</td><td>' + esc_(a.deskripsi) + '</td><td style="font-size:12px;white-space:normal;min-width:240px">' + esc_(a.detail) + '</td></tr>';
      });
      html += '</tbody></table></div>';
    } else if (!d.badGroups.length){
      html += '<div class="tag ok" style="display:inline-block;">Tidak ada anomali baris. Selisih kemungkinan berasal dari selisih pembulatan PPN per baris — cek pasangan Dr/Cr di Jurnal Umum satu per satu.</div>';
    }
    box.innerHTML = html;
  });
}

// Checklist tutup buku
function loadChecklist(){
  var periode = currentPeriode_();
  call('getChecklistTutupBuku', [periode], function(c){
    var items = c.items.map(function(it){
      return '<tr><td>' + it.no + '</td><td>' + esc_(it.nama) + '</td><td>' +
        (it.lulus ? '<span class="tag ok">✔ LULUS</span>' : '<span class="tag err">✘ BELUM</span>') +
        '</td><td style="font-size:12px">' + esc_(it.detail) + '</td></tr>';
    }).join('');
    var btn = el('btn-close-do');
    if (btn){
      btn.disabled = !c.lulusSemua;
      btn.classList.toggle('disabled', !c.lulusSemua);
    }
    var lock = el('close-lock-msg');
    if (lock){
      if (c.lulusSemua){
        lock.innerHTML = '<div class="tag ok" style="margin-top:6px">✔ Semua syarat LULUS — tombol Tutup Periode aktif.</div>';
      } else {
        var gagal = c.items.filter(function(x){ return !x.lulus; }).map(function(x){ return '• ' + x.no + '. ' + x.nama; });
        lock.innerHTML = '<div class="tag err" style="margin-top:6px">✘ Tombol Tutup Periode dinonaktifkan sampai item berikut LULUS:<br>' + gagal.join('<br>') + '</div>';
      }
    }
    el('close-checklist').innerHTML =
      (c.lulusSemua
        ? '<div class="tag ok" style="margin-bottom:8px;">✔ SEMUA SYARAT TERPENUHI — periode siap ditutup & diekspor PDF.</div>'
        : '<div class="tag err" style="margin-bottom:8px;">✘ Ada syarat yang belum terpenuhi — perbaiki item ✘ sebelum menutup buku.</div>') +
      '<div class="tablewrap"><table><thead><tr><th>No</th><th>Syarat</th><th>Status</th><th>Detail / Nilai</th></tr></thead><tbody>' +
      items + '</tbody></table></div>';
    loadHist();
  });
}
function loadHist(){
  call('getChecklistHistory', [currentPeriode_()], function(d){
    var tb = el('tbl-checklist-hist').querySelector('tbody');
    if (!d.rows.length){ tb.innerHTML = '<tr><td colspan="7" class="empty">Belum ada arsip checklist. Klik “Simpan Checklist Periode Ini”.</td></tr>'; return; }
    tb.innerHTML = d.rows.map(function(r){
      return '<tr><td>' + r['Periode'] + '</td><td>' + r['Waktu Cek'] + '</td><td>' + r['No Item'] + '</td><td>' + esc_(r['Syarat']) + '</td><td>' +
        (r['Status'] === 'LULUS' ? '<span class="tag ok">LULUS</span>' : '<span class="tag err">BELUM</span>') +
        '</td><td style="font-size:12px">' + esc_(r['Detail']) + '</td><td>' + esc_(r['Sumber']) + '</td></tr>';
    }).join('');
  });
}
function currentPeriode_(){
  var v = (el('close-periode') && el('close-periode').value) || '';
  var p = v.split('|');
  if (p.length === 2) return p[0] + '-' + ('0' + p[1]).slice(-2);
  return el('tb-periode') ? el('tb-periode').value : '';
}

// ---------------- jurnal penyesuaian ----------------
LOADERS.penyesuaian = function(){ loadAdj(); };
function loadAdj(){
  call('getJurnal', [500, 0, ''], function(d){
    var rows = d.rows.filter(function(r){ return r['Jenis'] === 'Penyesuaian'; });
    var tb = el('tbl-adj').querySelector('tbody');
    if (!rows.length){ tb.innerHTML = '<tr><td colspan="7" class="empty">Belum ada jurnal penyesuaian.</td></tr>'; return; }
    tb.innerHTML = rows.map(function(r){
      return '<tr><td>' + r['NoJurnal'] + '</td><td>' + r['Tanggal'] + '</td><td>' + esc_(r['Ref']) + '</td><td>' + esc_(r['Deskripsi']) +
      '</td><td>' + r['Kode Akun'] + '</td><td class="num">' + fmt(r['Debet']) + '</td><td class="num">' + fmt(r['Kredit']) + '</td></tr>';
    }).join('');
  });
}
el('form-adj').addEventListener('submit', function(e){
  e.preventDefault();
  call('saveJurnal', [{ header: { tanggal: toID(el('a-tanggal').value), jenis: 'Penyesuaian', ref: el('a-ref').value,
    deskripsi: el('a-jenis').value }, lines: collectLines('adj-lines') }], function(r){
    toast(r.message, 'ok'); el('form-adj').reset(); el('adj-lines').innerHTML=''; jline('adj-lines','adj');
    jTotals('adj-lines','a-totd','a-totk','a-info'); loadAdj();
  });
});

// ---------------- tutup buku ----------------
LOADERS.tutupbuku = function(){
  call('getDaftarPeriode', [], function(rows){
    el('close-periode').innerHTML = rows.map(function(r){
      return '<option value="' + r['Tahun'] + '|' + r['Bulan'] + '">' + r['Nama Periode'] + ' (' + r['Status'] + ')</option>';
    }).join('');
    loadChecklist();
  });
  loadSync();
};
function loadSync(){
  call('getSinkronisasi', [], function(d){
    var tb = el('tbl-sync').querySelector('tbody');
    tb.innerHTML = d.rows.map(function(r){
      var tag = r.selaras ? '<span class="tag ok">Selaras</span>' : '<span class="tag err">Selisih ' + fmt(r.selisih) + '</span>';
      return '<tr><td>' + esc_(r.nama) + '</td><td class="num">' + fmt(r.kartu) + '</td><td class="num">' + fmt(r.gl) +
      '</td><td class="num">' + fmt(r.selisih) + '</td><td>' + tag + '</td></tr>';
    }).join('');
  });
  var fungsi = {
    'Users': 'Akses pengguna & role Admin/Staf',
    'Profil': 'Identitas usaha, periode buku, PPN & mata uang',
    'COA': 'Chart of Account / daftar akun',
    'JurnalUmum': 'Jurnal double-entry sumber Buku Besar',
    'KasBank': 'Kas masuk, kas keluar, mutasi bank',
    'Rekonsiliasi': 'Pencocokan saldo buku vs laporan bank',
    'Piutang': 'Kartu piutang usaha (AR) + umur',
    'Utang': 'Kartu utang usaha (AP)',
    'Faktur': 'Invoice penjualan & proforma',
    'Periode': 'Daftar periode buku terbuka/tutup',
    'Checklist': 'Arsip checklist tutup buku'
  };
  call('getDaftarSheet', [], function(d){
    var tb = el('tbl-sheets').querySelector('tbody');
    tb.innerHTML = d.rows.map(function(r){
      var tag = r.ada ? '<span class="tag ok">Ada</span>' : '<span class="tag err">BELUM ADA</span>';
      return '<tr><td><b>' + r.sheet + '</b></td><td>' + (fungsi[r.sheet] || '-') + '</td><td>' + tag + '</td></tr>';
    }).join('');
    if (!d.semua) toast('Masih ada sheet yang belum dibuat. Jalankan menu Finance Express > safeInit, lalu deploy ulang.', 'warn');
  });
}
function closeCheck(){
  var parts = el('close-periode').value.split('|');
  call('getNeracaSaldo', [parts[0] + '-' + ('0' + parts[1]).slice(-2)], function(d){
    el('close-status').innerHTML = '<div class="report-summary">' +
      kv('Status Neraca Saldo', d.balanced ? '✔ Seimbang' : '✘ Belum seimbang') +
      kv('Total Debet', fmt(d.totalDebet)) + kv('Total Kredit', fmt(d.totalKredit)) + '</div>' +
      (d.balanced ? '<p style="color:var(--ok);font-size:13px;font-weight:600">Aman untuk ditutup: semua saldo seimbang.</p>'
      : '<p style="color:var(--err);font-size:13px;font-weight:600">Perbaiki jurnal yang belum seimbang sebelum menutup buku.</p>');
  });
}

// ---------------- laporan (format tabel standar; angka diambil dari Neraca Saldo; akun terurut) ----------------
function stdReportHead(title, periode, cols){
  var h = '<div style="margin:2px 0 10px;">' +
    '<div style="font-weight:800;font-size:14px;text-transform:uppercase;letter-spacing:.3px;">' + esc_(title) + '</div>' +
    '<div style="font-size:12.5px;color:var(--muted);">Periode: ' + esc_(periode || '-') + '</div></div>';
  h += '<div class="tablewrap"><table><thead><tr>' + cols.map(function(c){
    return '<th' + (c.num ? ' class="num"' : '') + '>' + c.t + '</th>';
  }).join('') + '</tr></thead><tbody>';
  return h;
}
function stdSec(cols, label){
  return '<tr><td colspan="' + cols + '" style="font-weight:800;background:#f1f5f9;text-transform:uppercase;font-size:12px;">' + esc_(label) + '</td></tr>';
}
function stdAmt3(label, val, strong){
  return '<tr' + (strong ? ' style="font-weight:800;background:var(--blue-50);"' : '') + '><td colspan="2">' + esc_(label) + '</td><td class="num">' + fmt(val) + '</td></tr>';
}
function stdAmt2(label, val, strong){
  return '<tr' + (strong ? ' style="font-weight:800;background:var(--blue-50);"' : '') + '><td>' + esc_(label) + '</td><td class="num">' + fmt(val) + '</td></tr>';
}
function stdAcc3(r){
  return '<tr><td>' + esc_(r.kode) + '</td><td>' + esc_(r.nama) + '</td><td class="num">' + fmt(r.jumlah) + '</td></tr>';
}

LOADERS.labarugi = function(){ loadLR(); };
function loadLR(){
  call('getLabaRugi', [el('lr-periode').value], function(d){
    var h = stdReportHead('Laporan Laba Rugi', d.periode, [{ t:'Kode' },{ t:'Nama Akun' },{ t:'Jumlah', num:1 }]);
    h += stdSec(3, 'Pendapatan');
    h += d.pendapatan.map(stdAcc3).join('');
    h += stdAmt3('Total Pendapatan', d.totalPendapatan, true);
    h += stdSec(3, 'Beban-beban');
    h += d.beban.map(stdAcc3).join('');
    h += stdAmt3('Total Beban', d.totalBeban, true);
    h += stdAmt3(d.labaBersih >= 0 ? 'Laba Bersih' : 'Rugi Bersih', d.labaBersih, true);
    h += '</tbody></table></div>';
    el('lr-report').innerHTML = h;
  });
}
LOADERS.neraca = function(){ loadNR(); };
function loadNR(){
  call('getNeraca', [el('nr-periode').value], function(d){
    el('nr-badge').innerHTML = d.balanced
      ? '<span class="tag ok">✔ TOTAL ASET = TOTAL KEWAJIBAN + EKUITAS (' + fmt(d.totalAset) + ')</span>'
      : '<span class="tag warn">Selisih ' + fmt(Math.abs(d.selisih || 0)) + ' — pastikan Neraca Saldo seimbang lebih dulu</span>';
    var h = stdReportHead('Neraca (Laporan Posisi Keuangan)', d.periode, [{ t:'Kode' },{ t:'Nama Akun' },{ t:'Saldo Akhir', num:1 }]);
    h += stdSec(3, 'Aset');
    h += d.aset.map(stdAcc3).join('');
    h += stdAmt3('Total Aset', d.totalAset, true);
    h += stdSec(3, 'Liabilitas (Kewajiban)');
    h += d.liab.map(stdAcc3).join('');
    h += stdAmt3('Total Liabilitas', d.totalLiabilitas);
    h += stdSec(3, 'Ekuitas (Modal)');
    h += d.modal.map(stdAcc3).join('');
    h += stdAmt3('Total Ekuitas', d.totalEkuitas);
    h += stdAmt3('Total Liabilitas + Ekuitas', d.totalLiabilitas + d.totalEkuitas, true);
    h += '</tbody></table></div>';
    el('nr-report').innerHTML = h;
  });
}
LOADERS.aruskas = function(){ loadCF(); };
function loadCF(){
  // Arus Kas dibangun dari mutasi sheet Kas & Bank, dipetakan ke Operasi/Investasi/Pendanaan.
  call('getArusKasBank', [el('cf-periode').value], function(d){
    var h = stdReportHead('Laporan Arus Kas', d.periode, [{ t:'Keterangan' },{ t:'Jumlah', num:1 }]);
    h += stdSec(2, 'Arus Kas dari Aktivitas Operasi');
    h += d.operasiRows.map(function(r){ return '<tr><td>' + esc_(r.nama) + '</td><td class="num">' + fmt(r.jumlah) + '</td></tr>'; }).join('');
    h += stdAmt2('Kas Bersih Operasi', d.operasi, true);
    h += stdSec(2, 'Arus Kas dari Aktivitas Investasi');
    h += d.investasiRows.map(function(r){ return '<tr><td>' + esc_(r.nama) + '</td><td class="num">' + fmt(r.jumlah) + '</td></tr>'; }).join('');
    h += stdAmt2('Kas Bersih Investasi', d.investasi, true);
    h += stdSec(2, 'Arus Kas dari Aktivitas Pendanaan');
    h += d.pendanaanRows.map(function(r){ return '<tr><td>' + esc_(r.nama) + '</td><td class="num">' + fmt(r.jumlah) + '</td></tr>'; }).join('');
    h += stdAmt2('Kas Bersih Pendanaan', d.pendanaan, true);
    h += stdAmt2('Kas Awal Periode', d.kasAwal);
    h += stdAmt2('Kenaikan (Penurunan) Kas Bersih', d.kasBersih);
    h += stdAmt2('Kas Akhir Periode', d.kasAkhir, true);
    if (d.detailKas.length){
      h += stdSec(2, 'Rekening Kas / Bank Penyusun');
      h += d.detailKas.map(function(r){ return '<tr><td>' + esc_(r.kode) + ' ' + esc_(r.nama) + '</td><td class="num">' + fmt(r.jumlah) + '</td></tr>'; }).join('');
    }
    h += '</tbody></table></div>';
    el('cf-report').innerHTML = h;
  });
}
LOADERS.ekuitas = function(){ loadEQ(); };
function loadEQ(){
  call('getPerubahanEkuitas', [el('eq-periode').value], function(d){
    el('tbl-eq').querySelector('tbody').innerHTML =
      '<tr><td>Modal Awal</td><td class="num">' + fmt(d.modalAwal) + '</td></tr>' +
      '<tr><td>Tambahan Modal</td><td class="num">' + fmt(d.tambahanModal) + '</td></tr>' +
      '<tr><td>Laba Berjalan Periode Ini</td><td class="num">' + fmt(d.labaBerjalan) + '</td></tr>' +
      '<tr><td>Prive Pemilik</td><td class="num">(' + fmt(d.prive) + ')</td></tr>' +
      '<tr style="font-weight:800;background:var(--yellow-100)"><td>Modal Akhir</td><td class="num">' + fmt(d.modalAkhir) + '</td></tr>';
  });
}
LOADERS.calk = function(){ loadCL(); };
function loadCL(){
  call('getCaLK', [el('cl-periode').value], function(d){
    el('calk-list').innerHTML = d.lines.map(function(line){ return '<li>' + esc_(line) + '</li>'; }).join('');
  });
}

// ---------------- modul perpajakan ----------------
// 1) Ekualisasi PPh Badan: Komersial dari Laba Rugi; kolom koreksi dapat diedit lalu disimpan.
LOADERS.pphbadan = function(){ loadFB(); };
function loadFB(){
  call('getPPhBadan', [el('fb-periode').value], function(d){
    el('fb-summary').innerHTML =
      kv('Laba Komersial (Laba Rugi)', fmt(d.labaKomersial)) +
      kv('Total Koreksi Positif', fmt(d.koreksiPlus)) +
      kv('Total Koreksi Negatif', fmt(d.koreksiMinus)) +
      kv('Laba Fiskal (Koreksi PPh Badan)', fmt(d.labaFiskal), true);
    var h = '';
    d.rows.forEach(function(r){
      var canon = r.canonical || '';
      h += '<tr data-canonical="' + canon + '">' +
        '<td><input class="f-inp f-ket" value="' + esc_(r.keterangan) + '"' + (canon ? ' readonly' : '') + '></td>' +
        '<td class="num"><input class="f-inp f-kom numonly" value="' + fmt(r.komersial) + '" readonly></td>' +
        '<td class="num"><input class="f-inp f-plus numonly" value="' + (r.plus ? fmt(r.plus) : '') + '"></td>' +
        '<td class="num"><input class="f-inp f-minus numonly" value="' + (r.minus ? fmt(r.minus) : '') + '"></td>' +
        '<td class="num f-fiskal">' + fmt(r.fiskal) + '</td>' +
        '<td><input class="f-inp f-final" value="' + esc_(r.final) + '" placeholder="A"></td>' +
        '<td><input class="f-inp f-nonfinal" value="' + esc_(r.nonfinal) + '" placeholder="B"></td>' +
        '<td><input class="f-inp f-cat" value="' + esc_(r.catatan) + '"></td></tr>';
    });
    h += '<tr data-canonical="">' +
      '<td><input class="f-inp f-ket" placeholder="Koreksi baru, mis. Denda/sanksi pajak, biaya hobi, hiburan"></td>' +
      '<td class="num"><input class="f-inp f-kom numonly" placeholder="0"></td>' +
      '<td class="num"><input class="f-inp f-plus numonly" placeholder="0"></td>' +
      '<td class="num"><input class="f-inp f-minus numonly" placeholder="0"></td>' +
      '<td class="num f-fiskal">–</td>' +
      '<td><input class="f-inp f-final"></td><td><input class="f-inp f-nonfinal"></td><td><input class="f-inp f-cat"></td></tr>';
    el('tbl-fiskal').querySelector('tbody').innerHTML = h;
  });
}
function fbCollect(){
  var out = [];
  el('tbl-fiskal').querySelectorAll('tbody tr').forEach(function(tr){
    var canon = tr.getAttribute('data-canonical') || '';
    if (canon === 'laba' || canon === 'hasil') return;
    var ket = tr.querySelector('.f-ket').value.trim();
    if (!ket) return;
    out.push({
      keterangan: ket, komersial: numOnly(tr.querySelector('.f-kom').value),
      plus: numOnly(tr.querySelector('.f-plus').value), minus: numOnly(tr.querySelector('.f-minus').value),
      final: tr.querySelector('.f-final').value, nonfinal: tr.querySelector('.f-nonfinal').value,
      catatan: tr.querySelector('.f-cat').value, canonical: canon
    });
  });
  return out;
}

// 2) Ekualisasi PPh 21: beban gaji buku vs PPh 21 terutang (diisi manual, lalu simpan).
LOADERS.pph21 = function(){ loadP21(); };
function loadP21(){
  call('getPPh21', [el('p21-periode').value], function(d){
    P21_CACHE = d;
    el('p21-summary').innerHTML =
      kv('Total Beban Gaji (Buku)', fmt(d.totalBeban)) +
      kv('Total PPh 21 Terutang', fmt(d.totalTerutang)) +
      kv('Selisih', fmt(d.totalBeban - d.totalTerutang), true);
    var h = d.rows.map(function(r, i){
      return '<tr data-i="' + i + '">' +
        '<td>' + esc_(r.kode) + '</td>' +
        '<td>' + esc_(r.nama) + '</td>' +
        '<td class="num">' + fmt(r.beban) + '</td>' +
        '<td class="num"><input class="f-inp f-terutang numonly" value="' + (r.terutang ? fmt(r.terutang) : '') + '"></td>' +
        '<td class="num f-selisih">' + fmt(r.selisih) + '</td>' +
        '<td><input class="f-inp f-ket" value="' + esc_(r.keterangan) + '"></td></tr>';
    }).join('');
    if (!d.rows.length) h = '<tr><td colspan="6" class="empty">Belum ada akun beban gaji (mis. 5100 Beban Gaji & Upah) pada COA.</td></tr>';
    el('tbl-pph21').querySelector('tbody').innerHTML = h;
    el('tbl-pph21').querySelectorAll('input.f-terutang').forEach(function(inp){
      inp.addEventListener('input', function(){
        var tr = inp.closest('tr');
        var beban = numOnly(tr.cells[2].textContent);
        tr.querySelector('.f-selisih').textContent = fmt(beban - numOnly(inp.value));
      });
    });
  });
}
function p21Collect(d){
  var out = [];
  el('tbl-pph21').querySelectorAll('tbody tr[data-i]').forEach(function(tr){
    var i = Number(tr.getAttribute('data-i'));
    var r = d.rows[i]; if (!r) return;
    out.push({ periode: d.periode, kode: r.kode, nama: r.nama, beban: r.beban,
      terutang: numOnly(tr.querySelector('.f-terutang').value),
      keterangan: tr.querySelector('.f-ket').value });
  });
  return out;
}
var P21_CACHE = null;

// 3) Ekualisasi PPN: penjualan vs PPN Keluaran; pembelian vs PPN Masukan.
LOADERS.ppn = function(){ loadPPN(); };
function numRow(label, val, strong){
  return '<tr' + (strong ? ' style="font-weight:800;background:var(--blue-50);"' : '') + '><td>' + esc_(label) + '</td><td class="num">' + fmt(val) + '</td></tr>';
}
function loadPPN(){
  call('getPPNCompare', [el('ppn-periode').value], function(d){
    el('ppn-report').innerHTML =
      '<div class="report-summary">' + kv('Periode', d.periode) + kv('Tarif PPN', d.tarif + '%') + '</div>' +
      '<div class="tablewrap"><table><thead><tr><th>Penjualan vs PPN Keluaran</th><th class="num">Nilai</th></tr></thead><tbody>' +
        numRow('Penjualan / DPP (Laba Rugi)', d.penjualan) +
        numRow('PPN Keluaran tercatat (akun 2110, Kredit)', d.ppnKeluaran) +
        numRow('PPN Keluaran seharusnya (DPP × ' + d.tarif + '%)', d.ppnKeluaranSeharusnya) +
        numRow('Selisih Keluaran (tercatat − seharusnya)', d.selisihKeluaran, true) +
      '</tbody></table></div>' +
      '<div class="tablewrap"><table><thead><tr><th>Pembelian/HPP vs PPN Masukan</th><th class="num">Nilai</th></tr></thead><tbody>' +
        numRow('Pembelian / HPP tercatat (5200/1300/1400, Debet)', d.pembelian) +
        numRow('PPN Masukan tercatat (akun PPN Masukan, Debet)', d.ppnMasukan) +
        numRow('PPN Masukan seharusnya (DPP × ' + d.tarif + '%)', d.ppnMasukanSeharusnya) +
        numRow('Selisih Masukan (tercatat − seharusnya)', d.selisihMasukan, true) +
      '</tbody></table></div>';
  });
}

// ---------------- delegasi aksi (tile/tool/toolbar) ----------------
document.addEventListener('click', function(e){
  var tile = e.target.closest('[data-panel]');
  if (tile && !tile.getAttribute('data-act')){ switchPanel(tile.getAttribute('data-panel')); return; }

  var t = e.target.closest('[data-act]');
  if (!t) return;
  var act = t.getAttribute('data-act');
  var k = t.getAttribute('data-k');
  if (act === 'modal-close'){ closeModal(); return; }
  if (act === 'logout'){
    // Akhiri sesi di backend, lalu tampilkan layar login (tanpa reload agar tidak putih)
    call('logoutSession', [ME.email], function(){
      clearSession();
      ME = { authorized:false, role:'', name:'', email:'' };
      el('user-name').textContent = 'Belum login';
      el('user-role').textContent = '-';
      applyAdminVisibility();
      document.querySelectorAll('.panel').forEach(function(p){ p.classList.remove('active'); });
      var d = el('panel-dashboard'); if (d) d.classList.add('active');
      el('login-err').style.display = 'none';
      el('lg-pin').value = '';
      el('login-overlay').classList.remove('hidden');
    });
    return;
  }
  if (act === 'menu-toggle'){ var side = el('mainnav'); side.style.display = side.style.display === 'none' ? '' : 'none'; return; }
  if (act === 'jln-add'){ jline('jurnal-lines','jln'); jTotals('jurnal-lines','j-totd','j-totk','j-balance-info'); return; }
  if (act === 'adj-add'){ jline('adj-lines','adj'); jTotals('adj-lines','a-totd','a-totk','a-info'); return; }
  if (act === 'jln-rm'){ t.closest('.jline').remove(); jTotals('jurnal-lines','j-totd','j-totk','j-balance-info'); return; }
  if (act === 'adj-rm'){ t.closest('.jline').remove(); jTotals('adj-lines','a-totd','a-totk','a-info'); return; }
  if (act === 'coa-search'){ renderCOA(el('coa-q').value); return; }
  if (act === 'coa-add'){ coaForm(null); return; }
  if (act === 'coa-sync'){
    call('syncCOAFromJurnal', [], function(r){
      if (r.jumlah > 0){ toast(r.jumlah + ' akun baru didaftarkan: ' + r.baru.map(function(b){ return b.kode; }).join(', '), 'ok'); }
      else { toast('Semua kode akun di jurnal sudah ada di COA.', 'ok'); }
      renderCOA('');
    });
    return;
  }
  if (act === 'coa-edit'){ var row = S.coa.filter(function(r){ return r['Kode'] === k; })[0]; coaForm(row); return; }
  if (act === 'coa-save'){
    var rec = { 'Kode': el('m-kode').value, 'Nama Akun': el('m-nama').value, 'Kategori': el('m-kategori').value,
      'Tipe Normal': el('m-normal').value, 'Saldo Awal': numOnly(el('m-saldo').value), 'Keterangan': el('m-ket').value };
    call('saveCOA', [rec], function(r){
      if (r.openingWarning){ toast(r.openingWarning, 'err'); } else { toast(r.message, 'ok'); }
      closeModal(); renderCOA(''); loadOpeningTrial();
    }); return;
  }
  if (act === 'coa-del'){ call('deleteCOA', [k], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); renderCOA(''); }); return; }
  if (act === 'user-add'){ userForm(null); return; }
  if (act === 'user-edit'){ var u = S.users.filter(function(r){ return r.Email === k; })[0]; userForm(u); return; }
  if (act === 'user-save'){
    call('saveUser', [{ Email: el('u-email').value.trim(), Nama: el('u-nama').value, Peran: el('u-peran').value,
      Status: el('u-status').value, PIN: el('u-pin').value, Keterangan: el('u-ket').value }],
      function(r){ toast(r.message, 'ok'); closeModal(); loadUsers(); });
    return;
  }
  if (act === 'user-del'){ call('deleteUser', [k], function(r){ toast(r.message, 'ok'); loadUsers(); }); return; }
  if (act === 'jurnal-search'){ S.pg.jurnal.q = el('jurnal-q').value; S.pg.jurnal.off = 0; loadJurnal(); return; }
  if (act === 'jurnal-prev'){ if (S.pg.jurnal.off >= 10){ S.pg.jurnal.off -= 10; loadJurnal(); } return; }
  if (act === 'jurnal-next'){ S.pg.jurnal.off += 10; loadJurnal(); return; }
  if (act === 'jr-fix'){ openJurnalFix(k); return; }
  if (act === 'jurnal-cancelfix'){ cancelJurnalFix(); return; }
  if (act === 'jurnal-del'){ call('deleteJurnal', [k], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); loadJurnal(); }); return; }
  if (act === 'kas-search'){ S.pg.kas.q = el('kas-q').value; S.pg.kas.off = 0; loadKas(); return; }
  if (act === 'kas-prev'){ if (S.pg.kas.off >= 10){ S.pg.kas.off -= 10; loadKas(); } return; }
  if (act === 'kas-next'){ S.pg.kas.off += 10; loadKas(); return; }
  if (act === 'kas-del'){ call('deleteKasBank', [k], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); loadKas(); }); return; }
  if (act === 'rek-del'){ call('deleteRek', [k], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); loadRek(); }); return; }
  if (act === 'ar-pay'){ payModal('Pembayaran Piutang', k, 'bayarPiutang'); t.setAttribute('data-no', k); return; }
  if (act === 'ar-del'){ call('deletePiutang', [k], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); loadAR(); }); return; }
  if (act === 'ap-pay'){ payModal('Pembayaran Utang', k, 'bayarUtang'); t.setAttribute('data-no', k); return; }
  if (act === 'ap-del'){ call('deleteUtang', [k], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); loadAP(); }); return; }
  if (act === 'pay-confirm'){
    var amount = numOnly(el('pay-amount').value);
    var bk = t.getAttribute('data-bk');
    call(bk, [modalState.no, amount], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); closeModal(); loadAR(); loadAP(); loadFak(); });
    return;
  }
  if (act === 'fak-lunas'){ call('updateStatusFaktur', [k, 'Lunas'], function(r){ toast(r.message, 'ok'); loadFak(); }); return; }
  if (act === 'fak-del'){ call('deleteFaktur', [k], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); loadFak(); }); return; }
  if (act === 'gb-load'){ loadGB(); return; }
  if (act === 'tb-load'){ loadTB(); return; }
  if (act === 'tb-analyze'){ loadAnalisis(); return; }
  if (act === 'tb-diag'){ loadDiag(); return; }
  if (act === 'tb-sync-coa'){
    call('syncCOAFromJurnal', [], function(r){
      toast(r.message || (r.jumlah + ' akun disinkron.'), r.ok ? 'ok' : 'err');
      loadTB(); loadAnalisis(); loadDiag();
      if (typeof renderCOA === 'function') renderCOA('');
    });
    return;
  }
  if (act === 'analytic-open'){ el('jurnal-q').value = k; S.pg.jurnal.q = k; S.pg.jurnal.off = 0; switchPanel('jurnal'); loadJurnal(); return; }
  if (act === 'analytic-open-kode'){ el('gb-kode').value = t.getAttribute('data-kode'); switchPanel('bukubesar'); loadGB(); return; }
  if (act === 'close-check'){ closeCheck(); return; }
  if (act === 'close-checklist'){ loadChecklist(); return; }
  if (act === 'close-pdf'){
    var periode = currentPeriode_();
    call('getWebAppUrl', [], function(u){
      if (!u || !u.url){ toast('URL web app tidak tersedia di mode ini; buka lewat URL deployment web app.', 'err'); return; }
      window.open(u.url + '?export=checklist&periode=' + encodeURIComponent(periode), '_blank');
    });
    return;
  }
  if (act === 'close-do'){
    call('getChecklistTutupBuku', [currentPeriode_()], function(c){
      if (!c.lulusSemua){ toast('Checklist belum lengkap — perbaiki item ✘ sebelum menutup buku.', 'err'); loadChecklist(); return; }
      var parts = el('close-periode').value.split('|');
      openModal('Konfirmasi Penutupan Buku',
        'Tutup dan kunci periode <b>' + parts[0] + '-' + ('0'+parts[1]).slice(-2) + '</b>? Setelah ditutup, jurnal periode ini tidak dapat diubah. Checklist otomatis diarsipkan ke sheet Checklist.',
        '<button class="btn btn-ghost" data-act="modal-close">Batal</button><button class="btn btn-yellow" data-act="close-yes">Ya, Tutup Periode</button>');
    });
    return;
  }
  if (act === 'close-hist-save'){
    call('saveChecklistHistory', [currentPeriode_()], function(r){ toast(r.message, r.lulusSemua ? 'ok' : 'warn'); loadHist(); });
    return;
  }
  if (act === 'close-hist-load'){ loadHist(); return; }
  if (act === 'close-yes'){
    var parts = el('close-periode').value.split('|');
    call('closePeriode', [Number(parts[0]), Number(parts[1])], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); closeModal(); LOADERS.tutupbuku(); });
    return;
  }
  if (act === 'lr-load'){ loadLR(); return; }
  if (act === 'nr-load'){ loadNR(); return; }
  if (act === 'cf-load'){ loadCF(); return; }
  if (act === 'eq-load'){ loadEQ(); return; }
  if (act === 'cl-load'){ loadCL(); return; }
  if (act === 'fb-load'){ loadFB(); return; }
  if (act === 'fb-save'){ call('savePPhBadan', [fbCollect()], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); loadFB(); }); return; }
  if (act === 'p21-load'){ loadP21(); return; }
  if (act === 'p21-save'){
    if (!P21_CACHE){ toast('Muat data PPh 21 terlebih dahulu.','warn'); return; }
    call('savePPh21', [p21Collect(P21_CACHE)], function(r){ toast(r.message, r.ok ? 'ok' : 'err'); loadP21(); });
    return;
  }
  if (act === 'ppn-load'){ loadPPN(); return; }
});

// init: cek akses user dulu, baru render menu
bootAuth();
