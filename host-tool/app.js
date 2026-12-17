/* Vedėjo skydelis — host-tool.
   Данные игры живут в localStorage постоянно. Naktis/Diena — только видимость. */

(function () {
'use strict';

var KEY = 'mafiaHostTool.v1';

/* Список спец-ролей. Правится здесь — больше нигде не дублируется. */
var SPEC_ROLES = ['Kupidonas', 'Duobkasys', 'Baba Vanga',
                  'Naktinė viešnia', 'Pamišėlis', 'Barmenas', 'Riteris'];

var START_PLAYERS = 10,
    START_ROUNDS  = 5,
    NIGHTS        = 4,   // ячеек «кого» у ролей — всегда четыре, от числа раундов голосования не зависит
    MAX_ROUNDS    = 12,
    MAFIA_MAX     = 3,
    PIN_LEN       = 4,
    OWN           = 4;   // id вкладки своих треков. У плейлистов id 0–3 (первые четыре) или время добавления

var S = null,          // состояние
    mode = 'night',    // только в памяти: при каждой загрузке — Naktis
    seq = 1;

var $ = function (id) { return document.getElementById(id); };

/* ── Состояние ──────────────────────────────────────── */

function newPlayer() { return { id: 'p' + (seq++), name: '', dead: false, votes: [] }; }

function newSpec() { return { role: '', kas: '', ka: [] }; }

function newPl() { return { id: Date.now(), name: '', url: '' }; }

function fit(arr, n) {
  while (arr.length < n) arr.push('');
  arr.length = n;
}

function fresh() {
  var st = {
    date: '', event: '', rounds: START_ROUNDS, players: [],
    mafia:   { kas: [], ka: [] },
    sheriff: { kas: '', ka: '' },
    doctor:  { kas: '', ka: [] },
    lawyer:  { kas: '' },
    specs:   [newSpec()],
    notes: '',
    winner: '',
    archive: [],
    batch: '',
    pool: [],
    playlists: [],
    plCur: 0,
    locName: '',
    pin: ''
  };
  for (var i = 0; i < START_PLAYERS; i++) st.players.push(newPlayer());
  normalize(st);
  return st;
}

function normalize(st) {
  if (!Array.isArray(st.pool)) st.pool = [];
  var seen = {};
  st.pool = st.pool.filter(function (n) {
    if (typeof n !== 'string') return false;
    n = n.trim();
    if (!n || seen[n.toLowerCase()]) return false;
    seen[n.toLowerCase()] = 1;
    return true;
  }).map(function (n) { return n.trim(); });
  if (!Array.isArray(st.playlists)) st.playlists = [];
  /* id постоянный: к нему привязаны свои треки. В старом состоянии id не было,
     треки и открытая вкладка ссылались на номер — он и становится id. */
  st.playlists = st.playlists.map(function (pl, i) {
    pl = (pl && typeof pl === 'object') ? pl : {};
    return {
      id:   typeof pl.id   === 'number' ? pl.id   : i,
      name: typeof pl.name === 'string' ? pl.name : '',
      url:  typeof pl.url  === 'string' ? pl.url  : ''
    };
  });
  if (!st.playlists.length) st.playlists.push(newPl());
  if (st.plCur !== OWN && !st.playlists.some(function (p) { return p.id === st.plCur; })) st.plCur = st.playlists[0].id;

  st.rounds = Math.max(1, Math.min(MAX_ROUNDS, (st.rounds | 0) || START_ROUNDS));
  if (!Array.isArray(st.players) || !st.players.length) st.players = [newPlayer()];
  st.players.forEach(function (p) {
    if (!p.id) p.id = 'p' + (seq++);
    else { var n = parseInt(String(p.id).slice(1), 10); if (n >= seq) seq = n + 1; }
    if (!Array.isArray(p.votes)) p.votes = [];
    fit(p.votes, st.rounds);
    p.name = p.name || '';
    p.dead = !!p.dead;
  });
  if (!Array.isArray(st.mafia.kas)) st.mafia.kas = [];
  st.mafia.kas = st.mafia.kas.slice(0, MAFIA_MAX);
  fit(st.mafia.kas, MAFIA_MAX);
  fit(st.mafia.ka,  NIGHTS);
  fit(st.doctor.ka, NIGHTS);
  if (!Array.isArray(st.specs) || !st.specs.length) st.specs = [newSpec()];
  st.specs = st.specs.map(function (x) {
    x = (x && typeof x === 'object') ? x : {};
    var o = { role: typeof x.role === 'string' ? x.role : '',
              kas:  typeof x.kas  === 'string' ? x.kas  : '',
              ka:   Array.isArray(x.ka) ? x.ka : [] };
    fit(o.ka, NIGHTS);
    return o;
  });
}

function load() {
  var raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) {}
  if (!raw) return fresh();
  var st;
  try { st = JSON.parse(raw); } catch (e) { return fresh(); }
  if (!st || typeof st !== 'object') return fresh();
  var base = fresh();
  base.players = [];
  seq = 1;
  if (Array.isArray(st.archive)) base.archive = st.archive;
  ['date', 'event', 'notes', 'pin', 'winner', 'batch'].forEach(function (k) { if (typeof st[k] === 'string') base[k] = st[k]; });
  if (st.rounds) base.rounds = st.rounds;
  if (Array.isArray(st.players)) base.players = st.players;
  if (Array.isArray(st.specs)) base.specs = st.specs;
  else if (st.spec && typeof st.spec === 'object') base.specs = [st.spec];   // старое состояние: одна доп-роль
  ['mafia', 'sheriff', 'doctor', 'lawyer'].forEach(function (k) {
    if (st[k] && typeof st[k] === 'object') {
      for (var f in base[k]) if (st[k][f] !== undefined) base[k][f] = st[k][f];
    }
  });
  if (Array.isArray(st.pool)) base.pool = st.pool;
  if (Array.isArray(st.playlists)) base.playlists = st.playlists;
  else if (st.playlists && typeof st.playlists === 'object') {
    /* старое состояние: два плейлиста были привязаны к режиму */
    base.playlists = [
      { name: 'Naktis', url: st.playlists.night || '' },
      { name: 'Diena',  url: st.playlists.day   || '' }
    ];
  }
  if (typeof st.plCur === 'number') base.plCur = st.plCur;
  if (typeof st.locName === 'string') base.locName = st.locName;
  if (!base.players.length) for (var i = 0; i < START_PLAYERS; i++) base.players.push(newPlayer());
  normalize(base);
  return base;
}

var saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  if (!$('btnSend').disabled) sendLabel();
  saveTimer = setTimeout(function () {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  }, 120);
}

function getPath(path) {
  var a = path.split('.'), o = S;
  for (var i = 0; i < a.length; i++) o = o[a[i]];
  return o;
}
function setPath(path, v) {
  var a = path.split('.'), o = S;
  for (var i = 0; i < a.length - 1; i++) o = o[a[i]];
  o[a[a.length - 1]] = v;
  save();
}

/* ── Блок 1: игроки ─────────────────────────────────── */

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
                  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function renderTable() {
  var h = '<tr><th class="c-num"></th><th class="c-name">ŽAIDĖJAS</th><th class="c-dead">💀</th>';
  for (var r = 0; r < S.rounds; r++) h += '<th class="c-v">#' + (r + 1) + '</th>';
  $('thPlayers').innerHTML = h + '</tr>';

  var b = '';
  S.players.forEach(function (p, i) {
    b += '<tr class="' + (p.dead ? 'is-dead' : '') + '" data-p="' + p.id + '">';
    b += '<td class="c-num">' + (i + 1) + '</td>';
    b += '<td class="c-name"><select class="pname"' + (p.dead ? ' disabled' : '') + '></select></td>';
    b += '<td class="c-dead"><button type="button" class="dead">💀</button></td>';
    for (var r = 0; r < S.rounds; r++) {
      b += '<td class="c-v"><button type="button" class="vote' + (p.votes[r] !== '' ? ' on' : '') +
           '" data-r="' + r + '"' + (p.dead ? ' disabled' : '') + '>' + esc(p.votes[r]) + '</button></td>';
    }
    b += '</tr>';
  });
  $('tbPlayers').innerHTML = b;
  refreshNames();
}

/* Гость, уже сидящий за столом, из чужих списков убирается — дважды
   одного человека не посадишь. В своей строке он, понятно, остаётся. */
function sortedPool() {
  return S.pool.slice().sort(function (a, b) { return a.localeCompare(b, 'lt'); });
}

function refreshNames() {
  var taken = {};
  S.players.forEach(function (p) { if (p.name) taken[p.name] = p.id; });
  var pool = sortedPool();

  Array.prototype.forEach.call(document.querySelectorAll('select.pname'), function (el) {
    var p = playerById(el.closest('tr').dataset.p);
    if (!p) return;
    var h = '<option value=""></option>';
    pool.forEach(function (n) {
      if (taken[n] && taken[n] !== p.id) return;
      h += '<option value="' + esc(n) + '">' + esc(n) + '</option>';
    });
    el.innerHTML = h;
    el.value = p.name;
  });
}

function playerById(id) {
  for (var i = 0; i < S.players.length; i++) if (S.players[i].id === id) return S.players[i];
  return null;
}

$('tbPlayers').addEventListener('change', function (e) {
  if (!e.target.classList.contains('pname')) return;
  var p = playerById(e.target.closest('tr').dataset.p);
  if (!p) return;
  p.name = e.target.value;
  save();
  refreshNames();
  refreshOptions();
});

$('tbPlayers').addEventListener('click', function (e) {
  var tr = e.target.closest('tr');
  if (!tr) return;
  var p = playerById(tr.dataset.p);
  if (!p) return;

  if (e.target.classList.contains('dead')) {
    p.dead = !p.dead;
    tr.classList.toggle('is-dead', p.dead);
    /* убитый вне игры: его имя и голоса не нажимаются, пока череп не снят */
    Array.prototype.forEach.call(tr.querySelectorAll('.vote, .pname'), function (el) { el.disabled = p.dead; });
    if (p.dead) closeNumpad();
    save();
    refreshOptions();
    return;
  }
  if (e.target.classList.contains('vote') && !p.dead) openNumpad(e.target, p);
});

$('btnAddPlayer').addEventListener('click', function () {
  S.players.push(newPlayer());
  normalize(S); save(); renderTable(); refreshOptions();
});

/* «−» убирает последнюю строку, только если она пустая и строк больше стартовых */
$('btnDelPlayer').addEventListener('click', function () {
  var p = S.players[S.players.length - 1];
  if (S.players.length <= 1 || !p) return;
  if (p.name || p.dead || p.votes.some(function (v) { return v !== ''; })) return;
  S.players.pop(); save(); renderTable(); refreshOptions();
});

$('btnAddRound').addEventListener('click', function () {
  if (S.rounds >= MAX_ROUNDS) return;
  S.rounds++;
  normalize(S); save(); renderTable(); renderRoles(); refreshOptions();
});

/* «−» убирает последний раунд, только если колонка пуста везде */
$('btnDelRound').addEventListener('click', function () {
  if (S.rounds <= 1) return;
  var i = S.rounds - 1, used = false;
  S.players.forEach(function (p) { if (p.votes[i] !== '') used = true; });
  if (used) return;
  S.rounds--;
  normalize(S); save(); renderTable(); renderRoles(); refreshOptions();
});

/* ── Numpad у ячейки ────────────────────────────────── */

var pop = $('numpad'), popCell = null, popPlayer = null;

(function buildNumpad() {
  var h = '';
  for (var i = 1; i <= 9; i++) h += '<button type="button" class="key" data-k="' + i + '">' + i + '</button>';
  h += '<button type="button" class="key" data-k="x">⌫</button>';
  h += '<button type="button" class="key" data-k="0">0</button>';
  pop.innerHTML = h;
})();

function openNumpad(cell, p) {
  popCell = cell; popPlayer = p;
  pop.hidden = false;
  var r = cell.getBoundingClientRect(),
      w = pop.offsetWidth, hgt = pop.offsetHeight,
      left = Math.min(Math.max(8, r.left - 4), window.innerWidth - w - 8),
      top  = r.bottom + 6;
  if (top + hgt > window.innerHeight - 8) top = Math.max(8, r.top - hgt - 6);
  pop.style.left = left + 'px';
  pop.style.top = top + 'px';
}

function closeNumpad() { pop.hidden = true; popCell = null; popPlayer = null; }

pop.addEventListener('click', function (e) {
  var k = e.target.dataset.k;
  if (k === undefined || !popCell) return;
  var v = (k === 'x') ? '' : k;
  popPlayer.votes[+popCell.dataset.r] = v;
  popCell.textContent = v;
  popCell.classList.toggle('on', v !== '');
  save();
  closeNumpad();
});

document.addEventListener('click', function (e) {
  if (!pop.hidden && !pop.contains(e.target) && !e.target.classList.contains('vote')) closeNumpad();
}, true);
window.addEventListener('scroll', closeNumpad, true);
window.addEventListener('resize', closeNumpad);

/* ── Блок 2: роли ───────────────────────────────────── */

/* who=true — колонка KAS?: из такого списка выпадают игроки, уже занятые
   другой ролью. KĄ? остаётся полным — лечить и проверять можно кого угодно. */
function sel(path, who) {
  return '<select class="psel' + (who ? ' who' : '') + '" data-path="' + path + '"></select>';
}

function kaRow(path) {
  var h = '<div class="ka-grid">';
  for (var i = 0; i < NIGHTS; i++) h += sel(path + '.' + i);
  return h + '</div>';
}

function renderRoles() {
  var h = '';
  /* каждая роль — своя карточка .rrow; «Ką?» внутри неё на тёмной подложке */
  h += '<div class="rrow rr-head"><div class="rc rc-head">VAIDMUO</div><div class="rc rc-head">KAS?</div><div class="rc rc-head">KĄ?</div></div>';

  h += '<div class="rrow"><div class="rc role-name">MAFIA</div>';
  var slots = '';
  for (var m = 0; m < MAFIA_MAX; m++) slots += sel('mafia.kas.' + m, true);
  h += '<div class="rc"><div class="who-wrap">' + slots + '</div></div>';
  h += '<div class="rc">' + kaRow('mafia.ka') + '</div></div>';

  h += '<div class="rrow"><div class="rc role-name">DOCTOR</div>';
  h += '<div class="rc">' + sel('doctor.kas', true) + '</div>';
  h += '<div class="rc">' + kaRow('doctor.ka') + '</div></div>';

  h += '<div class="rrow"><div class="rc role-name">SHERIFF</div>';
  h += '<div class="rc">' + sel('sheriff.kas', true) + '</div>';
  h += '<div class="rc"><div class="ka-grid">' + sel('sheriff.ka') + '</div></div></div>';

  h += '<div class="rrow"><div class="rc role-name">LAWYER</div>';
  h += '<div class="rc">' + sel('lawyer.kas', true) + '</div>';
  h += '<div class="rc"></div></div>';

  var opts = '<option value="">Vaidmuo</option>';
  SPEC_ROLES.forEach(function (r) { opts += '<option value="' + esc(r) + '">' + esc(r) + '</option>'; });
  opts += '<option value="__custom">Kita…</option>';
  S.specs.forEach(function (x, si) {
    /* удаление — пунктом в самом списке: крестик рядом отъедал ширину у названия роли */
    h += '<div class="rrow"><div class="rc spec-cell" data-s="' + si + '"><div class="spec-top"><select class="spec-role">' + opts +
         (S.specs.length > 1 ? '<option value="__del">✕ Pašalinti</option>' : '') + '</select></div>' +
         '<input class="spec-custom" type="text" placeholder="Vaidmuo" autocomplete="off" hidden></div>';
    h += '<div class="rc">' + sel('specs.' + si + '.kas', true) + '</div>';
    h += '<div class="rc">' + kaRow('specs.' + si + '.ka') + '</div></div>';
  });
  h += '<div class="spec-add-row"><button type="button" class="act act-min" id="btnAddSpec" aria-label="Vaidmuo">+</button></div>';

  $('roles').innerHTML = h;
  syncSpec();
}

function syncSpec() {
  Array.prototype.forEach.call(document.querySelectorAll('.spec-cell'), function (cell) {
    var r = S.specs[+cell.dataset.s].role || '',
        isList = SPEC_ROLES.indexOf(r) !== -1,
        inp = cell.querySelector('.spec-custom');
    cell.querySelector('.spec-role').value = r === '' ? '' : (isList ? r : '__custom');
    inp.hidden = !(r !== '' && !isList);
    inp.value = isList ? '' : r;
  });
}

/* Опции всех dropdown'ов + чипы мафии. Значения — id игроков, поэтому
   переименование не рвёт выбор. Игрок без имени из списков выпадает. */
function refreshOptions() {
  var named = S.players.filter(function (p) { return p.name.trim() !== ''; });
  var ids = {};
  named.forEach(function (p) { ids[p.id] = p; });

  var all = document.querySelectorAll('select.psel');

  /* игрока удалили или стёрли имя — выбор, который на него ссылался, снимается */
  Array.prototype.forEach.call(all, function (s2) {
    var v = getPath(s2.dataset.path);
    if (v && !ids[v]) setPath(s2.dataset.path, '');
  });

  /* кто уже занят ролью: id -> путь того поля, где он выбран */
  var taken = {};
  Array.prototype.forEach.call(document.querySelectorAll('select.psel.who'), function (s2) {
    var v = getPath(s2.dataset.path);
    if (v) taken[v] = s2.dataset.path;
  });

  function opts(mine) {
    var h = '<option value=""></option>';
    named.forEach(function (p) {
      if (mine && taken[p.id] && taken[p.id] !== mine) return;   // занят другой ролью
      h += '<option value="' + p.id + '">' + (p.dead ? '† ' : '') + esc(p.name) + '</option>';
    });
    return h;
  }

  var full = opts(null);
  Array.prototype.forEach.call(all, function (s2) {
    var path = s2.dataset.path, v = getPath(path) || '';
    s2.innerHTML = s2.classList.contains('who') ? opts(path) : full;
    s2.value = v;
  });
}

$('roles').addEventListener('change', function (e) {
  if (e.target.classList.contains('psel')) {
    setPath(e.target.dataset.path, e.target.value);
    if (e.target.classList.contains('who')) refreshOptions();
    return;
  }
  if (e.target.classList.contains('spec-role')) {
    var cell = e.target.closest('.spec-cell'), x = S.specs[+cell.dataset.s],
        inp = cell.querySelector('.spec-custom'), v = e.target.value;
    if (v === '__del') {
      S.specs.splice(+cell.dataset.s, 1);
      save(); renderRoles(); refreshOptions();
      return;
    }
    if (v === '__custom') { x.role = inp.value || ' '; inp.hidden = false; inp.focus(); }
    else { x.role = v; inp.hidden = true; inp.value = ''; }
    save();
  }
});

$('roles').addEventListener('input', function (e) {
  if (e.target.classList.contains('spec-custom')) {
    S.specs[+e.target.closest('.spec-cell').dataset.s].role = e.target.value; save();
  }
});

$('roles').addEventListener('click', function (e) {
  if (e.target.id === 'btnAddSpec') {
    S.specs.push(newSpec());
    normalize(S); save(); renderRoles(); refreshOptions();
    return;
  }
});


/* ── Шапка, заметки ─────────────────────────────────── */

$('fDate').addEventListener('input', function () { S.date = this.value; save(); });
$('fEvent').addEventListener('input', function () { S.event = this.value; save(); });
$('fWinner').addEventListener('change', function () { S.winner = this.value; save(); });

var notes = $('fNotes');
function growNotes() { notes.style.height = 'auto'; notes.style.height = notes.scrollHeight + 'px'; }
notes.addEventListener('input', function () { S.notes = this.value; growNotes(); save(); });

/* Своя шторка у заметок: отдельная от Naktis/Diena и без PIN — прикрыть
   от подошедшего игрока на пару секунд. Текст под ней не трогается.
   При загрузке всегда открыто. */
var notesOff = false;
function setNotes(off) {
  notesOff = off;
  document.body.classList.toggle('notes-off', off);
  $('notesBtn').classList.toggle('is-off', off);
  if (off && document.activeElement === notes) notes.blur();
}
$('notesBtn').addEventListener('click', function () { setNotes(!notesOff); });

/* ── Naktis / Diena ─────────────────────────────────── */

function setMode(m) {
  mode = m;
  document.body.classList.toggle('day', m === 'day');
  $('modeBtn').classList.toggle('is-off', m === 'day');
  if (m === 'day' && document.activeElement && document.activeElement.blur) document.activeElement.blur();
  closeNumpad();
}

$('modeBtn').addEventListener('click', function () {
  if (mode === 'night') { if (S.pin) setMode('day'); else openPin('set'); }
  else openPin('unlock');
});

/* ── PIN ────────────────────────────────────────────── */

var pinModal = $('pinModal'), pinKind = null, pinBuf = '', pinFirst = '';

(function buildPin() {
  var h = '';
  for (var i = 1; i <= 9; i++) h += '<button type="button" class="pin-key" data-k="' + i + '">' + i + '</button>';
  h += '<span></span><button type="button" class="pin-key" data-k="0">0</button>' +
       '<button type="button" class="pin-key" data-k="x">⌫</button>';
  $('pinGrid').innerHTML = h;
  $('pinDots').innerHTML = new Array(PIN_LEN + 1).join('<i></i>');
})();

function pinDots() {
  var d = $('pinDots').children;
  for (var i = 0; i < d.length; i++) d[i].classList.toggle('on', i < pinBuf.length);
}

function pinErr() {
  var box = $('pinDots');
  box.classList.add('err');
  setTimeout(function () { box.classList.remove('err'); }, 320);
  pinBuf = ''; pinDots();
}

function openPin(kind) {
  pinKind = kind; pinBuf = ''; pinFirst = '';
  $('pinTitle').textContent = (kind === 'set') ? 'Naujas PIN' : 'PIN kodas';
  pinDots();
  pinModal.hidden = false;
}
function closePin() { pinModal.hidden = true; pinKind = null; pinBuf = ''; pinFirst = ''; }

$('pinClose').addEventListener('click', closePin);

$('pinGrid').addEventListener('click', function (e) {
  var k = e.target.dataset.k;
  if (k === undefined) return;
  if (k === 'x') { pinBuf = pinBuf.slice(0, -1); pinDots(); return; }
  if (pinBuf.length >= PIN_LEN) return;
  pinBuf += k;
  pinDots();
  if (pinBuf.length < PIN_LEN) return;

  setTimeout(function () {
    if (pinKind === 'unlock') {
      if (pinBuf === S.pin) { closePin(); setMode('night'); }
      else pinErr();
      return;
    }
    if (!pinFirst) {
      pinFirst = pinBuf; pinBuf = '';
      $('pinTitle').textContent = 'Pakartokite';
      pinDots();
    } else if (pinBuf === pinFirst) {
      S.pin = pinBuf; save(); closePin(); setMode('day');
    } else {
      pinFirst = ''; $('pinTitle').textContent = 'Naujas PIN'; pinErr();
    }
  }, 90);
});

/* ── Вход в skydelis ────────────────────────────────── */
/* Замок от случайных гостей по ссылке, не защита: исходник публичный.
   В коде хеш, а не цифры; верный код запоминается на устройстве. */

var GATE_KEY  = 'mafiaHostTool.gate',
    GATE_LEN  = 6,
    GATE_HASH = '182b93eee32b4d05869180416ee330de3a891e23de038a792373b370677a7b92';
var gateBuf = '';

function gateDots() {
  var d = $('gateDots').children;
  for (var i = 0; i < d.length; i++) d[i].classList.toggle('on', i < gateBuf.length);
}

function gateCheck(code) {
  var data = new TextEncoder().encode('mafia-gate:' + code);
  return crypto.subtle.digest('SHA-256', data).then(function (buf) {
    return Array.prototype.map.call(new Uint8Array(buf), function (b) {
      return ('0' + b.toString(16)).slice(-2);
    }).join('') === GATE_HASH;
  });
}

(function () {
  var h = '';
  for (var i = 1; i <= 9; i++) h += '<button type="button" class="pin-key" data-k="' + i + '">' + i + '</button>';
  h += '<span></span><button type="button" class="pin-key" data-k="0">0</button>' +
       '<button type="button" class="pin-key" data-k="x">⌫</button>';
  $('gateGrid').innerHTML = h;
  $('gateDots').innerHTML = new Array(GATE_LEN + 1).join('<i></i>');
})();

$('gateGrid').addEventListener('click', function (e) {
  var b = e.target.closest('.pin-key'); if (!b) return;
  var k = b.dataset.k;
  if (k === 'x') { gateBuf = gateBuf.slice(0, -1); gateDots(); return; }
  if (gateBuf.length >= GATE_LEN) return;
  gateBuf += k;
  gateDots();
  if (gateBuf.length < GATE_LEN) return;
  gateCheck(gateBuf).then(function (ok) {
    if (ok) {
      try { localStorage.setItem(GATE_KEY, 'ok'); } catch (err) {}
      document.documentElement.classList.add('unlocked');
      gateBuf = ''; gateDots();
      return;
    }
    var box = $('gateDots');
    box.classList.remove('err'); void box.offsetWidth; box.classList.add('err');
    setTimeout(function () { box.classList.remove('err'); }, 320);
    gateBuf = ''; gateDots();
  });
});

/* ── Музыка: пульт для приложения Spotify ───────────── */
/* Звук идёт из приложения Spotify на планшете, страница только шлёт ему
   команды через Web API. Встроенный плеер (iframe) без входа играл
   30-секундные отрывки. Вход — PKCE без сервера: Client ID не секрет,
   токены лежат только в этом браузере. Управлять воспроизведением
   Spotify позволяет только аккаунту с Premium. */

var SP_ID       = '9b4b85585f334f40865046968c075264',
    SP_KEY      = 'mafiaHostTool.spotify',
    SP_REDIRECT = 'https://mafiain.lt/host-tool/',   // ровно как в Spotify Dashboard
    SP_SCOPES   = 'user-read-playback-state user-modify-playback-state user-read-currently-playing ' +
                  'playlist-read-private playlist-read-collaborative',
    SP_POLL_MS  = 4000;

var sp = null,            // { access, refresh, exp }
    spDevice = null,
    spPlaying = false;

function spLoad() {
  try { sp = JSON.parse(localStorage.getItem(SP_KEY)); } catch (e) { sp = null; }
  if (!sp || !sp.refresh) sp = null;
}
function spSave() {
  try {
    if (sp) localStorage.setItem(SP_KEY, JSON.stringify(sp));
    else localStorage.removeItem(SP_KEY);
  } catch (e) {}
}

function b64url(buf) {
  var s = '', b = new Uint8Array(buf);
  for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function randStr(n) {
  var a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return b64url(a).slice(0, n);
}

function spLogin() {
  var verifier = randStr(64), state = randStr(16);
  try { localStorage.setItem(SP_KEY + '.pkce', JSON.stringify({ v: verifier, s: state })); } catch (e) {}
  crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)).then(function (h) {
    location.href = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({
      client_id: SP_ID,
      response_type: 'code',
      redirect_uri: SP_REDIRECT,
      scope: SP_SCOPES,
      code_challenge_method: 'S256',
      code_challenge: b64url(h),
      state: state
    }).toString();
  });
}

function spToken(params) {
  params.client_id = SP_ID;
  return fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString()
  }).then(function (r) {
    return r.json().then(function (j) { if (!r.ok) throw j; return j; });
  }).then(function (j) {
    sp = {
      access: j.access_token,
      refresh: j.refresh_token || (sp && sp.refresh),
      scope: j.scope || (sp && sp.scope) || '',
      exp: Date.now() + (j.expires_in - 60) * 1000
    };
    spSave();
  });
}

/* Возврат со страницы входа Spotify: ?code=…&state=…
   true — мы только что вернулись, и пульт стоит открыть на вкладке музыки. */
function spCallback() {
  var q = new URLSearchParams(location.search);
  if (!q.has('code') && !q.has('error')) return Promise.resolve(false);
  var pk = null;
  try {
    pk = JSON.parse(localStorage.getItem(SP_KEY + '.pkce'));
    localStorage.removeItem(SP_KEY + '.pkce');
  } catch (e) {}
  history.replaceState(null, '', location.pathname);
  if (!q.has('code') || !pk || pk.s !== q.get('state')) return Promise.resolve(true);
  return spToken({
    grant_type: 'authorization_code',
    code: q.get('code'),
    redirect_uri: SP_REDIRECT,
    code_verifier: pk.v
  }).then(function () { return true; }, function () { return true; });
}

/* Токен живёт час. Отозванный вход (invalid_grant) — выходим; сбой сети — нет. */
function spFresh() {
  if (!sp) return Promise.reject('auth');
  if (Date.now() < sp.exp) return Promise.resolve();
  return spToken({ grant_type: 'refresh_token', refresh_token: sp.refresh }).catch(function (e) {
    if (e && e.error === 'invalid_grant') { sp = null; spSave(); spRender(); throw 'auth'; }
    throw e;
  });
}

function spApi(method, path, body, retried) {
  return spFresh().then(function () {
    return fetch('https://api.spotify.com/v1' + path, {
      method: method,
      headers: { Authorization: 'Bearer ' + sp.access, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined
    });
  }).then(function (r) {
    if (r.status === 401 && !retried) { sp.exp = 0; return spApi(method, path, body, true); }
    if (r.status === 204 || r.status === 202) return null;
    return r.text().then(function (t) {
      var j = null;
      try { j = t ? JSON.parse(t) : null; } catch (e) {}
      if (!r.ok) throw { status: r.status, reason: j && j.error && j.error.reason };
      return j;
    });
  });
}

/* Активное устройство, иначе планшет или телефон, иначе первое в списке.
   Устройство в списке есть, только пока приложение Spotify на нём открыто. */
function spPickDevice() {
  return spApi('GET', '/me/player/devices').then(function (j) {
    var list = (j && j.devices) || [],
        d = list.filter(function (x) { return x.is_active; })[0] ||
            list.filter(function (x) { return x.type === 'Tablet' || x.type === 'Smartphone'; })[0] ||
            list[0];
    if (!d) throw { reason: 'NO_DEVICE' };
    spDevice = d;
    return d.id;
  });
}

/* Команда воспроизведению. Нет активного устройства (404) — находим его
   в списке и повторяем команду уже с его id. */
function spCmd(method, path, body) {
  if (!sp) { spStatus('Pirmiausia prisijunkite prie Spotify', true); return Promise.resolve(); }
  return spApi(method, path, body).catch(function (e) {
    if (!e || e.status !== 404) throw e;
    return spPickDevice().then(function (id) {
      return spApi(method, path + (path.indexOf('?') < 0 ? '?' : '&') + 'device_id=' + id, body);
    });
  }).then(function () { setTimeout(spRefresh, 600); }, spFail);
}

function spFail(e) {
  var r = e && e.reason, msg = 'Nepavyko, bandykite dar kartą';
  if (r === 'NO_DEVICE' || r === 'NO_ACTIVE_DEVICE') msg = 'Atidarykite Spotify programėlę planšetėje';
  else if (r === 'PREMIUM_REQUIRED') msg = 'Reikia Spotify Premium';
  else if (e === 'auth') msg = 'Prisijunkite prie Spotify iš naujo';
  spStatus(msg, true);
}

function spStatus(t, err) {
  var el = $('spStatus');
  el.textContent = t || '';
  el.classList.toggle('err', !!err);
}

/* Ссылка на плейлист (или голый ID) → URI для Spotify */
function spUri(raw) {
  var s = String(raw || '').trim(),
      m = s.match(/(playlist|album|track|episode|show|artist)[\/:]([A-Za-z0-9]{16,})/);
  if (!m && /^[A-Za-z0-9]{16,}$/.test(s)) m = [null, 'playlist', s];
  return m ? { type: m[1], uri: 'spotify:' + m[1] + ':' + m[2] } : null;
}

function spShow(item) {
  var imgs = item ? ((item.album && item.album.images) || item.images || []) : [],
      cover = $('spCover');
  $('spTrack').textContent = item ? item.name : '—';
  $('spArtist').textContent = item
    ? (item.artists || []).map(function (a) { return a.name; }).join(', ') || (item.show && item.show.name) || ''
    : '';
  var src = imgs.length ? imgs[Math.min(1, imgs.length - 1)].url : '';
  if (src) { if (cover.getAttribute('src') !== src) cover.src = src; }
  else cover.removeAttribute('src');
}

function spPlayBtn() {
  var b = $('spPlay');
  b.classList.toggle('is-playing', spPlaying);
  b.setAttribute('aria-label', spPlaying ? 'Pauzė' : 'Groti');
}

function spRefresh() {
  if (!sp) return;
  spApi('GET', '/me/player').then(function (j) {
    if (!j || !j.device) {
      spPlaying = false; spCtx = '';
      if (deckLoc) return;
      spPlayBtn(); spShow(null);
      spDur = spPos = 0; spSeekDraw();
      spStatus('');
      return;
    }
    spDevice = j.device;
    spPlaying = !!j.is_playing;
    spCtx = (j.context && j.context.uri) || '';
    /* Spotify включили в обход пульта — свой трек затихает, дека переходит к Spotify.
       Первые секунды после старта своего трека не считаем: опрос мог застать Spotify до паузы. */
    if (deckLoc && spPlaying && Date.now() - locAt > 6000) {
      locStop(); deckLoc = false; locMark(); spCurUri = '';
    }
    if (deckLoc) return;
    var cur = (j.item && j.item.uri) || '';
    if (cur !== spCurUri) { spCurUri = cur; spMark(true); }
    spPlayBtn();
    spShow(j.item);
    spDur = (j.item && j.item.duration_ms) || 0;
    spPos = j.progress_ms || 0;
    spAt = Date.now();
    spSeekDraw();
    spStatus('');
  }, function (e) { if (e === 'auth') spFail(e); });
}

function spRender() {
  deckPick();
  $('spLogin').hidden = !!sp || isLoc();
  $('spRemote').hidden = !sp && !isLoc() && !deckLoc && !locIn(S.plCur).length;
  $('btnSpOut').hidden = !sp;
  spShowList();
}

/* ── Список треков выбранного плейлиста ─────────────── */
/* Тап по треку — играть плейлист с этого места. Читать плейлисты
   нужен отдельный scope: вход до 30 октября его не просил. */

var spLists = {},      // url → { uri, tracks } | { err } | { none }
    spPending = {},
    spCurUri = '',
    spCtx = '';        // плейлист, на котором стоит Spotify

function spHasScope() { return !!(sp && sp.scope && sp.scope.indexOf('playlist-read-private') >= 0); }
function plById(id) { return S.playlists.filter(function (p) { return p.id === id; })[0] || null; }
function spCurUrl() { return (plById(S.plCur) || {}).url || ''; }

function spFetchAll(path, out) {
  return spApi('GET', path).then(function (j) {
    ((j && j.items) || []).forEach(function (x) { out.push(x); });
    return j && j.next ? spFetchAll(j.next.replace('https://api.spotify.com/v1', ''), out) : out;
  });
}

function spLoadList(url) {
  var u = spUri(url);
  if (!u || (u.type !== 'playlist' && u.type !== 'album')) return Promise.resolve({ none: true });
  var id = u.uri.split(':')[2], get;
  if (u.type === 'album') get = spFetchAll('/albums/' + id + '/tracks?limit=50', []);
  /* /items — новое имя метода, /tracks — прежнее; пробуем оба */
  else get = spFetchAll('/playlists/' + id + '/items?limit=100', []).catch(function (e) {
    if (e === 'auth') throw e;
    return spFetchAll('/playlists/' + id + '/tracks?limit=100', []);
  });
  return get.then(function (items) {
    return { uri: u.uri, tracks: items.map(function (x, i) {
      var t = x.item || x.track || x;          // в плейлисте трек вложен, в альбоме — нет
      if (!t || !t.name) return null;
      return {
        uri: t.uri || '', name: t.name, pos: i,
        artist: (t.artists || []).map(function (a) { return a.name; }).join(', ') || (t.show && t.show.name) || ''
      };
    }).filter(Boolean) };
  }, function (e) { return { err: (e && e.status) || 1 }; });
}

function spRenderList() {
  var box = $('spList'), url = spCurUrl(), L = spLists[url],
      h = locRows(S.plCur);            // свои треки этой вкладки — над треками Spotify
  if (!sp || !url || (L && L.none)) { box.innerHTML = h; locMark(); return; }
  if (!spHasScope()) {
    box.innerHTML = h + '<div class="sp-list-note">Kad matytumėte dainų sąrašą, prisijunkite iš naujo' +
                    '<button type="button" class="act" data-relogin>Prisijungti</button></div>';
    locMark();
    return;
  }
  if (!L) { box.innerHTML = h + '<div class="sp-list-note">Kraunama…</div>'; locMark(); return; }
  if (L.err) {
    box.innerHTML = h + '<div class="sp-list-note">' + (L.err === 403 || L.err === 404
      ? 'Spotify neleidžia parodyti šio sąrašo dainų' : 'Nepavyko įkelti dainų sąrašo') + '</div>';
    locMark();
    return;
  }
  L.tracks.forEach(function (t) {
    h += '<button type="button" class="sp-row" data-pos="' + t.pos + '" data-uri="' + esc(t.uri) + '">' +
         '<span class="sp-row-name">' + esc(t.name) + '</span>' +
         '<span class="sp-row-artist">' + esc(t.artist) + '</span></button>';
  });
  box.innerHTML = h || '<div class="sp-list-note">Sąrašas tuščias</div>';
  locMark();
  spMark(true);
}

/* Подсветка играющего трека; scroll — подвести его в видимую часть списка */
function spMark(scroll) {
  var box = $('spList'), on = null;
  Array.prototype.forEach.call(box.querySelectorAll('.sp-row[data-uri]'), function (r) {
    var m = !deckLoc && !!spCurUri && r.dataset.uri === spCurUri;
    r.classList.toggle('on', m);
    if (m) on = r;
  });
  if (scroll && on && (on.offsetTop < box.scrollTop ||
      on.offsetTop + on.offsetHeight > box.scrollTop + box.clientHeight)) {
    box.scrollTop = on.offsetTop - box.clientHeight / 3;
  }
}

function spShowList() {
  if (isLoc()) { locRenderList(); return; }
  var url = spCurUrl();
  spRenderList();
  if (!sp || !url || spLists[url] || spPending[url] || !spHasScope()) return;
  spPending[url] = true;
  spLoadList(url).then(function (L) {
    delete spPending[url];
    spLists[url] = L;
    if (url === spCurUrl()) spRenderList();
  });
}

$('spList').addEventListener('click', function (e) {
  if (e.target.closest('[data-relogin]')) { spLogin(); return; }
  var b = e.target.closest('.sp-row'), L = spLists[spCurUrl()];
  if (b && b.dataset.lid) { locPlay(b.dataset.lid); return; }
  if (!b || !L || !L.uri) return;
  if (deckLoc) { locStop(); deckLoc = false; deckSwap(); }
  spCmd('PUT', '/me/player/play', { context_uri: L.uri, offset: { position: +b.dataset.pos } });
});

$('btnSpLogin').addEventListener('click', spLogin);

$('btnSpOut').addEventListener('click', function () {
  sp = null; spSave(); spRender();
});

$('spPlay').addEventListener('click', function () {
  if (deckLoc) { locToggle(); return; }
  spPos = spNowPos(); spAt = Date.now();
  spPlaying = !spPlaying;            // отвечаем сразу, не дожидаясь Spotify
  spPlayBtn();
  spCmd('PUT', spPlaying ? '/me/player/play' : '/me/player/pause');
});
/* ── Позиция в треке ─────────────────────────────────── */
/* Spotify опрашивается раз в 4 с, между опросами позиция досчитывается
   по часам — полоска едет плавно, а не скачками. */
var spDur = 0, spPos = 0, spAt = 0, spSeeking = false;

function mmss(ms) {
  var s = Math.max(0, Math.floor(ms / 1000));
  return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2);
}
function spNowPos() {
  var p = spPos + (spPlaying ? Date.now() - spAt : 0);
  return spDur ? Math.min(p, spDur) : 0;
}
function spSeekDraw() {
  if (spSeeking) return;
  var p = spNowPos();
  $('spSeek').value = spDur ? Math.round(p / spDur * 1000) : 0;
  $('spSeek').disabled = !spDur;
  $('spPos').textContent = mmss(p);
  $('spDur').textContent = mmss(spDur);
}
setInterval(function () {
  if (document.hidden) return;
  if (deckLoc) locDraw(); else if (spPlaying) spSeekDraw();
}, 500);

$('spSeek').addEventListener('input', function () {
  spSeeking = true;                  // пока палец на полоске, опрос её не двигает
  if (deckLoc) { $('spPos').textContent = mmss(this.value / 1000 * locDurMs()); return; }
  $('spPos').textContent = mmss(this.value / 1000 * spDur);
});
$('spSeek').addEventListener('change', function () {
  if (deckLoc) { spSeeking = false; if (locAudio.duration) locAudio.currentTime = this.value / 1000 * locAudio.duration; locDraw(); return; }
  var ms = Math.round(this.value / 1000 * spDur);
  spSeeking = false;
  spPos = ms; spAt = Date.now();
  spSeekDraw();
  spCmd('PUT', '/me/player/seek?position_ms=' + ms);
});

setInterval(function () { if (!document.hidden) spRefresh(); }, SP_POLL_MS);
document.addEventListener('visibilitychange', function () { if (!document.hidden) spRefresh(); });

/* Кнопка на каждый заполненный плейлист. Пустые не показываем —
   переключать нечего, а ряд пустых кнопок только мешает. */
function renderPlTabs() {
  var h = '';
  S.playlists.forEach(function (p, i) {
    if (!p.url && !p.name && !locIn(p.id).length) return;
    h += '<button type="button" class="pl-tab' + (p.id === S.plCur ? ' on' : '') +
         '" data-i="' + p.id + '">' + esc(p.name || String(i + 1)) + '</button>';
  });
  if (locIn(OWN).length || S.locName)
    h += '<button type="button" class="pl-tab' + (isLoc() ? ' on' : '') +
         '" data-i="' + OWN + '">' + esc(S.locName || String(S.playlists.length + 1)) + '</button>';
  $('plTabs').innerHTML = h;
}

$('plTabs').addEventListener('click', function (e) {
  var b = e.target.closest('.pl-tab');
  if (!b) return;
  S.plCur = +b.dataset.i;
  save();
  renderPlTabs();
  spRender();      // только показать треки: играющее не прерываем, пока не выбран трек
});

/* Открытая вкладка опустела или удалена — переходим на первый плейлист со ссылкой */
function plFix() {
  if (locIn(S.plCur).length || (isLoc() ? S.locName : spCurUrl())) return;
  S.plCur = (S.playlists.filter(function (p) { return p.url; })[0] || S.playlists[0]).id;
}

/* Строка плейлиста в шестерёнке. Добавляем и убираем по одной, а не рисуем
   все заново: в соседних строках может быть несохранённый ввод. */
function plRow(p) {
  var box = document.createElement('div');
  box.className = 'pl-item';
  box.dataset.pl = p.id;
  box.innerHTML = '<div class="pl-row">' +
    '<input type="text" class="pl-name" placeholder="Pavadinimas" autocomplete="off">' +
    '<input type="text" class="pl-url" placeholder="Spotify nuoroda" autocomplete="off" spellcheck="false">' +
    '<button type="button" class="lc-btn lc-add" data-pl="' + p.id + '"><svg><use></use></svg></button></div>' +
    '<div class="lc-list" data-pl="' + p.id + '"></div>';
  box.querySelector('.pl-name').value = p.name;
  box.querySelector('.pl-url').value = p.url;
  $('plCfg').appendChild(box);
}
function renderPlCfg() {
  $('plCfg').innerHTML = '';
  S.playlists.forEach(plRow);
  locRenderCfg();
}

$('btnPlAdd').addEventListener('click', function () {
  var p = newPl();
  S.playlists.push(p);
  save();
  plRow(p);
  locSelEnd();
  $('plCfg').lastChild.scrollIntoView({ block: 'nearest' });
});

/* Плейлист удаляется вместе со своими треками; в самом Spotify ничего не меняется */
function plDel(id) {
  var p = plById(id), box = $('plCfg').querySelector('.pl-item[data-pl="' + id + '"]'),
      ids = locIn(id).map(function (t) { return t.id; }),
      name = box.querySelector('.pl-name').value.trim() || p.name || String(S.playlists.indexOf(p) + 1);
  ask('Pašalinti „' + name + '“' + (ids.length ? ' ir savo dainas (' + ids.length + ')' : '') + '?').then(function (ok) {
    if (!ok) return;
    locRemove(ids).then(function () {
      S.playlists.splice(S.playlists.indexOf(p), 1);
      $('plCfg').removeChild(box);
      if (!S.playlists.length) { S.playlists.push(newPl()); plRow(S.playlists[0]); }
      plFix();
      save();
      locSelEnd(); renderPlTabs();
      locDraw(); spRender();
    }, function () { ask('Nepavyko pašalinti'); });
  });
}

$('btnCfg').addEventListener('click', function () {
  var box = $('cfgBox');
  box.hidden = !box.hidden;
  this.classList.toggle('on', !box.hidden);
});

$('btnCfgSave').addEventListener('click', function () {
  Array.prototype.forEach.call($('plCfg').children, function (box) {
    var p = plById(+box.dataset.pl);
    p.name = box.querySelector('.pl-name').value.trim();
    p.url  = box.querySelector('.pl-url').value.trim();
  });
  S.locName = $('lcName').value.trim();
  locSelEnd();
  plFix();
  save();
  renderPlTabs();
  spRender();
  $('cfgBox').hidden = true;
  $('btnCfg').classList.remove('on');
});

/* ── Вкладки (портрет) ──────────────────────────────── */

function goTab(name) {
  document.body.dataset.tab = name;
  Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (x) {
    x.classList.toggle('on', x.dataset.go === name);
  });
}
Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) {
  t.addEventListener('click', function () { goTab(t.dataset.go); });
});
goTab('sablonas');

/* ── Svečiai: пул имён ──────────────────────────────── */

function renderPool() {
  var seated = {};
  S.players.forEach(function (p) { if (p.name) seated[p.name] = 1; });
  var h = '';
  sortedPool().forEach(function (n) {
    h += '<div class="pool-item' + (seated[n] ? ' seated' : '') + '">' +
         '<span>' + esc(n) + '</span>' +
         '<button type="button" class="pool-del" data-n="' + esc(n) + '">✕</button></div>';
  });
  $('poolList').innerHTML = h;
  /* корзине нечего делать, пока за столом никто не сидит — гаснет, а не молчит */
  $('poolUnseat').disabled = !S.players.some(function (p) { return p.name; });
}

/* Свой диалог вместо confirm/prompt: системные окна выбиваются из оформления.
   withInput — поле для слова. Возвращает Promise: false при отказе, иначе текст поля (или true). */
/* ── Свои треки: последняя вкладка и добавки к плейлистам ── */
/* Файлы выбираются с планшета и лежат в IndexedDB этого браузера — на сайт
   не выкладываются (чужая музыка, репозиторий публичный). Играет сам пульт:
   Spotify при старте ставится на паузу, громкость нарастает и затухает.
   Трек этой вкладки закончился — включается следующий по порядку добавления;
   трек, добавленный к плейлисту Spotify, — включается этот плейлист. */

var LOC_FADE_IN = 1500, LOC_FADE_OUT = 1200;
var loc = [],               // [{ id, name, order, blob, pl }], pl — id плейлиста, null — вкладка своих треков
    locCur = '',            // id трека в деке
    locPlaying = false,
    locSel = null,          // режим удаления: { id: true }
    locUrl = '',
    locFadeT = 0,
    locAt = 0,              // когда пульт сам включил свой трек
    locAudio = new Audio(),
    locDbP = null,
    deckLoc = false;        // в деке свой трек, а не Spotify; от открытой вкладки не зависит

function isLoc() { return S.plCur === OWN; }

function locDb() {
  return locDbP || (locDbP = new Promise(function (res, rej) {
    var r = indexedDB.open('mafiaHostTool', 1);
    r.onupgradeneeded = function () { r.result.createObjectStore('tracks', { keyPath: 'id' }); };
    r.onsuccess = function () { res(r.result); };
    r.onerror = function () { rej(r.error); };
  }));
}
function locTx(mode, fn) {
  return locDb().then(function (db) {
    return new Promise(function (res, rej) {
      var tx = db.transaction('tracks', mode), st = tx.objectStore('tracks'), out = fn(st);
      tx.oncomplete = function () { res(out && out.result); };
      tx.onerror = tx.onabort = function () { rej(tx.error); };
    });
  });
}
function locLoad() {
  return locTx('readonly', function (st) { return st.getAll(); }).then(function (all) {
    loc = (all || []).sort(function (a, b) { return a.order - b.order; });
  });
}
function locInit() {
  if (!window.indexedDB) return;
  locLoad().then(function () {
    renderPlTabs(); locRenderCfg();
    spRender();
  }, function () {});
}

function locTrack(id) { return loc.filter(function (t) { return t.id === id; })[0] || null; }
function locPl(t) { return typeof t.pl === 'number' && plById(t.pl) ? t.pl : OWN; }
function locIn(pl) { return loc.filter(function (t) { return locPl(t) === pl; }); }
function locDurMs() { return (locAudio.duration || 0) * 1000; }

/* Плавность: громкость шагами по 50 мс */
function locFade(to, ms, then) {
  clearInterval(locFadeT);
  var from = locAudio.volume, t0 = Date.now();
  locFadeT = setInterval(function () {
    var k = Math.min(1, (Date.now() - t0) / ms);
    locAudio.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k >= 1) { clearInterval(locFadeT); if (then) then(); }
  }, 50);
}

function locPlay(id) {
  var t = locTrack(id);
  if (!t) return;
  if (sp) { spPlaying = false; spApi('PUT', '/me/player/pause').catch(function () {}); }
  if (locCur !== id) {
    if (locUrl) URL.revokeObjectURL(locUrl);
    locUrl = URL.createObjectURL(t.blob);
    locAudio.src = locUrl;
    locCur = id;
  }
  clearInterval(locFadeT);
  deckLoc = true;
  spStatus('');
  locAudio.volume = 0;
  locPlaying = true;
  locAt = Date.now();
  locAudio.play().then(function () { locFade(1, LOC_FADE_IN); }, function () { locPlaying = false; locDraw(); });
  locDraw(); locMark(); spMark();
}
function locPause() {
  if (!locPlaying) return;
  locPlaying = false;
  locFade(0, LOC_FADE_OUT, function () { locAudio.pause(); });
  locDraw();
}
function locStop() { locPause(); }
function locToggle() {
  if (locPlaying) { locPause(); return; }
  var first = locIn(OWN)[0];
  locPlay(locCur || (first && first.id));
}
locAudio.addEventListener('ended', function () {
  if (!locPlaying) return;           // доиграл, пока затихал, — следующий не включаем
  var t = locTrack(locCur), list = t ? locIn(locPl(t)) : [], next = list[list.indexOf(t) + 1];
  locPlaying = false;
  if (t && locPl(t) !== OWN && locToSpotify(plById(locPl(t)).url)) return;
  if (next) locPlay(next.id);
  else locDraw();
});

/* После своего трека — плейлист Spotify его вкладки. Стоит на паузе на нём же —
   продолжаем с того же места, иначе включаем с начала.
   false — включать нечего: нет входа или ссылки. */
function locToSpotify(url) {
  var u = spUri(url);
  if (!sp || !u) return false;
  var body = u.uri === spCtx ? undefined
    : u.type === 'track' || u.type === 'episode' ? { uris: [u.uri] } : { context_uri: u.uri };
  deckLoc = false;
  deckSwap();
  spCmd('PUT', '/me/player/play', body);
  return true;
}

/* Дека в режиме своих треков: название, без исполнителя и обложки */
function locDraw() {
  if (!deckLoc) return;
  var t = locTrack(locCur), d = locDurMs(), p = (locAudio.currentTime || 0) * 1000;
  $('spTrack').textContent = t ? t.name : '—';
  $('spArtist').textContent = '';
  $('spCover').removeAttribute('src');
  $('spPlay').classList.toggle('is-playing', locPlaying);
  $('spPlay').setAttribute('aria-label', locPlaying ? 'Pauzė' : 'Groti');
  if (spSeeking) return;
  $('spSeek').value = d ? Math.round(p / d * 1000) : 0;
  $('spSeek').disabled = !d;
  $('spPos').textContent = mmss(p);
  $('spDur').textContent = mmss(d);
}
locAudio.addEventListener('loadedmetadata', locDraw);

/* Дека показывает то, что включено, какая бы вкладка ни была открыта.
   По вкладке источник выбирается, только пока в деке пусто. */
function deckPick() {
  var empty = deckLoc ? !locCur : !sp || (!spPlaying && !spDur);
  if (!empty || deckLoc === isLoc()) return;
  deckLoc = isLoc();
  deckSwap();
}

/* Смена источника свои ↔ Spotify: дека перерисовывается */
function deckSwap() {
  locMark();
  if (deckLoc) { locDraw(); return; }
  spDur = spPos = 0; spCurUri = '';
  spPlayBtn(); spSeekDraw(); spShow(null); spRefresh();
}

function locRows(pl) {
  return locIn(pl).map(function (t) {
    return '<button type="button" class="sp-row" data-lid="' + esc(t.id) + '">' +
         '<span class="sp-row-name">' + esc(t.name) + '</span></button>';
  }).join('');
}
function locRenderList() {
  $('spList').innerHTML = locRows(OWN);
  locMark();
}
function locMark() {
  Array.prototype.forEach.call($('spList').querySelectorAll('.sp-row[data-lid]'), function (r) {
    r.classList.toggle('on', deckLoc && r.dataset.lid === locCur);
  });
}

/* Шестерёнка: у каждой вкладки «+» и список своих треков, корзина одна на все.
   В режиме корзины «+» у плейлиста сам становится корзиной — удалить плейлист. */
function locRenderCfg() {
  Array.prototype.forEach.call(document.querySelectorAll('.lc-list'), function (box) {
    box.innerHTML = locIn(+box.dataset.pl).map(function (t) {
      return '<button type="button" class="lc-item' + (locSel && locSel[t.id] ? ' on' : '') +
             '" data-lid="' + esc(t.id) + '">' + esc(t.name) + '</button>';
    }).join('');
    box.classList.toggle('sel', !!locSel);
  });
  $('lcDel').classList.toggle('on', !!locSel);
  Array.prototype.forEach.call($('plCfg').querySelectorAll('.lc-add'), function (b) {
    b.querySelector('use').setAttribute('href', locSel ? '#ico-trash' : '#ico-plus');
    b.setAttribute('aria-label', locSel ? 'Pašalinti playlist' : 'Pridėti dainų');
  });
}
function locSelEnd() { locSel = null; locRenderCfg(); }

var locAddTo = OWN;
$('cfgBox').addEventListener('click', function (e) {
  var b = e.target.closest('.lc-add');
  if (!b) return;
  var id = +b.dataset.pl;
  if (locSel && id !== OWN) { plDel(id); return; }
  locAddTo = id;
  $('lcFile').click();
});
$('lcFile').addEventListener('change', function () {
  var files = Array.prototype.slice.call(this.files || []), top = loc.length ? loc[loc.length - 1].order : 0;
  this.value = '';
  if (!files.length) return;
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();   // чтобы браузер не вычистил
  var recs = files.map(function (f, i) {
    return { id: Date.now().toString(36) + '-' + i, name: f.name.replace(/\.[^.]+$/, ''), order: top + i + 1, blob: f,
             pl: locAddTo === OWN ? null : locAddTo };
  });
  locTx('readwrite', function (st) { recs.forEach(function (r) { st.put(r); }); }).then(function () {
    recs.forEach(function (r) { loc.push(r); });
    locRenderCfg(); renderPlTabs(); spRender();
  }, function () { ask('Nepavyko išsaugoti'); });
});

/* Стереть треки; играющий среди них обрывается */
function locRemove(ids) {
  if (!ids.length) return Promise.resolve();
  return locTx('readwrite', function (st) { ids.forEach(function (id) { st.delete(id); }); }).then(function () {
    if (ids.indexOf(locCur) >= 0) {
      clearInterval(locFadeT); locAudio.pause(); locPlaying = false; locCur = '';
      locAudio.removeAttribute('src');
      if (locUrl) { URL.revokeObjectURL(locUrl); locUrl = ''; }
    }
    loc = loc.filter(function (t) { return ids.indexOf(t.id) < 0; });
  });
}

$('lcDel').addEventListener('click', function () {
  if (!locSel) { locSel = {}; locRenderCfg(); return; }
  var ids = Object.keys(locSel);
  if (!ids.length) { locSelEnd(); return; }
  ask('Pašalinti ' + ids.length + '?').then(function (ok) {
    if (!ok) { locSelEnd(); return; }
    locRemove(ids).then(function () {
      locSelEnd(); renderPlTabs();
      locDraw(); spRender();
    });
  });
});
$('cfgBox').addEventListener('click', function (e) {
  var b = e.target.closest('.lc-item');
  if (!b || !locSel) return;
  if (locSel[b.dataset.lid]) delete locSel[b.dataset.lid]; else locSel[b.dataset.lid] = true;
  locRenderCfg();
});

function ask(text, withInput) {
  var m = $('askModal'), inp = $('askInput');
  $('askText').textContent = text;
  inp.hidden = !withInput; inp.value = '';
  m.hidden = false;
  if (withInput) inp.focus();
  return new Promise(function (res) {
    function done(ok) {
      m.hidden = true;
      $('askYes').onclick = $('askNo').onclick = m.onclick = inp.onkeydown = null;
      res(ok ? (withInput ? inp.value.trim() || false : true) : false);
    }
    $('askYes').onclick = function () { done(true); };
    $('askNo').onclick = function () { done(false); };
    m.onclick = function (e) { if (e.target === m) done(false); };
    inp.onkeydown = function (e) { if (e.key === 'Enter') done(true); };
  });
}

$('btnPool').addEventListener('click', function () {
  renderPool();
  $('poolModal').hidden = false;
  $('poolInput').focus();
});
$('poolClose').addEventListener('click', function () { $('poolModal').hidden = true; });
$('poolModal').addEventListener('click', function (e) {
  if (e.target === this) this.hidden = true;    // тап мимо окна закрывает
});

function addGuest() {
  var v = $('poolInput').value.trim();
  if (!v) return;
  var dup = S.pool.some(function (n) { return n.toLowerCase() === v.toLowerCase(); });
  if (!dup) S.pool.push(v);
  $('poolInput').value = '';
  $('poolInput').focus();
  save();
  renderPool();
  refreshNames();
}
$('poolAdd').addEventListener('click', addGuest);
$('poolInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') addGuest(); });

/* Убрали гостя из пула — встаёт и из-за стола: иначе в строке осталось бы
   имя, которого нет ни в одном списке. */
$('poolList').addEventListener('click', function (e) {
  var b = e.target.closest('.pool-del');
  if (!b) return;
  var n = b.dataset.n;
  S.pool = S.pool.filter(function (x) { return x !== n; });
  S.players.forEach(function (p) { if (p.name === n) p.name = ''; });
  save();
  renderPool();
  refreshNames();
  refreshOptions();
});

/* Все встают из-за стола, гости остаются в списке — рассадить заново. */
$('poolUnseat').addEventListener('click', function () {
  if (!S.players.some(function (p) { return p.name; })) return;
  ask('Išvalyti vietas?').then(function (ok) {
    if (!ok) return;
    S.players.forEach(function (p) { p.name = ''; });
    save();
    renderPool();
    refreshNames();
    refreshOptions();
  });
});

/* Партия закончилась, компания та же: имена на местах, всё остальное с нуля. */
function clearGame() {
  S.rounds = START_ROUNDS;
  S.players.forEach(function (p) {
    p.dead = false;
    p.votes = fit([], S.rounds);
  });
  S.mafia   = { kas: [], ka: [] };
  S.sheriff = { kas: '', ka: '' };
  S.doctor  = { kas: '', ka: [] };
  S.lawyer  = { kas: '' };
  S.specs   = [newSpec()];
  S.notes = '';
  S.winner = '';
  normalize(S);
}

/* ── Статистика вечера → Google-таблица ─────────────── */
var STATS_KEY = 'mafiaHostTool.statsKey';
var STATS_URL = 'https://script.google.com/macros/s/AKfycbyOc5nOfDSwiaQ95kfzCJx_7MEJg-AU1d9gW54As-K0KpTZuZKj7cS9LQ9R_lvAxYzC/exec';

function nameOf(id) { var p = playerById(id); return p ? p.name : ''; }

function hasGame() {
  return S.players.some(function (p) { return p.name; }) &&
         (S.winner || S.mafia.kas.some(Boolean) || S.mafia.ka.some(Boolean));
}

function snapshot(n) {
  var role = {}, team = {};
  S.mafia.kas.forEach(function (id) { if (id) { role[id] = 'Mafija'; team[id] = 'Mafija'; } });
  if (S.sheriff.kas) role[S.sheriff.kas] = 'Šerifas';
  if (S.doctor.kas) role[S.doctor.kas] = 'Daktaras';
  if (S.lawyer.kas) role[S.lawyer.kas] = 'Advokatas';
  S.specs.forEach(function (x) { if (x.kas && x.role.trim()) role[x.kas] = x.role.trim(); });

  var players = S.players.filter(function (p) { return p.name; }).map(function (p) {
    var t = team[p.id] || 'Miestas';
    return {
      name: p.name, role: role[p.id] || 'Miestietis', team: t,
      won: S.winner ? (S.winner === t ? 1 : 0) : '',
      dead: p.dead,
      votes: p.votes.map(function (v, r) { return v === '' ? '' : (r + 1) + ':' + v; }).filter(Boolean).join(' ')
    };
  });

  var nights = [];
  function add(round, r, kas, ka) { if (ka) nights.push({ round: round, role: r, kas: kas, ka: nameOf(ka) }); }
  var mafia = S.mafia.kas.filter(Boolean).map(nameOf).join(', ');
  for (var i = 0; i < NIGHTS; i++) {
    add(i + 1, 'Mafija', mafia, S.mafia.ka[i]);
    add(i + 1, 'Daktaras', nameOf(S.doctor.kas), S.doctor.ka[i]);
    S.specs.forEach(function (x) { if (x.role.trim()) add(i + 1, x.role.trim(), nameOf(x.kas), x.ka[i]); });
  }
  add('', 'Šerifas', nameOf(S.sheriff.kas), S.sheriff.ka);

  return { n: n, winner: S.winner, notes: S.notes, players: players, nights: nights };
}

function sendLabel() {
  var n = S.archive.length + (hasGame() ? 1 : 0);
  $('btnSend').textContent = n ? 'Siųsti · ' + n : 'Siųsti';
}

$('btnSend').addEventListener('click', function () {
  var btn = this;
  var sessions = S.archive.slice();
  if (hasGame()) sessions.push(snapshot(sessions.length + 1));
  if (!sessions.length) return;
  if (!STATS_URL) { alert('Nėra adreso'); return; }
  var key = '';
  try { key = localStorage.getItem(STATS_KEY) || ''; } catch (e) {}
  if (!key) {
    ask('Slaptažodis', true).then(function (k) { if (k) sendStats(btn, sessions, k); });
    return;
  }
  sendStats(btn, sessions, key);
});

function sendStats(btn, sessions, key) {
  if (!S.batch) { S.batch = Date.now().toString(36); save(); }
  btn.disabled = true;
  btn.textContent = '…';
  fetch(STATS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ key: key, id: S.batch, date: S.date, event: S.event, sessions: sessions })
  }).then(function (r) { return r.json(); }).then(function (j) {
    if (j.error === 'key') {
      try { localStorage.removeItem(STATS_KEY); } catch (e) {}
      btn.textContent = 'Neteisingas slaptažodis';
      return;
    }
    if (!j.ok) throw new Error(j.error);
    try { localStorage.setItem(STATS_KEY, key); } catch (e) {}
    btn.textContent = 'Išsiųsta ✓';
  }).catch(function () {
    btn.textContent = 'Nepavyko';
  }).then(function () {
    setTimeout(function () { btn.disabled = false; sendLabel(); }, 2500);
  });
}

$('btnSession').addEventListener('click', function () {
  ask('Nauja sesija?').then(function (ok) {
    if (!ok) return;
    if (hasGame()) S.archive.push(snapshot(S.archive.length + 1));
    clearGame();
    save();
    renderAll();
    setMode('night');
    setNotes(false);
  });
});

$('btnReset').addEventListener('click', function () {
  ask('Naujas žaidimas?').then(function (ok) {
    if (!ok) return;
    clearGame();
    S.date = '';
    S.event = '';
    S.pool = [];                       // гости прошлого мероприятия — новому не нужны
    S.archive = [];
    S.batch = '';
    S.players = [];
    for (var i = 0; i < START_PLAYERS; i++) S.players.push(newPlayer());
    normalize(S);
    save();
    renderAll();
    setMode('night');
    setNotes(false);
  });
});

/* ── Старт ──────────────────────────────────────────── */

function renderAll() {
  $('fDate').value  = S.date;
  $('fEvent').value = S.event;
  $('fNotes').value = S.notes;
  $('fWinner').value = S.winner;
  sendLabel();
  renderPlCfg();
  $('lcName').value = S.locName;
  renderPlTabs();
  renderTable();
  renderRoles();
  refreshOptions();
  growNotes();
}

S = load();
renderAll();
setMode('night');
setNotes(false);
save();

locInit();
spLoad();
spCallback().then(function (back) {
  spRender();
  if (back) goTab('muzika');
  spRefresh();
});

if (navigator.storage && navigator.storage.persist) navigator.storage.persist();

window.addEventListener('beforeunload', function () {
  clearTimeout(saveTimer);
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
});

})();
