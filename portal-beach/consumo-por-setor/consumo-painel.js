/* ==========================================================================
   Soberano.painelConsumo: a tela do Consumo por Setor.
   A conta do período e como ela se divide; o custo por PAX; o que mudou; os
   insumos (grupos e itens); os dias. Cada bloco responde uma pergunta só. Ver notas.md.
   A leitura das planilhas e as regras são as de consumo-leitura.js.
   Requer: portal-banco, leitura-planilha, config-dados, consumo-leitura, tema, periodo e blocos.
   ========================================================================== */
(function (S) {
  'use strict';
  var T = S.tema, P = S.periodo, C = S.consumo, MB = C.MBYKEY;
  /* As quatro partes da conta. 3 Corações é do Café da manhã; Buffet é da Cozinha. */
  var PARTE = { CAFE: ['Café da manhã', 'cafe'], COR: ['3 Corações', 'cor'], COZ: ['Cozinha', 'coz'], BUF: ['Proteínas Buffet', 'buf'] };
  var DENTRO = { CAFE: ['CAFE', 'COR'], COZ: ['COZ', 'BUF'], COR: ['COR'], BUF: ['BUF'] };
  var OBJ = { 'CEREAIS ETC': 'saco', FRIOS: 'queijo', HORTIFRUTI: 'tomate', POLPAS: 'suco', LIMPEZA: 'borrifador', BEBIDAS: 'garrafa', '3 CORAÇÕES': 'xicara', 'PROTEÍNAS (BUFFET)': 'bife' };
  var CORG = '3 CORAÇÕES', SEM = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
  var $ = function (s) { return document.querySelector(s); };
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; if (t === 'button') e.type = 'button'; return e; }
  function r0(v) { return (v < 0 ? '−' : '') + 'R$ ' + Math.round(Math.abs(v)).toLocaleString('pt-BR'); }
  function r2(v) { return 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function n1(v) { return v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }); }
  function n0(v) { return Math.round(v).toLocaleString('pt-BR'); }
  function mil(v) { return Math.abs(v) >= 1000 ? n1(v / 1000) + ' mil' : n0(v); }
  function soma(l, f) { return l.reduce(function (t, x) { return t + f(x); }, 0); }
  function dois(n) { return ('0' + n).slice(-2); }
  function dm(iso) { return iso.slice(8) + '/' + iso.slice(5, 7); }
  function sem(iso) { return (new Date(iso + 'T12:00').getDay() + 6) % 7; }
  function norm(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase(); }
  function nomeG(g) { return g === CORG ? '3 Corações' : g === C.BUFG ? 'Proteínas Buffet' : C.grp(g); }
  function secao(t, sub) { var s = el('section', 'vd-cartao'), c = el('header', 'vd-cab'), x = el('div'); x.append(el('h2', '', t)); if (sub) x.append(el('p', '', sub)); c.append(x); s.append(c); s.cab = c; return s; }
  /* custo que sobe é ruim: a cor é a contrária das Vendas */
  function chip(v, a, texto) { if (!(a > 0)) return el('span'); var p = v / a - 1; return el('span', 'vd-chip ' + (Math.abs(p) < .005 ? 'igual' : p > 0 ? 'cai' : 'sobe'), Math.abs(p) < .005 ? 'igual' + (texto || '') : (p > 0 ? '▲ ' : '▼ ') + n1(Math.abs(p) * 100) + '%' + (texto || '')); }

  S.painelConsumo = function (cfg) {
    var D = null, L = [], COR = [], MES = {}, CONF = {}, ocupado = false, per;
    var st = { mes: null, tocado: false, dias: null, setor: 'ALL', g: null, item: null, dia: 'custo', mudou: false, todos: false };
    try { CONF = JSON.parse(localStorage.getItem('conf-v1') || '{}') || {}; } catch (e) { CONF = {}; }

    /* ---------- dados: uma linha por item, parte da conta e mês ---------- */
    function montar(arquivos) {
      var g = C._juntar(arquivos), falha = '', buf = [];
      if (g.buf.length) { try { buf = C._parseBuf(g.buf, []); } catch (e) { falha = e.message; } }
      D = C._buildData(g.cafe, g.coz, []); COR = C._parseCor(g.cor); MES = {}; L = [];
      D.meses.forEach(function (m) { MES[m.k] = m; m.id = MB[m.k][4] + '-' + dois(MB[m.k][3]); });
      function linha(parte, nome, un, grupo, m) { L.push({ parte: parte, set: parte === 'COR' ? 'CAFE' : parte === 'BUF' ? 'COZ' : parte, n: nome, nome: parte === 'COR' ? nome : C.title(nome), u: un, g: grupo, m: m }); }
      ['CAFE', 'COZ'].forEach(function (s) { D.setores[s].forEach(function (it) { linha(s, it.n, it.u, it.g, it.m); }); });
      buf.forEach(function (it) { var m = {}; D.meses.forEach(function (x) { if (it.m[x.k]) m[x.k] = it.m[x.k]; }); linha('BUF', it.n, 'KG', C.BUFG, m); });
      C.PROD.forEach(function (p, i) { var m = {}; COR.forEach(function (c) { if (!MES[c.k]) return; var d = new Array(31).fill(0); c.d.forEach(function (r, j) { d[j] = r[1 + i] || 0; }); m[c.k] = { d: d, p: c.preco[i] || 0 }; }); if (Object.keys(m).some(function (k) { return m[k].d.some(Number); })) linha('COR', p, 'KG', CORG, m); });
      L.forEach(function (x) { x.key = x.set + '|' + x.n.toUpperCase() + (x.parte === 'COR' ? '|COR' : ''); });
      return falha;
    }
    function ks() { return D.meses.map(function (m) { return m.k; }); }
    function iso(k, j) { return MES[k].id + '-' + dois(j + 1); }
    function ultimo() { return D.meses[D.meses.length - 1].k; }
    function fechados() { var l = ks().filter(function (k) { return !MES[k].parcial; }); return l.length ? l : ks(); }
    function mesFechado() { var l = fechados(); return l[l.length - 1]; }
    function ano() { var l = fechados(), a = MES[mesFechado()].ano; return l.filter(function (k) { return MES[k].ano === a; }); }
    function nomeMes(k) { return MES[k].nome.toLowerCase(); }

    /* ---------- período: sempre uma faixa [de, até] ---------- */
    function doMes(k) { return [iso(k, 0), iso(k, MES[k].ate - 1)]; }
    function sel() { return st.mes === 'ACUM' ? ano() : st.mes === 'ULT3' ? fechados().slice(-3) : [st.mes]; }
    function faixa() { if (st.dias) return st.dias; var l = sel(); return [doMes(l[0])[0], doMes(l[l.length - 1])[1]]; }
    function mesesDe(f) { return ks().filter(function (k) { return iso(k, 0) <= f[1] && iso(k, MES[k].dias - 1) >= f[0]; }); }
    function diasDe(f) { var l = []; mesesDe(f).forEach(function (k) { for (var j = 0; j < MES[k].ate; j++) { var d = iso(k, j); if (d >= f[0] && d <= f[1]) l.push({ k: k, j: j, iso: d }); } }); return l; }
    /* o mês em andamento e a escolha por dias comparam com os mesmos dias do mês de antes */
    function antes() {
      if (!st.dias && (st.mes === 'ACUM' || st.mes === 'ULT3')) return null;
      var f; if (!st.dias && !MES[st.mes].parcial) { var i = ks().indexOf(st.mes); return i > 0 ? doMes(ks()[i - 1]) : null; }
      f = P.mesmosDias(faixa(), -1); return f[0] >= iso(ks()[0], 0) ? f : null;
    }
    function nomeDe(f) { var k = mesesDe(f); return k.length === 1 && f[0] === doMes(k[0])[0] && f[1] === doMes(k[0])[1] && !MES[k[0]].parcial ? nomeMes(k[0]) : P.nome(f[0], f[1]); }
    function nomePeriodo() { if (st.dias) return P.nome(st.dias[0], st.dias[1]); var l = sel(); return l.length > 1 ? MES[l[0]].nome + ' a ' + nomeMes(l[l.length - 1]) : MES[l[0]].nome + (MES[l[0]].parcial ? ', até dia ' + MES[l[0]].ate : ''); }

    /* ---------- contas ---------- */
    function partes() { return st.setor === 'ALL' ? ['CAFE', 'COR', 'COZ', 'BUF'] : DENTRO[st.setor]; }
    function doSetor(x) { return partes().indexOf(x.parte) >= 0; }
    function naTela(x) { return doSetor(x) && (!st.g || x.g === st.g); }   // o grupo da barra vale para a página toda
    function conta(l, f) { var q = 0, c = 0, nd = 0; mesesDe(f).forEach(function (k) { var ini = iso(k, 0), a = Math.max(0, f[0] > ini ? +f[0].slice(8) - 1 : 0), z = f[1] < iso(k, 30) && f[1].slice(0, 7) === MES[k].id ? +f[1].slice(8) - 1 : 30; l.forEach(function (x) { var m = x.m[k]; if (!m) return; for (var j = a; j <= z; j++) { var v = m.d[j]; if (v) { q += v; c += v * m.p; nd++; } } }); }); return { q: q, c: c, nd: nd }; }
    function custo(ps, f) { return conta(L.filter(function (x) { return ps.indexOf(x.parte) >= 0 && (!st.g || x.g === st.g); }), f).c; }
    /* Pessoas de um setor num mês. O mês inteiro usa o total da planilha. Parte do mês: os dias
       escolhidos; na Cozinha, com os mesmos extras que a planilha soma e a parte dos funcionários. */
    function pessoas(s, k, f) {
      var j0 = f[0] > iso(k, 0) ? +f[0].slice(8) - 1 : 0, j1 = f[1].slice(0, 7) === MES[k].id ? +f[1].slice(8) - 1 : 30, ate = MES[k].ate, todo = j0 === 0 && j1 >= ate - 1;
      function dia(d) { var t = 0; for (var j = j0; j <= j1; j++) t += d[j] || 0; return t; }
      if (s === 'CAFE' || s === 'COR') { var c = COR.filter(function (m) { return m.k === k; })[0]; if (c && c.pax > 0) return todo ? c.pax : dia(c.d.map(function (r) { return r[0]; })); return todo ? D.pax[k].total : dia(D.pax[k].dia); }
      var z = D.cz[k]; if (!z || !(z.pax > 0)) return 0; if (todo) return z.pax + z.func;
      var t = soma(z.d, Number), n = Math.min(j1, ate - 1) - j0 + 1; return Math.round(dia(z.d) * (t > 0 ? z.pax / t : 1)) + Math.round(z.func * n / (ate || 1));
    }
    /* custo por pessoa: só entram os meses que têm pessoas lançadas */
    function porPessoa(ps, f) { var c = 0, n = 0; mesesDe(f).forEach(function (k) { var p = pessoas(ps[0], k, f); if (p > 0) { n += p; c += custo(ps, [f[0] > iso(k, 0) ? f[0] : iso(k, 0), f[1] < iso(k, 30) && f[1].slice(0, 7) === MES[k].id ? f[1] : iso(k, MES[k].dias - 1)]); } }); return { v: n > 0 ? c / n : 0, n: n }; }
    /* itens na tela, com o que é da Cozinha e do Buffet no mesmo nome somado */
    function itens(f) {
      var m = {}; L.filter(naTela).forEach(function (x) { (m[x.key] = m[x.key] || { key: x.key, nome: x.nome, u: x.u, set: x.set, g: x.g, l: [], gs: {} }).l.push(x); m[x.key].gs[x.g] = 1; });
      return Object.keys(m).map(function (k) { var i = m[k], c = conta(i.l, f); i.q = c.q; i.c = c.c; i.nd = c.nd; i.pr = c.q ? c.c / c.q : 0; return i; });
    }
    function cor(p) { return 'cs-' + PARTE[p][1]; }

    /* ---------- 1. a conta ---------- */
    function aConta() {
      var f = faixa(), fa = antes(), t = custo(partes(), f), nd = diasDe(f).length, s = el('section', 'vd-cartao cs-conta'), e = el('div');
      e.append(el('span', 'vd-rotulo', nomePeriodo() + (st.g ? ', ' + nomeG(st.g) : '')), el('strong', 'vd-numero', r0(t)));
      if (fa) { var a = custo(partes(), fa), p = el('p', 'cs-frase'); p.append(chip(t, a), el('span', '', ' ' + (t >= a ? r0(t - a) + ' a mais que ' : r0(a - t) + ' a menos que ') + nomeDe(fa))); e.append(p); }
      e.append(el('p', 'cs-dia', r0(nd ? t / nd : 0) + ' por dia, em ' + nd + (nd === 1 ? ' dia' : ' dias')));
      var ps = partes().map(function (x) { return { p: x, c: custo([x], f) }; }).filter(function (x) { return x.c > .5; });
      if (ps.length > 1) {
        /* arredonda para a soma dar 100: quem tem a maior sobra leva o real que falta */
        ps.forEach(function (x) { x.e = x.c / t * 100; x.r = Math.floor(x.e); }); ps.slice().sort(function (a, b) { return (b.e - b.r) - (a.e - a.r); }).slice(0, 100 - soma(ps, function (x) { return x.r; })).forEach(function (x) { x.r++; });
        e.append(el('h3', '', 'De cada R$ 100 gastos')); var b = el('div', 'cs-faixa'), u = el('div', 'cs-partes');
        ps.forEach(function (x) {
          var i = el('i', cor(x.p)); i.style.flexGrow = x.c; b.append(i);
          var k = el('button'); k.append(el('i', cor(x.p)), el('span', '', PARTE[x.p][0]), el('b', '', 'R$ ' + x.r), el('small', '', r0(x.c))); k.setAttribute('aria-label', PARTE[x.p][0] + ': ' + r0(x.c) + '. Ver ' + PARTE[x.p][0] + '.'); k.onclick = function () { setor(x.p); }; u.append(k);
        });
        e.append(b, u);
      }
      s.append(e, meses()); return s;
    }
    /* as mesmas cores da divisão ao lado, que serve de legenda */
    function meses() {
      var d = el('div', 'cs-meses'), l = ks().slice(-12).map(function (k) { var v = partes().map(function (p) { return { p: p, c: custo([p], doMes(k)) }; }); return { k: k, v: v, t: soma(v, function (x) { return x.c; }) }; }), mx = Math.max.apply(null, l.map(function (x) { return x.t; })) || 1, c = el('div', 'cs-colunas'), f = faixa();
      d.append(el('h3', '', 'Custo por mês, em R$. Clique para trocar.'));
      l.forEach(function (x) {
        var on = !st.dias && sel().indexOf(x.k) >= 0, b = el('button', on ? 'on' : ''), t = el('div', 'cs-torre'), p = el('div', 'cs-pilha' + (MES[x.k].parcial ? ' parcial' : '')); p.style.height = x.t / mx * 100 + '%';
        p.append(el('span', '', mil(x.t))); x.v.slice().reverse().forEach(function (y) { if (y.c <= .5) return; var i = el('i', cor(y.p)); i.style.flexGrow = y.c; p.append(i); }); t.append(p);
        b.append(t, el('small', '', MES[x.k].nome.slice(0, 3).toLowerCase() + (MES[x.k].parcial ? ', até ' + MES[x.k].ate : ''))); b.setAttribute('aria-label', MES[x.k].nome + ': ' + r0(x.t)); b.dataset.dica = MES[x.k].nome + '\n' + x.v.filter(function (y) { return y.c > .5; }).map(function (y) { return PARTE[y.p][0] + ': ' + r0(y.c); }).join('\n') + '\nTotal: ' + r0(x.t); b.onclick = function () { escolheMes(x.k); }; c.append(b);
      });
      d.append(c); return d;
    }

    /* ---------- 2. quanto custou cada pessoa ---------- */
    function pessoa() {
      var g = el('div', 'cs-pessoas'), f = faixa(), fa = antes(), lista = (st.setor === 'ALL' ? ['CAFE', 'COZ'] : [st.setor]).filter(function (s) { return !st.g || custo(DENTRO[s], f) > .5; }); if (lista.length === 1) g.classList.add('um');
      lista.forEach(function (s) {
        var ps = DENTRO[s], x = porPessoa(ps, f), a = fa ? porPessoa(ps, fa) : null, c = el('section', 'vd-cartao cs-pessoa'), e = el('div', 'cs-pessoa-fala'), im = new Image(); im.alt = ''; im.src = cfg.objetos + (s === 'CAFE' || s === 'COR' ? 'xicara' : s === 'BUF' ? 'bife' : 'panela') + '.webp';
        e.append(im, el('span', 'vd-rotulo', PARTE[s][0] + (st.g ? ', ' + nomeG(st.g) : '') + ': custo por PAX'), el('strong', '', x.v ? r2(x.v) : 'Sem PAX lançado'));
        if (x.v && a && a.v) { var p = el('p', 'cs-frase'); p.append(chip(x.v, a.v), el('span', '', ' contra ' + nomeDe(fa))); e.append(p); }
        if (x.n) e.append(el('p', 'cs-dia', n0(x.n) + (s === 'COZ' || s === 'BUF' ? ' PAX, com funcionários' : ' PAX')));
        c.append(e);
        var l = ks().slice(-12).map(function (k) { return { k: k, v: ps.map(function (p) { var n = pessoas(ps[0], k, doMes(k)); return { p: p, v: n ? custo([p], doMes(k)) / n : 0 }; }) }; }); l.forEach(function (y) { y.t = soma(y.v, function (z) { return z.v; }); });
        var mx = Math.max.apply(null, l.map(function (y) { return y.t; })) || 1, w = el('div', 'cs-mini');
        l.forEach(function (y) { var on = !st.dias && sel().indexOf(y.k) >= 0, b = el('div', 'cs-mini-mes' + (on ? ' on' : '')), t = el('div', 'cs-torre'), q = el('div', 'cs-pilha' + (MES[y.k].parcial ? ' parcial' : '')); q.style.height = y.t / mx * 100 + '%'; q.append(el('span', '', y.t ? 'R$ ' + n1(y.t) : '')); y.v.slice().reverse().forEach(function (z) { if (z.v <= .005) return; var i = el('i', cor(z.p)); i.style.flexGrow = z.v; q.append(i); }); t.append(q); b.append(t, el('small', '', MES[y.k].nome.slice(0, 3).toLowerCase())); b.dataset.dica = MES[y.k].nome + '\n' + y.v.map(function (z) { return PARTE[z.p][0] + ': ' + r2(z.v); }).join('\n'); w.append(b); });
        c.append(w); var pb = primeiroBuffet(); if (s === 'COZ' && pb && ks().indexOf(pb) > 0) c.append(el('p', 'cs-nota', 'Inclui as Proteínas Buffet, lançadas a partir de ' + nomeMes(pb) + ': por isso a subida.'));
        g.append(c);
      });
      return g;
    }
    function primeiroBuffet() { return ks().filter(function (k) { return custo(['BUF'], doMes(k)) > .5; })[0]; }

    /* ---------- 3. o que mudou, e por quê ---------- */
    function porque(x) {
      var u = ' ' + C.un(x.u), dq = (x.q - x.aq) * x.apr, dp = (x.pr - x.apr) * x.q; if (!x.aq) return 'Não teve saída antes'; if (!x.q) return 'Não teve saída agora';
      return Math.abs(dq) >= Math.abs(dp) ? 'Usou ' + (x.q > x.aq ? 'mais' : 'menos') + ': de ' + n1(x.aq) + ' para ' + n1(x.q) + u : 'Preço ' + (x.pr > x.apr ? 'subiu' : 'caiu') + ': de ' + r2(x.apr) + ' para ' + r2(x.pr) + ' por' + u;
    }
    function mudou() {
      var fa = antes(); if (!fa) return null; var A = {}; itens(fa).forEach(function (x) { A[x.key] = x; });
      var l = itens(faixa()).map(function (x) { var a = A[x.key]; x.a = a.c; x.aq = a.q; x.apr = a.pr; x.d = x.c - a.c; return x; }), s = secao('O que subiu e o que caiu desde ' + nomeDe(fa), 'Os insumos que mais mexeram no custo, e o motivo.'), g = el('div', 'mt-duas'), n = st.mudou ? 10 : 5;
      [['Subiram', 1, 'cai'], ['Caíram', -1, 'sobe']].forEach(function (t) {
        var c = el('div'), z = l.filter(function (x) { return x.d * t[1] > .5; }).sort(function (a, b) { return (b.d - a.d) * t[1]; }), mx = z.length ? Math.abs(z[0].d) : 1; c.append(el('h3', '', t[0] + ' ' + r0(soma(z, function (x) { return Math.abs(x.d); })) + ' em ' + z.length + ' insumos')); if (!z.length) c.append(el('p', 'vd-vazio', 'Nada.'));
        z.slice(0, n).forEach(function (x) { var r = el('button', 'cs-mud'), a = el('span', 'cs-mud-nome'), b = el('span', 'vd-item-barra'), i = el('i', t[2]); a.append(el('b', '', x.nome), el('small', '', porque(x))); i.style.width = Math.max(2, Math.abs(x.d) / mx * 100) + '%'; b.append(i); r.append(a, b, el('b', t[2], (t[1] > 0 ? '+' : '−') + r0(Math.abs(x.d)))); r.onclick = function () { abreItem(x.key); }; c.append(r); });
        g.append(c);
      });
      s.append(g); var b = el('button', 'vd-mais', st.mudou ? 'Mostrar só os 5 maiores' : 'Ver os 10 maiores'); b.onclick = function () { st.mudou = !st.mudou; desenhar(); }; s.append(b); return s;
    }

    /* ---------- 4. a despensa: grupos, itens e o item escolhido ---------- */
    function despensa() {
      var f = faixa(), fa = antes(), s = secao('Custo por grupo de insumos', 'Clique num grupo para ver os insumos dele.'), G = {}, t = 0; s.id = 'cs-despensa';
      L.filter(doSetor).forEach(function (x) { var o = G[x.g] || (G[x.g] = { g: x.g, l: [] }); o.l.push(x); });
      var gs = Object.keys(G).map(function (k) { var o = G[k]; o.c = conta(o.l, f).c; o.a = fa ? conta(o.l, fa).c : 0; t += o.c; return o; }).filter(function (o) { return o.c > .5; }).sort(function (a, b) { return b.c - a.c; });
      if (st.g && !gs.some(function (o) { return o.g === st.g; })) st.g = null;
      if (gs.length > 1) {
        var g = el('div', 'vd-grupos cs-grupos');
        gs.forEach(function (o) { var b = el('button', 'vd-grupo'), im = new Image(), bar = el('span', 'vd-parte'), i = el('i'), pe = el('span', 'vd-grupo-pe'), n = OBJ[o.g] || 'saco'; b.setAttribute('aria-pressed', String(st.g === o.g)); im.alt = ''; im.src = cfg.objetos + n + '.webp'; i.style.width = Math.max(2, o.c / t * 100) + '%'; bar.append(i); if (fa && o.a > 50) pe.append(chip(o.c, o.a)); pe.append(el('small', '', n0(o.c / t * 100) + '% do custo')); b.append(im, el('span', 'vd-grupo-nome', nomeG(o.g)), el('strong', '', o.c >= 1000 ? 'R$ ' + mil(o.c) : r0(o.c)), pe, bar); b.onclick = function () { st.g = st.g === o.g ? null : o.g; st.item = null; st.todos = false; desenhar(); }; g.append(b); });
        s.append(g);
      }
      var par = el('div', 'cs-par'), esq = el('div'), dir = el('div', 'cs-item'), cab = el('div', 'cs-busca'), corpo = el('div');
      cab.append(el('h3', '', 'Insumos de maior custo' + (st.g ? ': ' + nomeG(st.g) : ''))); if (st.g) { var x = el('button', 'vd-limpa', 'Ver todos os grupos'); x.onclick = function () { st.g = null; st.item = null; desenhar(); }; cab.append(x); }
      esq.append(cab, corpo); par.append(esq, dir); s.append(par);
      var l = itens(f).filter(function (i) { return i.c > 0 && (!st.g || i.gs[st.g]); }).sort(function (a, b) { return b.c - a.c; }), mx = l.length ? l[0].c : 1;
      if (!st.item || !itens(f).some(function (i) { return i.key === st.item; }) || (st.g && !l.some(function (i) { return i.key === st.item; }))) st.item = l.length ? l[0].key : null;
      function pinta() {
        corpo.textContent = '';
        l.slice(0, 10).forEach(function (i) { var r = el('button', 'cs-linha'), a = el('span', 'cs-mud-nome'), b = el('span', 'vd-item-barra'), w = el('i', 'cs-' + (i.set === 'CAFE' ? 'cafe' : 'coz')); r.setAttribute('aria-pressed', String(st.item === i.key)); a.append(el('b', '', i.nome), el('small', '', n1(i.q) + ' ' + C.un(i.u) + (st.setor === 'ALL' ? ', ' + (i.set === 'CAFE' ? 'Café da manhã' : 'Cozinha') : ''))); w.style.width = Math.max(1.5, i.c / mx * 100) + '%'; b.append(w); var v = el('span', 'vd-item-valor'); v.append(el('b', '', r0(i.c)), el('small', '', n1(i.c / (t || 1) * 100) + '%')); r.append(a, b, v); r.onclick = function () { st.item = i.key; pinta(); oItem(); if (innerWidth <= 1040) dir.scrollIntoView({ behavior: 'smooth', block: 'center' }); }; corpo.append(r); });
      }
      /* todos os insumos do setor, do que mais custou no ano para o que menos custou */
      function escolha() {
        var sl = el('select'); sl.setAttribute('aria-label', 'Escolher o insumo'); var tudo = itens([doMes(ks()[0])[0], doMes(ultimo())[1]]);
        ['CAFE', 'COZ'].forEach(function (x) { var o = tudo.filter(function (i) { return i.set === x && i.c > 0; }).sort(function (a, b) { return b.c - a.c; }); if (!o.length) return; var g = el('optgroup'); g.label = PARTE[x][0]; o.forEach(function (i) { var p = el('option', '', i.nome); p.value = i.key; g.append(p); }); sl.append(g); });
        sl.value = st.item; sl.onchange = function () { st.item = sl.value; pinta(); oItem(); $('.cs-item select').focus(); }; return sl;
      }
      function oItem() {
        dir.textContent = ''; dir.append(el('h3', '', 'Consumo de um insumo'), escolha()); var i = itens(f).filter(function (y) { return y.key === st.item; })[0]; if (!i) return;
        var u = ' ' + C.un(i.u), ms = ks().slice(-12).map(function (k) { return { k: k, x: conta(i.l, doMes(k)) }; }), m1 = Math.max.apply(null, ms.map(function (y) { return y.x.q; })) || 1, c = el('div', 'cs-mini alta');
        dir.append(el('p', 'cs-dia', (i.q ? n1(i.q) + u + ' por ' + r0(i.c) + ', ' + r2(i.pr) + ' por' + u : 'Sem saída neste período') + '.')); dir.append(el('h4', '', 'Por mês, em' + u));
        ms.forEach(function (y) { var on = !st.dias && sel().indexOf(y.k) >= 0, b = el('div', 'cs-mini-mes' + (on ? ' on' : '')), t2 = el('div', 'cs-torre'), q = el('div', 'cs-pilha' + (MES[y.k].parcial ? ' parcial' : '')), j = el('i', 'cs-' + (i.set === 'CAFE' ? 'cafe' : 'coz')); q.style.height = y.x.q / m1 * 100 + '%'; j.style.flexGrow = 1; q.append(el('span', '', y.x.q ? n1(y.x.q) : '0'), j); t2.append(q); b.append(t2, el('small', '', MES[y.k].nome.slice(0, 3).toLowerCase())); b.dataset.dica = MES[y.k].nome + '\n' + n1(y.x.q) + u + '\n' + r0(y.x.c) + '\n' + y.x.nd + ' dias com saída'; c.append(b); }); dir.append(c);
        var ds = diasDe(f).slice(-62), v = ds.map(function (d) { return conta(i.l, [d.iso, d.iso]); }), m2 = Math.max.apply(null, v.map(function (y) { return y.q; })) || 1, h = el('div', 'cs-tiras');
        dir.append(el('h4', '', 'Por dia, em' + u + ' (maior: ' + n1(m2) + ')')); ds.forEach(function (d, n) { var b = el('span'), j = el('i', 'cs-' + (i.set === 'CAFE' ? 'cafe' : 'coz')); j.style.height = v[n].q ? Math.max(3, v[n].q / m2 * 100) + '%' : '0'; b.append(j); b.dataset.dica = dm(d.iso) + ': ' + n1(v[n].q) + u + '\n' + r0(v[n].c); h.append(b); }); dir.append(h); var pe = el('div', 'cs-tiras-pe'); if (ds.length) pe.append(el('small', '', dm(ds[0].iso)), el('small', '', dm(ds[ds.length - 1].iso))); dir.append(pe);
      }
      pinta(); oItem(); return s;
    }
    function abreItem(k) { st.g = null; st.item = k; desenhar(); var d = $('#cs-despensa .cs-item'); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'center' }); }

    /* ---------- 5. dia por dia ---------- */
    function calendario() {
      var f = faixa(), ds = diasDe(f), op = [['custo', 'Custo total']], s, seg = el('div', 'seg'); if (!ds.length) return null;
      (st.setor === 'ALL' ? ['CAFE', 'COZ'] : [st.setor]).forEach(function (x) { op.push([x, st.setor === 'ALL' ? (x === 'CAFE' ? 'Café' : 'Cozinha') + ' por PAX' : 'Custo por PAX']); }); if (!op.some(function (o) { return o[0] === st.dia; })) st.dia = 'custo';
      s = secao('Custo por dia', (st.dia === 'custo' ? 'Tudo o que foi gasto no dia, em mil reais' : 'Quanto custou cada PAX ' + (st.dia === 'COZ' || st.dia === 'BUF' ? 'da Cozinha' : 'do Café da manhã') + ' no dia') + '. Quanto mais escuro, mais caro.');
      op.forEach(function (o) { var b = el('button', '', o[1]); b.setAttribute('aria-pressed', String(st.dia === o[0])); b.onclick = function () { st.dia = o[0]; desenhar(); }; seg.append(b); }); s.cab.append(seg);
      var l = ds.map(function (d) { var r = [d.iso, d.iso]; return { iso: d.iso, v: st.dia === 'custo' ? custo(partes(), r) : porPessoa(DENTRO[st.dia], r).v }; }), vs = l.map(function (d) { return d.v; }).filter(function (v) { return v > 0; }), mx = Math.max.apply(null, vs.concat([0])), mn = Math.min.apply(null, vs.concat([mx])), g = el('div', 'vd-cal-par'), esq = el('div'), dir = el('div');
      var por = {}; l.forEach(function (d) { por[d.iso] = d; });
      mesesDe(f).slice(-3).forEach(function (k, _, z) {
        if (z.length > 1) esq.append(el('h3', '', MES[k].nome)); var c = el('div', 'vd-cal'); SEM.forEach(function (n) { c.append(el('span', 'vd-cal-dia', n.slice(0, 3))); }); for (var i = 0; i < sem(iso(k, 0)); i++) c.append(el('span'));
        for (i = 0; i < MES[k].dias; i++) { var d = por[iso(k, i)], q = el('div', 'vd-cel' + (d && d.v ? '' : ' nada')); q.append(el('small', '', i + 1)); if (d && d.v) { var x = mx > mn ? (d.v - mn) / (mx - mn) : 1, pct = [8, 22, 38, 72, 94][Math.min(4, Math.floor(x * 5))]; q.style.background = 'color-mix(in srgb, var(--t-texto) ' + pct + '%, #fff)'; if (pct > 48) q.classList.add('escuro'); var vl = el('b'), casas = st.dia === 'custo' ? 1 : 2; vl.append(el('span', 'cs-cifra', 'R$ '), (st.dia === 'custo' ? d.v / 1000 : d.v).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })); if (st.dia === 'custo') vl.append(el('span', 'cs-mil', ' mil')); q.append(vl); q.dataset.dica = SEM[sem(d.iso)] + ', ' + dm(d.iso) + '\n' + partes().map(function (p) { return PARTE[p][0] + ': ' + r0(custo([p], [d.iso, d.iso])); }).join('\n'); } c.append(q); }
        esq.append(c);
      });
      if (l.length >= 7) {
        var md = SEM.map(function (n, k) { var x = l.filter(function (d) { return d.v > 0 && sem(d.iso) === k; }); return { n: n, v: x.length ? soma(x, function (d) { return d.v; }) / x.length : 0 }; }), top = md.slice().sort(function (a, b) { return b.v - a.v; })[0], ba = md.filter(function (x) { return x.v; }).sort(function (a, b) { return a.v - b.v; })[0], fm = function (v) { return st.dia === 'custo' ? r0(v) : r2(v); };
        if (ba) { dir.append(el('p', 'vd-conclui', top.n.charAt(0).toUpperCase() + top.n.slice(1) + ' é o dia mais caro: ' + fm(top.v) + ' em média, ' + n0((top.v / ba.v - 1) * 100) + '% a mais que ' + ba.n + '.')); md.forEach(function (x) { var r = el('div', 'vd-sem-l' + (x === top ? ' on' : '')), t = el('span'), i = el('i'); i.style.width = x.v / top.v * 100 + '%'; t.append(i); r.append(el('span', '', x.n), t, el('b', '', fm(x.v))); dir.append(r); }); }
      }
      g.append(esq, dir); s.append(g); return s;
    }

    /* ---------- 6. só a equipe: lançamentos para conferir ---------- */
    function mediana(a) { var s = a.slice().sort(function (x, y) { return x - y; }), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; }
    /* saída de 4 vezes ou mais o normal do item no mês, e R$ 150 ou mais acima dele */
    function estranhos() {
      var f = faixa(), out = [];
      itens(f).forEach(function (i) { mesesDe(f).forEach(function (k) { var d = new Array(31).fill(0), c = 0, q = 0; i.l.forEach(function (x) { var m = x.m[k]; if (m) m.d.forEach(function (v, j) { d[j] += v; q += v; c += v * m.p; }); }); var nz = d.filter(function (v) { return v > 0; }); if (nz.length < 5) return; var md = mediana(nz), p = c / q; d.forEach(function (v, j) { if (v >= 4 * md && (v - md) * p >= 150 && iso(k, j) >= f[0] && iso(k, j) <= f[1]) out.push({ s: i.set, mes: k, dia: j + 1, n: i.nome, u: i.u, q: v, med: md, imp: Math.round((v - md) * p), iso: iso(k, j) }); }); }); });
      return out.sort(function (a, b) { return b.imp - a.imp; });
    }
    function id(o) { return [o.s, o.mes, o.dia, norm(o.n).replace(/[^A-Z0-9]+/g, '_'), String(o.q).replace('.', 'p')].join('_'); }
    function conferir() {
      if (!S.Portal.equipe) return null; var O = estranhos(), pend = O.filter(function (o) { return !CONF[id(o)]; }), feito = O.length - pend.length; if (!O.length) return null;
      var s = el('section', 'vd-cartao cs-conferir so-equipe'), g = el('div', 'cs-erros'); s.append(el('h2', '', pend.length ? pend.length + (pend.length === 1 ? ' lançamento' : ' lançamentos') + ' para conferir' : 'Tudo conferido'), el('p', '', pend.length ? 'Muito acima do normal do item: pode ser erro de digitação. Marque depois de olhar na planilha. A marcação fica só neste navegador.' : 'Os lançamentos fora do normal deste período já foram olhados.'));
      (st.feitos ? O : pend).forEach(function (o) { var l = el('label'), c = el('input'), t = el('span'); c.type = 'checkbox'; c.checked = !!CONF[id(o)]; c.onchange = function () { if (c.checked) CONF[id(o)] = { at: Date.now() }; else delete CONF[id(o)]; try { localStorage.setItem('conf-v1', JSON.stringify(CONF)); } catch (e) { } desenhar(); }; t.append(el('b', '', o.n), el('small', '', dm(o.iso) + ': ' + n1(o.q) + ' ' + C.un(o.u) + '. O normal é ' + n1(o.med) + '.')); l.append(c, t, el('b', 'cai', '+' + r0(o.imp))); g.append(l); });
      s.append(g); if (feito) { var b = el('button', 'vd-mais', st.feitos ? 'Esconder os conferidos' : 'Ver ' + (feito === 1 ? 'o que já foi conferido' : 'os ' + feito + ' já conferidos')); b.onclick = function () { st.feitos = !st.feitos; desenhar(); }; s.append(b); } return s;
    }

    /* ---------- 7. o que abre com clique ---------- */
    function tabela(cab, linhas, pe) { var w = el('div', 'vd-rola'), t = el('table'), h = t.createTHead().insertRow(); cab.forEach(function (c) { h.append(el('th', '', c)); }); var b = t.createTBody(); linhas.forEach(function (l) { var r = b.insertRow(); l.forEach(function (x) { r.insertCell().textContent = x; }); }); if (pe) { var r = t.createTFoot().insertRow(); pe.forEach(function (x) { r.insertCell().textContent = x; }); } w.append(t); return w; }
    function porMes() {
      var ps = partes(), ss = st.setor === 'ALL' ? ['CAFE', 'COZ'] : [st.setor];
      function linha(nome, f) { var v = ps.map(function (p) { return custo([p], f); }); return [nome].concat(v.map(r0), ps.length > 1 ? [r0(soma(v, Number))] : []).concat(ss.reduce(function (l, s) { var x = porPessoa(DENTRO[s], f); return l.concat([x.n ? n0(x.n) : '—', x.v ? r2(x.v) : '—']); }, [])); }
      var fe = fechados(), w = tabela(['Mês'].concat(ps.map(function (p) { return PARTE[p][0]; }), ps.length > 1 ? ['Total'] : []).concat(ss.reduce(function (l, s) { return l.concat(['PAX ' + (s === 'CAFE' ? 'Café' : PARTE[s][0]), (s === 'CAFE' ? 'Café' : PARTE[s][0]) + ' por PAX']); }, [])), ks().map(function (k) { return linha(MES[k].nome + (MES[k].parcial ? ' (até dia ' + MES[k].ate + ')' : ''), doMes(k)); }), linha(fe.length > 1 ? MES[fe[0]].nome + ' a ' + nomeMes(fe[fe.length - 1]) : MES[fe[0]].nome, [doMes(fe[0])[0], doMes(fe[fe.length - 1])[1]])); w.className += ' cs-tab-mes'; return w;
    }
    function todosItens() { var f = faixa(), l = itens(f).filter(function (i) { return i.c > 0; }).sort(function (a, b) { return b.c - a.c; }), t = soma(l, function (i) { return i.c; }); return tabela(['Insumo', 'Setor', 'Grupo', 'Quantidade', 'Preço médio', 'Dias com saída', 'Custo', '% do custo'], l.map(function (i) { return [i.nome, i.set === 'CAFE' ? 'Café da manhã' : 'Cozinha', Object.keys(i.gs).map(nomeG).join(' e '), n1(i.q) + ' ' + C.un(i.u), r2(i.pr), i.nd, r0(i.c), n1(i.c / t * 100) + '%']; }), ['Total', '', '', '', '', '', r0(t), '100%']); }
    function contas() { var u = el('ul', 'cs-contas'); [['Custo', 'quantidade usada no dia × preço da última compra do item naquele mês.'], ['PAX', 'cada pessoa atendida.'], ['Café da manhã por PAX', 'custo do Café da manhã, com a 3 Corações, dividido pelo PAX da planilha da 3 Corações.'], ['Cozinha por PAX', 'custo da Cozinha e das Proteínas Buffet, dividido pelo PAX da planilha da Cozinha mais as refeições de funcionários.'], ['Divisão do custo', 'a 3 Corações e as Proteínas Buffet têm linha própria e não entram de novo no Café da manhã nem na Cozinha.'], ['Mês em andamento', 'é comparado com os mesmos dias do mês anterior.']].forEach(function (x) { var l = el('li'); l.append(el('b', '', x[0] + ': '), x[1]); u.append(l); }); return u; }

    function oQueFazer() {
      var f = faixa(), fa = antes(), l = itens(f).sort(function (a, b) { return b.c - a.c; }), t = soma(l, function (i) { return i.c; }), A = {}, alta; if (!t) return [];
      if (fa) { itens(fa).forEach(function (x) { A[x.key] = x; }); alta = l.map(function (x) { x.a = A[x.key].c; x.aq = A[x.key].q; x.apr = A[x.key].pr; return x; }).sort(function (a, b) { return (b.c - b.a) - (a.c - a.a); })[0]; }
      return [alta && alta.c - alta.a > 1 ? ['Veja por que subiu', alta.nome, r0(alta.c - alta.a) + ' a mais que ' + nomeDe(fa) + '.'] : null, ['Negocie primeiro', l[0].nome, 'É o que mais pesa: ' + r0(l[0].c) + ', ' + n1(l[0].c / t * 100) + '% do custo.']].filter(Boolean);
    }

    /* ---------- tela ---------- */
    function setor(v) { st.setor = v; st.item = null; st.dia = 'custo'; desenhar(); }
    function botoes() {
      /* grupos do setor; o escolhido que não existe no setor novo é solto */
      var gs = [], sg = $('#f-grupo'); L.filter(doSetor).forEach(function (x) { if (gs.indexOf(x.g) < 0) gs.push(x.g); }); if (gs.indexOf(st.g) < 0) st.g = null;
      sg.textContent = ''; [''].concat(gs.sort(function (a, b) { return nomeG(a).localeCompare(nomeG(b), 'pt-BR'); })).forEach(function (g) { var o = el('option', '', g ? nomeG(g) : 'Todos'); o.value = g; sg.append(o); }); sg.value = st.g || ''; sg.closest('.ctl').hidden = gs.length < 2;
      var pai = { COR: 'CAFE', BUF: 'COZ' }[st.setor] || st.setor, sub = { CAFE: 'COR', COZ: 'BUF' }[pai]; Array.prototype.forEach.call($('#f-setor').children, function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === pai)); });
      var c = $('#f-sub'); c.textContent = ''; c.hidden = !sub; if (sub) { var b = el('button', '', 'Só ' + PARTE[sub][0]); b.setAttribute('aria-pressed', String(st.setor === sub)); b.onclick = function () { setor(st.setor === sub ? pai : sub); }; c.append(b); }
    }
    function desenhar() {
      var c = $('#corpo'), volta = T.ancora(); c.textContent = ''; botoes(); T.avisos(oQueFazer());
      if (!custo(partes(), faixa())) { c.append(el('p', 'vd-cartao', 'Nenhum lançamento nesse período. Escolha outro mês ou outros dias.')); return; }
      [aConta(), pessoa(), mudou(), despensa(), calendario(), conferir(),
        S.convite(st, 't1', 'Resumo mensal', 'Clique aqui para ver o custo, o PAX e o custo por PAX de todos os meses', porMes),
        S.convite(st, 't2', 'Todos os insumos', 'Clique aqui para ver a quantidade, o preço e o custo de cada insumo', todosItens),
        S.convite(st, 't3', 'Como as contas são feitas', 'Clique aqui para ver de onde sai cada número', contas, 'Ver contas')].forEach(function (x) { if (x) c.append(x); });
      volta();
    }
    function escolheMes(k) { st.mes = k; st.tocado = true; st.dias = null; per.desenhar(); desenhar(); }

    var dica = el('div', 'vd-dica'); dica.hidden = true; document.body.append(dica);
    document.addEventListener('pointermove', function (e) { var t = e.target.closest && e.target.closest('[data-dica]'); if (!t) { dica.hidden = true; return; } dica.textContent = t.dataset.dica; dica.hidden = false; dica.style.left = Math.min(e.clientX + 14, innerWidth - dica.offsetWidth - 8) + 'px'; dica.style.top = (e.clientY + 18 + dica.offsetHeight > innerHeight ? e.clientY - dica.offsetHeight - 12 : e.clientY + 18) + 'px'; });
    $('#f-grupo').onchange = function (e) { st.g = e.target.value || null; st.item = null; desenhar(); };
    $('#f-setor').onclick = function (e) { var b = e.target.closest('button'); if (b) { st.setor = b.dataset.v; st.item = null; desenhar(); } };
    per = P({ alvo: $('#f-per'), meses: function () { return D ? D.meses.map(function (m) { return { v: m.k, ano: m.ano, mes: MB[m.k][3], parcial: m.parcial }; }) : []; }, valor: function () { return st.mes; }, mudar: escolheMes,
      atalhos: function () { var l = []; if (MES[ultimo()].parcial) l.push({ v: ultimo(), nome: 'Este mês' }); l.push({ v: mesFechado(), nome: 'Último fechado' }); if (fechados().length > 2) l.push({ v: 'ULT3', nome: 'Últimos 3 meses' }); if (ano().length > 1) l.push({ v: 'ACUM', nome: 'Ano todo' }); return l; },
      dias: { min: function () { return iso(ks()[0], 0); }, max: function () { return doMes(ultimo())[1]; }, valor: function () { return st.dias; }, escolher: function (a, b) { st.dias = [a, b]; st.tocado = true; desenhar(); } } });
    async function ler(aoVivo) {
      if (ocupado) return; ocupado = true; $('#reload').disabled = true; $('#live').textContent = aoVivo ? 'Lendo as planilhas no Google…' : 'Lendo as planilhas…';
      try {
        if (aoVivo) S.planilha.aoVivoUmaVez(); var r = await S.planilha.lerFonte('consumo'), falha = montar(r.arquivos);
        if (!st.tocado || (!st.dias && !MES[st.mes] && !/ACUM|ULT3/.test(st.mes))) st.mes = mesFechado(); per.desenhar(); desenhar();
        var u = MES[ultimo()]; $('#live').textContent = S.planilha.carimbo() + '. Lançamentos até ' + dm(doMes(u.k)[1]) + (falha ? '. Não consegui ler as Proteínas Buffet: a Cozinha aparece mais barata do que é' : '');
      } catch (e) { console.error(e); $('#live').textContent = 'Não consegui ler as planilhas: ' + e.message + (D ? ' Mostrando a última leitura que funcionou.' : ''); }
      finally { ocupado = false; $('#reload').disabled = false; }
    }
    $('#reload').onclick = function () { ler(true); }; ler(false);
    return { estado: st, desenhar: desenhar, custo: custo, porPessoa: porPessoa, estranhos: estranhos, mes: doMes };   // para conferência
  };
}(window.Soberano = window.Soberano || {}));
