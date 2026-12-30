/* ==========================================================================
   Soberano.painelFaltas(cfg): a tela das Faltas PDVs do Portal Beach e da Shangrilá.
   Quanto faltou e sobrou, mês a mês; o que falta todo mês; em que grupo; os itens do
   período. A grade por dia, o resumo e os recados abrem com clique. Ver notas.md.
   O mês das planilhas vai do dia 29 do mês anterior ao dia 28.
   Requer: portal-banco, leitura-planilha, config-dados, faltas-pdvs-leitura, tema, periodo e blocos.
   ========================================================================== */
(function (S) {
  'use strict';
  var T = S.tema, P = S.periodo;
  /* Equivalências aprovadas: nome na planilha, sem acento e em minúsculas -> nome no painel */
  var EQUIV = { 'agua mineral com gas': 'Água com gás', 'agua com gas': 'Água com gás', 'agua mineral sem gas': 'Água sem gás', 'agua sem gas': 'Água sem gás', 'amstel 600ml': 'Amstel 600ml', 'coca cola lata': 'Coca-Cola lata', 'coca cola': 'Coca-Cola lata', 'fanta laranja lata': 'Fanta Laranja lata', 'fanta laranja': 'Fanta Laranja lata', 'guarana antarctica lata': 'Guaraná Antarctica lata', 'guarana antartica': 'Guaraná Antarctica lata', 'heineken 600ml': 'Heineken 600ml', 'heineken lata': 'Heineken lata', 'red bull tradicional 250ml': 'Red Bull Tradicional', 'red bull tradicional': 'Red Bull Tradicional' };
  var GRUPOS = ['Bebidas não alcoólicas', 'Cervejas', 'Bebidas alcoólicas', 'Espumantes e vinhos', 'Paletitas', 'Sobremesa', 'Porções', 'Outros'];
  var OBJ = { 'Bebidas não alcoólicas': 'latinha', Cervejas: 'garrafa', 'Bebidas alcoólicas': 'drink', 'Espumantes e vinhos': 'taca', Paletitas: 'picoleuva', Sobremesa: 'picole', 'Porções': 'hamburguer', Outros: 'prato' };
  var $ = function (s) { return document.querySelector(s); };
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; if (t === 'button') e.type = 'button'; return e; }
  function rs(v) { v = Math.round(v * 100) / 100; return (v < 0 ? '−' : '') + 'R$ ' + Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function r0(v) { return (Math.round(v) < 0 ? '−' : '') + 'R$ ' + Math.abs(Math.round(v)).toLocaleString('pt-BR'); }
  function n0(v) { return Math.abs(Math.round(v)).toLocaleString('pt-BR'); }
  function soma(l, f) { return l.reduce(function (t, x) { return t + f(x); }, 0); }
  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function dm(d) { return d.slice(8) + '/' + d.slice(5, 7); }
  function hoje() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function andando(k) { return hoje() <= k + '-28'; }   // o mês só fecha depois do dia 28
  function abr(k) { return T.mes(k).slice(0, 3); }
  function secao(t, sub) { var s = el('section', 'vd-cartao'), c = el('header', 'vd-cab'), x = el('div'); x.append(el('h2', '', t)); if (sub) x.append(el('p', '', sub)); c.append(x); s.append(c); s.cab = c; return s; }

  S.painelFaltas = function (cfg) {
    var ALL = [], FILES = [], ocupado = false, per, st = { mes: null, dias: null, setor: null, g: null, med: 'R$', mais: false };

    /* ---------- dados: r = { s setor, i item, d dia, m mês, q quantidade (− falta, + sobra), p valor unitário, g grupo } ---------- */
    function montar(lido) {
      var L = lido.rows.map(function (a) { return { u: a[0], s: a[1], i: EQUIV[norm(a[2])] || String(a[2]).replace(/\s+/g, ' ').trim(), d: a[3], m: a[4], q: a[5], p: a[6], g: a[7] || 'Outros' }; });
      /* o mesmo produto escrito de outro jeito vira um só: vale a grafia mais recente */
      var graf = {}, gm = {}, pu = {}, pi = {}, cresce = L.slice().sort(function (a, b) { return a.m < b.m ? -1 : a.m > b.m ? 1 : 0; });
      cresce.forEach(function (r) { graf[norm(r.i)] = r.i; });
      L.slice().sort(function (a, b) { return (a.u === b.u ? 0 : a.u === 'Portal Beach' ? -1 : 1) || (a.m < b.m ? 1 : a.m > b.m ? -1 : 0); }).forEach(function (r) { r.i = graf[norm(r.i)]; if (!gm[r.i]) gm[r.i] = r.g; });
      /* valor unitário: o da última planilha preenchida, em todos os meses */
      cresce.forEach(function (r) { r.g = gm[r.i]; if (r.p > 0) { pu[r.u + '|' + r.i] = r.p; pi[r.i] = r.p; } }); L.forEach(function (r) { r.p = pu[r.u + '|' + r.i] || pi[r.i] || r.p; });
      ALL = L.filter(function (r) { return r.u === cfg.unidade; });
      var u = cfg.unidade === 'Portal Beach' ? 'PORTAL_BEACH' : 'SHANGRILA'; FILES = lido.files.filter(function (f) { return f.nome.toUpperCase().indexOf(u) >= 0; });
    }
    function meses() { var s = {}; ALL.forEach(function (r) { s[r.m] = 1; }); return Object.keys(s).sort(); }
    function fechados() { return meses().filter(function (k) { return !andando(k); }); }
    function mesFechado() { var f = fechados(); return (f.length ? f : meses()).pop(); }
    function ultimoDia(l) { return l.reduce(function (m, r) { return r.d > m ? r.d : m; }, ''); }
    function doSetor() { return st.setor ? ALL.filter(function (r) { return r.s === st.setor; }) : ALL; }
    function doPeriodo(l) { return st.dias ? l.filter(function (r) { return r.d && r.d >= st.dias[0] && r.d <= st.dias[1]; }) : st.mes === 'ALL' ? l : l.filter(function (r) { return r.m === st.mes; }); }
    function doGrupo(l) { return st.g ? l.filter(function (r) { return r.g === st.g; }) : l; }
    function base() { return doGrupo(doSetor()); }   // setor e grupo valem para a página toda; só os cartões de grupo mostram todos
    function conta(l) { var a = { f: 0, s: 0 }; l.forEach(function (r) { if (r.q < 0) a.f -= r.q * r.p; else a.s += r.q * r.p; }); a.v = a.s - a.f; return a; }
    /* saldo de cada item: a falta já descontada da sobra dele */
    function porItem(l) { var o = {}; l.forEach(function (r) { var x = o[r.i] || (o[r.i] = { n: r.i, g: r.g, p: r.p, f: 0, s: 0 }); if (r.q < 0) x.f -= r.q; else x.s += r.q; }); return Object.keys(o).map(function (k) { var x = o[k]; x.q = x.s - x.f; x.v = x.q * x.p; return x; }); }
    function nomePeriodo() { return st.dias ? P.nome(st.dias[0], st.dias[1]) : st.mes === 'ALL' ? 'todos os meses' : T.mes(st.mes); }

    /* ---------- 1. o resultado e os meses ---------- */
    function resultado() {
      var a = conta(doPeriodo(base())), s = el('section', 'vd-cartao ft-topo'), e = el('div'), nm = nomePeriodo(), mx = Math.max(a.f, a.s) || 1, zero = Math.abs(a.v) < .005;
      e.append(el('span', 'vd-rotulo', 'Saldo de ' + nm + (st.setor ? ', ' + st.setor : '') + (st.g ? ', ' + st.g : '')), el('strong', 'vd-numero ' + (zero ? '' : a.v < 0 ? 'neg' : 'pos'), zero ? 'Fechou em zero' : (a.v < 0 ? 'Faltaram ' : 'Sobraram ') + rs(Math.abs(a.v))));
      var c = contraAntes(a.v); if (c) e.append(c);
      var b = el('div', 'ft-balanca'); [['Faltas', a.f, 'falta'], ['Sobras', a.s, 'sobra']].forEach(function (x) { var l = el('div'), t = el('span', 'ft-trilho'), i = el('i', x[2]); i.style.width = x[1] ? Math.max(1.5, x[1] / mx * 100) + '%' : '0'; t.append(i); l.append(el('span', '', x[0]), t, el('b', '', rs(x[1]))); b.append(l); });
      e.append(b); s.append(e, colunas()); return s;
    }
    function contraAntes(v) {
      if (st.mes === 'ALL' && !st.dias) return null; var a, nome;
      if (st.dias) { var r = P.mesmosDias(st.dias, -1), l = base().filter(function (x) { return x.d && x.d >= r[0] && x.d <= r[1]; }); if (!l.length) return null; a = conta(l).v; nome = P.nome(r[0], r[1]); }
      else { if (andando(st.mes)) return el('p', 'ft-frase', 'Mês em andamento: compare só depois do dia 28.'); var ks = meses(), i = ks.indexOf(st.mes); if (i < 1) return null; a = conta(base().filter(function (x) { return x.m === ks[i - 1]; })).v; nome = T.mes(ks[i - 1]); }
      var d = v - a, p = el('p', 'ft-frase'); p.append(el('span', 'vd-chip ' + (d < 0 ? 'cai' : 'sobe'), Math.abs(d) < .005 ? 'Igual' : (d < 0 ? 'Piorou ' : 'Melhorou ') + rs(Math.abs(d))), ' contra ' + nome); return p;
    }
    /* sobras para cima, faltas para baixo; o saldo escrito embaixo de cada mês */
    function colunas() {
      var d = el('div', 'ft-meses'), l = meses().slice(-13).map(function (k) { return { k: k, a: conta(base().filter(function (r) { return r.m === k; })) }; }), mxS = Math.max.apply(null, l.map(function (x) { return x.a.s; })) || 1, mxF = Math.max.apply(null, l.map(function (x) { return x.a.f; })) || 1, c = el('div', 'ft-colunas');
      d.append(el('h3', '', 'Saldo de cada mês, em R$. Clique para trocar.')); c.style.gridTemplateRows = mxS / (mxS + mxF) * 100 + 'fr ' + mxF / (mxS + mxF) * 100 + 'fr auto auto';
      l.forEach(function (x, n) {
        var on = !st.dias && (st.mes === 'ALL' || st.mes === x.k), b = el('button', on ? 'on' : ''), cima = el('span', 'cima'), baixo = el('span', 'baixo'), i = el('i', 'sobra'), j = el('i', 'falta'); i.style.height = x.a.s / mxS * 100 + '%'; j.style.height = x.a.f / mxF * 100 + '%'; cima.append(i); baixo.append(j);
        b.append(cima, baixo, el('b', x.a.v < -.5 ? 'neg' : x.a.v > .5 ? 'pos' : '', (x.a.v > .5 ? '+' : x.a.v < -.5 ? '−' : '') + n0(x.a.v)), el('small', '', abr(x.k) + (n === l.length - 1 && andando(x.k) ? '…' : '')));
        b.setAttribute('aria-label', T.mes(x.k) + ': faltas ' + rs(x.a.f) + ', sobras ' + rs(x.a.s) + ', saldo ' + rs(x.a.v)); b.dataset.dica = T.mes(x.k) + ' de ' + x.k.slice(0, 4) + (andando(x.k) ? ', em andamento' : '') + '\nFaltas: ' + rs(x.a.f) + '\nSobras: ' + rs(x.a.s) + '\nSaldo: ' + rs(x.a.v); b.onclick = function () { st.mes = x.k; st.dias = null; per.desenhar(); desenhar(); }; c.append(b);
      });
      var lg = el('p', 'ft-legenda'); lg.append(el('i', 'sobra'), 'Sobras ', el('i', 'falta'), 'Faltas'); d.append(c, lg); return d;
    }

    /* ---------- 2. o que falta todo mês: os últimos 12 meses fechados ---------- */
    function repetentes(l) {
      var ks = fechados().slice(-12), o = {}; l.forEach(function (r) { if (ks.indexOf(r.m) < 0) return; var x = o[r.i] || (o[r.i] = { n: r.i, g: r.g, p: r.p, m: {} }); x.m[r.m] = (x.m[r.m] || 0) + r.q; });
      var t = Object.keys(o).map(function (k) { var x = o[k]; x.q = soma(ks, function (m) { return x.m[m] || 0; }); x.v = x.q * x.p; x.nf = ks.filter(function (m) { return (x.m[m] || 0) < -1e-9; }).length; return x; });
      return { ks: ks, total: soma(t.filter(function (x) { return x.v < 0; }), function (x) { return -x.v; }), l: t.filter(function (x) { return x.v < 0 && x.nf >= Math.max(3, ks.length / 2); }).sort(function (a, b) { return a.v - b.v; }) };
    }
    function todoMes() {
      var R = repetentes(doGrupo(doSetor())), ks = R.ks; if (ks.length < 3 || !R.l.length) return null;
      var l = R.l.slice(0, st.mais ? 20 : 8), sempre = R.l.filter(function (x) { return x.nf === ks.length; }), parte = soma(l, function (x) { return -x.v; }) / R.total, s = secao('Falta todo mês' + (st.g ? ': ' + st.g : ''), 'Os itens que mais se repetem nos últimos ' + ks.length + ' meses. O número é quanto faltou no mês; mais escuro, faltou mais.'); limpar(s);
      s.append(el('p', 'vd-conclui', (sempre.length ? (sempre.length > 3 ? sempre.length + ' itens faltaram' : sempre.map(function (x) { return T.nome(x.n); }).join(' e ').replace(/ e (?=.* e )/g, ', ') + (sempre.length > 1 ? ' faltaram' : ' faltou')) + ' em todos os ' + ks.length + ' meses. ' : '') + (l.length > 1 ? 'Estes ' + l.length + ' itens são ' + Math.round(parte * 100) + '% de tudo o que faltou.' : '')));
      var w = el('div', 'ft-rola'), g = el('div', 'ft-repete'), h = el('div', 'ft-linha ft-cab'), cel = el('div', 'ft-celulas'); g.style.setProperty('--n', ks.length); ks.forEach(function (k) { cel.append(el('small', k === st.mes && !st.dias ? 'on' : '', abr(k))); }); h.append(el('span', '', ''), cel, el('span', '', '')); g.append(h);
      l.forEach(function (x) {
        var r = el('div', 'ft-linha'), a = el('div', 'ft-nome'), c = el('div', 'ft-celulas'), v = el('div', 'vd-item-valor'), mx = Math.max.apply(null, ks.map(function (k) { return -(x.m[k] || 0); })); a.append(el('b', '', T.nome(x.n)), el('small', x.nf === ks.length ? 'neg' : '', x.nf + ' de ' + ks.length + ' meses'));
        ks.forEach(function (k) { var q = Math.round((x.m[k] || 0) * 10) / 10, i = el('i', q < 0 ? 'falta' : q > 0 ? 'sobra' : '', q < 0 ? n0(q) : q > 0 ? '+' + n0(q) : '·'); if (q < 0) { var f = Math.sqrt(-q / mx); i.style.background = 'color-mix(in srgb, #c2500a ' + Math.round(22 + 78 * f) + '%, #fff)'; if (f > .58) i.style.color = '#fff'; } i.dataset.dica = T.nome(x.n) + '\n' + T.mes(k) + ': ' + (q < 0 ? 'faltaram ' + n0(q) + ' un., ' + rs(-q * x.p) : q > 0 ? 'sobraram ' + n0(q) + ' un.' : 'fechou em zero'); c.append(i); });
        v.append(el('b', '', rs(-x.v)), el('small', '', n0(x.q) + ' un.')); r.append(a, c, v); g.append(r);
      });
      w.append(g); s.append(w); if (R.l.length > 8) { var b = el('button', 'vd-mais', st.mais ? 'Mostrar só os 8 maiores' : 'Ver mais ' + (Math.min(20, R.l.length) - 8)); b.onclick = function () { st.mais = !st.mais; desenhar(); }; s.append(b); } return s;
    }
    function limpar(s) { if (!st.g) return; var b = el('button', 'vd-limpa', 'Ver todos os grupos'); b.onclick = function () { st.g = null; desenhar(); }; s.cab.append(b); }

    /* ---------- 3. em que grupo ---------- */
    function grupos() {
      var o = {}; doPeriodo(doSetor()).forEach(function (r) { (o[r.g] = o[r.g] || []).push(r); });
      var l = Object.keys(o).map(function (g) { return { g: g, v: conta(o[g]).v }; }).sort(function (a, b) { return a.v - b.v; }); if (l.length < 2) return null;
      var mx = Math.max.apply(null, l.map(function (x) { return Math.abs(x.v); })) || 1, s = secao('Saldo por grupo', 'Clique num grupo para ver só os itens dele.'), g = el('div', 'vd-grupos ft-grupos'); 
      /* sem buraco no fim: 5 e 6 cabem numa linha ou em duas de 3; com 7, o primeiro ocupa dois lugares */
      g.classList.add('n' + (l.length > 8 ? 8 : l.length));
      l.forEach(function (x) { var b = el('button', 'vd-grupo'), im = new Image(), t = el('span', 'vd-parte'), i = el('i', x.v < 0 ? 'falta' : 'sobra'), z = Math.abs(x.v) < .005, n = OBJ[x.g] || 'prato'; b.setAttribute('aria-pressed', String(st.g === x.g)); im.alt = ''; im.src = cfg.objetos + n + '.webp'; i.style.width = z ? '0' : Math.max(2, Math.abs(x.v) / mx * 100) + '%'; t.append(i); b.append(im, el('span', 'vd-grupo-nome', x.g), el('small', '', z ? 'Fechou em' : x.v < 0 ? 'Faltaram' : 'Sobraram'), el('strong', z ? '' : x.v < 0 ? 'neg' : 'pos', r0(Math.abs(x.v))), t); b.onclick = function () { st.g = st.g === x.g ? null : x.g; desenhar(); }; g.append(b); });
      s.append(g); return s;
    }

    /* ---------- 4. os itens do período, já descontados ---------- */
    function itens() {
      var l = porItem(doGrupo(doPeriodo(doSetor()))), s = secao('Itens de ' + nomePeriodo() + (st.g ? ': ' + st.g : ''), 'O que sobrou de um item já está descontado da falta dele.'), g = el('div', 'mt-duas'); limpar(s);
      [['Faltaram', -1, 'falta', 'neg'], ['Sobraram', 1, 'sobra', 'pos']].forEach(function (t) {
        var c = el('div'), z = l.filter(function (x) { return x.q * t[1] > 1e-9; }).sort(function (a, b) { return Math.abs(b.v) - Math.abs(a.v) || Math.abs(b.q) - Math.abs(a.q); }), mx = z.length ? Math.abs(z[0].v) || 1 : 1; c.append(el('h3', '', t[0] + ' ' + rs(soma(z, function (x) { return Math.abs(x.v); })) + ' em ' + z.length + (z.length === 1 ? ' item' : ' itens'))); if (!z.length) c.append(el('p', 'vd-vazio', 'Nada.'));
        z.slice(0, 10).forEach(function (x) { var r = el('div', 'mt-dif'), a = el('div'), b = el('span', 'vd-item-barra'), i = el('i', t[2]), v = el('div', 'vd-item-valor'); a.append(el('b', '', T.nome(x.n))); if (x.f && x.s) a.append(el('small', '', 'faltou ' + n0(x.f) + ', sobrou ' + n0(x.s))); i.style.width = Math.max(2, Math.abs(x.v) / mx * 100) + '%'; b.append(i); v.append(el('b', '', rs(Math.abs(x.v))), el('small', '', n0(x.q) + ' un.')); r.append(a, b, v); c.append(r); });
        g.append(c);
      });
      s.append(g); return s;
    }

    /* ---------- 5. o que abre com clique ---------- */
    function grade() {
      var w = el('div'), k = st.mes === 'ALL' && !st.dias ? mesFechado() : st.mes, l = doGrupo(st.dias ? doPeriodo(doSetor()) : doSetor().filter(function (r) { return r.m === k; })), dias = [], R = st.med === 'R$', seg = el('div', 'seg'), por = {}, tot = {}, mx = 0;
      [['R$', 'Em R$'], ['UN', 'Em unidades']].forEach(function (x) { var b = el('button', '', x[1]); b.setAttribute('aria-pressed', String(st.med === x[0])); b.onclick = function () { st.med = x[0]; desenhar(); }; seg.append(b); });
      var a = st.dias ? st.dias[0] : (function () { var y = +k.slice(0, 4), m = +k.slice(5), u = new Date(y, m - 1, 0).getDate(), d = new Date(y, m - 2, 29); return u < 29 ? k + '-01' : iso(d); }()), z = st.dias ? st.dias[1] : k + '-28';
      function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
      for (var t = new Date(a + 'T12:00'); iso(t) <= z; t.setDate(t.getDate() + 1)) dias.push(iso(t));
      l.forEach(function (r) { if (!r.d || !r.q) return; var v = R ? r.q * r.p : r.q, x = por[r.i] || (por[r.i] = { n: r.i, g: r.g, c: {}, t: 0 }); x.c[r.d] = (x.c[r.d] || 0) + v; x.t += v; tot[r.d] = (tot[r.d] || 0) + v; });
      var it = Object.keys(por).map(function (n) { return por[n]; }).filter(function (x) { return Object.keys(x.c).some(function (d) { var v = Math.abs(x.c[d]); mx = Math.max(mx, v); return v > 1e-9; }); });
      var topo = el('div', 'ft-grade-topo'); topo.append(el('p', '', (st.mes === 'ALL' && !st.dias ? 'Mostrando ' + T.mes(k) + ', o último mês fechado. ' : '') + 'Laranja é falta, azul é sobra. Cada quadro é a soma do dia.'), seg); w.append(topo); if (!it.length) { w.append(el('p', 'vd-vazio', 'Nenhum lançamento por dia neste período.')); return w; }
      function num(v) { return Math.abs(v) < 1e-9 ? '' : (v < 0 ? '−' : '+') + (R ? 'R$ ' : '') + Math.max(R ? 0 : 1, Math.round(Math.abs(v))).toLocaleString('pt-BR'); }
      var ro = el('div', 'vd-rola'), tb = el('table', 'ft-grade'), h = tb.createTHead().insertRow(), b = tb.createTBody(); h.append(el('th', '', 'Produto')); dias.forEach(function (d) { var x = el('th', '', String(+d.slice(8))); x.append(el('small', '', 'DSTQQSS'[new Date(d + 'T12:00').getDay()])); h.append(x); }); h.append(el('th', '', 'Saldo'));
      function linha(c, n, q, t2, cor) { var r = b.insertRow(); r.className = c; r.insertCell().textContent = n; dias.forEach(function (d) { var v = q[d] || 0, x = r.insertCell(); x.textContent = num(v); if (!v) return; if (cor) { x.style.background = 'color-mix(in srgb, ' + (v < 0 ? '#c2500a' : '#1769aa') + ' ' + Math.round(14 + 50 * Math.sqrt(Math.abs(v) / mx)) + '%, #fff)'; x.dataset.dica = T.nome(n) + '\n' + dm(d) + ': ' + (v < 0 ? 'faltou ' : 'sobrou ') + (R ? rs(Math.abs(v)) : n0(v) + ' un.'); } else x.className = v < 0 ? 'neg' : 'pos'; }); var f = r.insertCell(); f.textContent = num(t2) || '0'; f.className = t2 < -1e-9 ? 'neg' : t2 > 1e-9 ? 'pos' : ''; }
      linha('tot', 'Saldo do dia', tot, soma(it, function (x) { return x.t; }));
      GRUPOS.concat(Object.keys(por).map(function (n) { return por[n].g; }).filter(function (g, i, y) { return GRUPOS.indexOf(g) < 0 && y.indexOf(g) === i; })).forEach(function (g) { var x = it.filter(function (y) { return y.g === g; }).sort(function (p, q) { return norm(p.n) < norm(q.n) ? -1 : 1; }), q = {}; if (!x.length) return; x.forEach(function (y) { Object.keys(y.c).forEach(function (d) { q[d] = (q[d] || 0) + y.c[d]; }); }); linha('gr', g, q, soma(x, function (y) { return y.t; })); x.forEach(function (y) { linha('', y.n, y.c, y.t, true); }); });
      ro.append(tb); w.append(ro); return w;
    }
    function resumo() {
      var w = el('div', 'vd-rola'), t = el('table', 'ft-resumo'), h = t.createTHead().insertRow(), b = t.createTBody(), L = base(); ['Mês', 'Faltas', 'Sobras', 'Saldo'].forEach(function (x) { h.append(el('th', '', x)); });
      function linha(sec, n, a) { var r = sec.insertRow(); r.insertCell().textContent = n; r.insertCell().textContent = rs(a.f); r.insertCell().textContent = rs(a.s); var c = r.insertCell(); c.textContent = rs(a.v); c.className = a.v < 0 ? 'neg' : a.v > 0 ? 'pos' : ''; }
      meses().filter(function (k) { return L.some(function (r) { return r.m === k; }); }).forEach(function (k) { linha(b, T.mes(k) + ' de ' + k.slice(0, 4) + (andando(k) ? ' (em andamento)' : ''), conta(L.filter(function (r) { return r.m === k; }))); }); linha(t.createTFoot(), 'Total', conta(L)); w.append(t); return w;
    }
    function recados() {
      var EQ = S.Portal.equipe, N = [['Falta e sobra', 'número negativo na planilha é falta e positivo é sobra. Os totais somam dia a dia; nas listas de itens, uma já é descontada da outra.'], ['Mês', 'vai do dia 29 do mês anterior ao dia 28.'], ['Valor em R$', 'quantidade × valor unitário da planilha mais recente, em todos os meses.']], u = el('ul', 'ft-recados');
      if (EQ) {
        var sem = {}; ALL.forEach(function (r) { if (r.p <= 0 && r.q) sem[r.s + ', ' + r.i] = 1; }); sem = Object.keys(sem); if (sem.length) N.push(['Itens sem valor unitário', sem.slice(0, 8).join('; ') + (sem.length > 8 ? ' e mais ' + (sem.length - 8) : '') + '. Entram como R$ 0.', 1]);
        var vz = FILES.filter(function (f) { return !f.lancamentos; }).map(function (f) { return f.nome; }); if (vz.length) N.push(['Planilhas ainda sem lançamento', vz.join(', ') + '.', 1]);
        if (cfg.unidade === 'Portal Beach') N.push(['Janeiro a março de 2026', 'janeiro tem poucos dias lançados; fevereiro e março têm uma conferência só, no dia 24.', 1]);
      }
      N.forEach(function (x) { var l = el('li', x[2] ? 'conf' : ''); l.append(el('b', '', x[0] + ': '), x[1]); u.append(l); }); return u;
    }

    /* avisos do topo: o item que mais faltou no período e o que falta há mais tempo */
    function oQueFazer() {
      var EQ = S.Portal.equipe, l = porItem(doPeriodo(base())).sort(function (a, b) { return a.v - b.v; }), p = l[0], R = repetentes(base()), t = R.l.slice().sort(function (a, b) { return b.nf - a.nf || a.v - b.v; })[0];
      return [p && p.v < -.005 ? [EQ ? 'Conte primeiro' : 'O que mais faltou', T.nome(p.n), 'Faltaram ' + n0(p.q) + ' un. em ' + nomePeriodo() + ', ' + rs(-p.v) + '.'] : ['Tudo certo', 'Nenhuma falta em ' + nomePeriodo(), 'Nenhum item ficou abaixo do sistema.'], t && R.ks.length > 2 ? [EQ ? 'Descubra a causa' : 'Falta todo mês', T.nome(t.n), 'Faltou em ' + t.nf + ' dos últimos ' + R.ks.length + ' meses: ' + n0(t.q) + ' un., ' + rs(-t.v) + '.'] : null].filter(Boolean);
    }
    function desenhar() {
      var c = $('#corpo'), volta = T.ancora(); c.textContent = ''; Array.prototype.forEach.call($('#f-setor').children, function (b) { b.setAttribute('aria-pressed', String((b.dataset.v || null) === st.setor)); });
      var gs = [], sg = $('#f-grupo'); doSetor().forEach(function (r) { if (gs.indexOf(r.g) < 0) gs.push(r.g); }); if (gs.indexOf(st.g) < 0) st.g = null;
      sg.textContent = ''; [''].concat(GRUPOS.filter(function (g) { return gs.indexOf(g) >= 0; }), gs.filter(function (g) { return GRUPOS.indexOf(g) < 0; })).forEach(function (g) { var o = el('option', '', g || 'Todos'); o.value = g; sg.append(o); }); sg.value = st.g || ''; sg.closest('.ctl').hidden = gs.length < 2;
      if (!doPeriodo(base()).length) { T.avisos([]); c.append(el('p', 'vd-cartao', 'Nenhum lançamento nesse período. Escolha outro mês ou outros dias.')); return; }
      T.avisos(oQueFazer());
      [resultado(), todoMes(), grupos(), itens(),
        S.convite(st, 't1', 'Saldo por produto e dia', 'Clique aqui para ver o que faltou e sobrou de cada produto em cada dia', grade),
        S.convite(st, 't2', 'Resumo mensal', 'Clique aqui para ver as faltas, as sobras e o saldo de todos os meses', resumo),
        S.convite(st, 't3', S.Portal.equipe ? 'Pontos de atenção nos dados' : 'Como as contas são feitas', S.Portal.equipe ? 'Clique aqui para ver o que conferir nas planilhas e como as contas são feitas' : 'Clique aqui para ver de onde sai cada número', recados, S.Portal.equipe ? 'Ver pontos' : 'Ver contas')].forEach(function (x) { if (x) c.append(x); });
      volta();
    }

    var dica = el('div', 'vd-dica'); dica.hidden = true; document.body.append(dica);
    document.addEventListener('pointermove', function (e) { var t = e.target.closest && e.target.closest('[data-dica]'); if (!t) { dica.hidden = true; return; } dica.textContent = t.dataset.dica; dica.hidden = false; dica.style.left = Math.min(e.clientX + 14, innerWidth - dica.offsetWidth - 8) + 'px'; dica.style.top = (e.clientY + 18 + dica.offsetHeight > innerHeight ? e.clientY - dica.offsetHeight - 12 : e.clientY + 18) + 'px'; });
    $('#f-grupo').onchange = function (e) { st.g = e.target.value || null; desenhar(); };
    $('#f-setor').onclick = function (e) { var b = e.target.closest('button'); if (b) { st.setor = b.dataset.v || null; desenhar(); } };
    per = P({ alvo: $('#f-per'), meses: function () { return meses().map(function (k) { return { v: k, ano: +k.slice(0, 4), mes: +k.slice(5), parcial: andando(k) }; }); }, valor: function () { return st.mes; }, mudar: function (v) { st.mes = v; st.dias = null; desenhar(); }, atalhos: function () { return [{ v: 'ALL', nome: 'Todos os meses' }]; },
      dias: { min: function () { return ALL.reduce(function (m, r) { return r.d && r.d < m ? r.d : m; }, '9999-12-31'); }, max: function () { return ultimoDia(ALL); }, valor: function () { return st.dias; }, escolher: function (a, b) { st.dias = [a, b]; desenhar(); } } });
    async function ler(aoVivo) {
      if (ocupado) return; ocupado = true; $('#reload').disabled = true; $('#live').textContent = aoVivo ? 'Lendo as planilhas no Google…' : 'Lendo as planilhas…';
      try {
        if (aoVivo) S.planilha.aoVivoUmaVez(); var d = await S.planilha.lerFonte('faltas-pdvs'); montar(S.faltasPdvs._parse(d.arquivos.map(function (a) { return { title: a.nome, abas: a.abas || {} }; })));
        if (!ALL.length) { $('#corpo').textContent = ''; $('#corpo').append(el('p', 'vd-cartao', 'Nenhum lançamento nas planilhas.')); }
        else { if (!st.mes || (st.mes !== 'ALL' && meses().indexOf(st.mes) < 0)) st.mes = mesFechado(); per.desenhar(); desenhar(); }
        var u = ultimoDia(ALL); $('#live').textContent = S.planilha.carimbo() + (u ? '. Lançamentos até ' + dm(u) : '');
      } catch (e) { console.error(e); $('#live').textContent = 'Não consegui ler as planilhas: ' + e.message + (ALL.length ? ' Mostrando a última leitura que funcionou.' : ''); }
      finally { ocupado = false; $('#reload').disabled = false; }
    }
    $('#reload').onclick = function () { ler(true); }; ler(false);
    return { estado: st, desenhar: desenhar };   // para conferência
  };
}(window.Soberano = window.Soberano || {}));
