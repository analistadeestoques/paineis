/* ==========================================================================
   Soberano.painelPietra: a tela das Vendas Di Pietra & Paletitas.
   À esquerda, como foi cada marca; à direita, só a comparação entre as duas.
   Embaixo, os sabores das Paletitas (o Di Pietra é um produto só), os dias e,
   em retângulos que abrem, as tabelas. Ver notas.md.
   Usa vendas-painel.css, blocos.css e a leitura de vendas-leitura.js.
   Requer: formatacao, portal-banco, leitura-planilha, vendas-leitura, tema, periodo e blocos.
   ========================================================================== */
(function (S) {
  'use strict';
  var T = S.tema, P = S.periodo, V = S.vendasDiPietra;
  var MAR = ['Di Pietra', 'Paletitas'], COR = { 'Di Pietra': 'dp', Paletitas: 'pa' }, OBJ = { 'Di Pietra': 'picole', Paletitas: 'picoleuva' };
  var SEM = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
  var MED = { u: 'Unidades', fat: 'Em R$', luc: 'Lucro' };
  var LUG = {
    campeao: ['Campeões', 'Vendem mais que a média e cresceram', 'Não deixe faltar.'],
    cuidar: ['Perdendo força', 'Vendem mais que a média, mas caíram', 'Descubra o motivo.'],
    promessa: ['Promessas', 'Vendem menos, mas cresceram', 'Dê destaque na vitrine.'],
    repensar: ['Para repensar', 'Vendem menos e caíram', 'Troque ou reduza o pedido.'],
    muito: ['Vendem mais', 'Acima da média dos sabores', 'Não deixe faltar.'], pouco: ['Vendem menos', 'Abaixo da média dos sabores', 'Dê destaque na vitrine.']
  };
  var $ = function (s) { return document.querySelector(s); };
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; if (t === 'button') e.type = 'button'; return e; }
  function rs(v) { return 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function n0(v) { return Math.round(v).toLocaleString('pt-BR'); }
  function n1(v) { return v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }); }
  function soma(l, f) { return l.reduce(function (t, x) { return t + f(x); }, 0); }
  function sem(iso) { return (new Date(iso + 'T12:00').getDay() + 6) % 7; }
  function isoDe(m, i) { return m + '-' + ('0' + i).slice(-2); }
  function dm(iso) { return iso.slice(8) + '/' + iso.slice(5, 7); }

  S.painelPietra = function (cfg) {
    var D = null, ocupado = false, st = { mes: null, dias: null, marca: null, med: 'u', aba: null }, per;

    /* ---- períodos: uma faixa [de, até] serve para mês, dias e tudo ---- */
    function ultimo() { return D.meses[D.meses.length - 1]; }
    function parcial(m) { return m === ultimo() && D.ultimoDia[m] < D.diasNoMes[m]; }
    function doMes(m) { return [m + '-01', isoDe(m, D.diasNoMes[m])]; }
    function faixa() { return st.dias || (st.mes === 'ALL' ? [D.meses[0] + '-01', doMes(ultimo())[1]] : doMes(st.mes)); }
    /* dias da faixa que já têm venda lançada na planilha: é o divisor das médias */
    function diasDe(f) { var l = []; D.meses.forEach(function (m) { for (var i = 1; i <= D.ultimoDia[m]; i++) { var d = isoDe(m, i); if (d >= f[0] && d <= f[1]) l.push(d); } }); return l; }
    function antes() { if (st.mes === 'ALL' && !st.dias) return null; var f = P.mesmosDias(faixa(), -1); return diasDe(f).length && D.meses.indexOf(f[0].slice(0, 7)) >= 0 ? f : null; }
    function nomeFaixa() { return st.dias ? P.nome(st.dias[0], st.dias[1]) : st.mes === 'ALL' ? 'todos os meses' : T.mes(st.mes); }
    function nomeAntes() { var f = antes(); return st.dias ? P.nome(f[0], f[1]) : T.mes(f[0]); }
    /* soma das linhas numa faixa. por = função que escolhe as linhas */
    function conta(f, por) {
      var a = { u: 0, fat: 0, luc: 0 };
      D.linhas.forEach(function (r) { if (por && !por(r)) return; if (isoDe(r.m, 31) < f[0] || r.m + '-01' > f[1]) return; r.d.forEach(function (q, i) { if (!q) return; var d = isoDe(r.m, i + 1); if (d < f[0] || d > f[1]) return; a.u += q; a.fat += q * r.pr; a.luc += q * (r.pr - r.c); }); });
      return a;
    }
    function daMarca(g) { return function (r) { return r.g === g; }; }
    function marcas() { return st.marca ? [st.marca] : MAR; }
    function fmt(v) { return st.med === 'u' ? n0(v) + ' un.' : rs(v); }
    function secao(t, sub) { var s = el('section', 'vd-cartao'), c = el('header', 'vd-cab'), x = el('div'); x.append(el('h2', '', t)); if (sub) x.append(el('p', '', sub)); c.append(x); s.append(c); s.cab = c; return s; }
    function chip(v, a, texto) { var p = a ? v / a - 1 : null; return el('span', 'vd-chip ' + (p === null || p >= 0 ? 'sobe' : 'cai'), p === null ? 'novo' : (p >= 0 ? '▲ ' : '▼ ') + Math.round(Math.abs(p) * 100) + '%' + (texto || '')); }

    /* 1. um cartão por marca */
    function placar() {
      var g = el('div', 'mt-placar' + (st.marca ? ' um' : '')), f = faixa(), n = diasDe(f).length, fa = antes(), na = fa ? diasDe(fa).length : 0;
      marcas().forEach(function (m) {
        var x = conta(f, daMarca(m)), a = fa ? conta(fa, daMarca(m)) : null, c = el('section', 'vd-cartao mt-motel dp-marca'), im = new Image(); im.alt = ''; im.src = cfg.objetos + OBJ[m] + '.webp';
        c.append(im, el('span', 'vd-rotulo ' + COR[m], m), el('strong', 'mt-estado', rs(x.fat)));
        c.append(el('p', 'mt-explica', n0(x.u) + ' unidades, ' + n1(n ? x.u / n : 0) + ' por dia'));
        if (a && a.u) { var p = el('p', 'dp-chip'); p.append(chip(x.u / n, a.u / na), el('span', '', ' por dia, contra ' + nomeAntes())); c.append(p); }
        c.append(el('p', 'mt-alm', 'Lucro bruto: ' + rs(x.luc))); g.append(c);
      });
      return g;
    }

    /* 2. só a comparação: a fatia de cada marca e o mês a mês */
    function comparar() {
      var f = faixa(), a = conta(f, daMarca(MAR[0]))[st.med], b = conta(f, daMarca(MAR[1]))[st.med], t = a + b, frase, s = secao(st.med === 'luc' ? 'Qual marca dá mais lucro?' : 'Qual marca vende mais?', ''), seg = el('div', 'seg');
      seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Medida');
      Object.keys(MED).forEach(function (k) { var x = el('button', '', MED[k]); x.setAttribute('aria-pressed', String(st.med === k)); x.onclick = function () { st.med = k; desenhar(); }; seg.append(x); }); s.cab.append(seg);
      var r = Math.max(a, b) / (Math.min(a, b) || 1);
      if (!t) frase = 'Nenhuma venda nesse período.';
      else if (Math.min(a, b) <= 0) frase = 'Só ' + (a > b ? 'o Di Pietra vendeu' : 'as Paletitas venderam') + ' nesse período.';
      else if (r < 1.05) frase = 'As duas marcas estão praticamente iguais.';
      else {
        var vezes = r < 1.5 ? Math.round((r - 1) * 100) + '% a mais' : n1(Math.round(r * 10) / 10) + ' vezes', dp = a > b;
        if (st.med === 'luc') frase = (dp ? 'O Di Pietra deu ' : 'As Paletitas deram ') + vezes + (r < 1.5 ? ' de lucro que ' + (dp ? 'as Paletitas.' : 'o Di Pietra.') : ' o lucro ' + (dp ? 'das Paletitas.' : 'do Di Pietra.'));
        else frase = (dp ? 'O Di Pietra vendeu ' : 'As Paletitas venderam ') + vezes + (r < 1.5 ? ' que ' + (dp ? 'as Paletitas.' : 'o Di Pietra.') : ' o que ' + (dp ? 'as Paletitas venderam.' : 'o Di Pietra vendeu.'));
      }
      s.append(el('p', 'vd-conclui', frase));
      var g = el('div', 'mt-comp'), e = el('div', 'mt-pizza');
      if (t) { e.append(el('h3', '', st.med === 'luc' ? 'De todo o lucro' : 'De tudo o que vendeu')); e.insertAdjacentHTML('beforeend', S.pizza(a / t, [COR[MAR[0]], MAR[0]], [COR[MAR[1]], MAR[1]])); var lg = el('div', 'mt-fatias'); MAR.forEach(function (m) { var d = el('span', COR[m]); d.append(el('b', '', m)); lg.append(d); }); e.append(lg); g.append(e); } else g.className += ' so-meses';
      var v = D.meses.slice(-12).map(function (m) { return { m: m, a: conta(doMes(m), daMarca(MAR[0]))[st.med], b: conta(doMes(m), daMarca(MAR[1]))[st.med] }; }), mx = Math.max.apply(null, v.map(function (x) { return Math.max(x.a, x.b); })) || 1, d = el('div', 'mt-meses'), c = el('div', 'mt-cont');
      d.append(el('h3', '', 'Todo mês, em ' + (st.med === 'u' ? 'unidades' : st.med === 'fat' ? 'R$' : 'R$ de lucro')));
      v.forEach(function (x) {
        var on = !st.dias && (st.mes === 'ALL' || st.mes === x.m), k = el('button', on ? 'on' : ''), q = el('div', 'mt-torres');
        [['dp', x.a], ['pa', x.b]].forEach(function (y) { var i = el('i', y[0]); i.style.height = y[1] ? Math.max(2, y[1] / mx * 100) + '%' : '2px'; i.append(el('span', '', n0(y[1]))); q.append(i); });
        k.append(q, el('small', '', T.mes(x.m).slice(0, 3) + (parcial(x.m) ? ', até ' + D.ultimoDia[x.m] : '/' + x.m.slice(2, 4))));
        k.setAttribute('aria-label', T.mes(x.m) + ': Di Pietra ' + fmt(x.a) + ', Paletitas ' + fmt(x.b)); k.onclick = function () { st.mes = x.m; st.dias = null; per.desenhar(); desenhar(); }; c.append(k);
      });
      d.append(c); var fe = v.filter(function (x) { return !parcial(x.m); });
      if (fe.length > 1) { var p = el('p', 'mt-media'); p.append('Em média, por mês' + (fe.length < v.length ? ' completo' : '') + ': ', el('b', 'dp', 'Di Pietra ' + fmt(soma(fe, function (x) { return x.a; }) / fe.length)), ' e ', el('b', 'pa', 'Paletitas ' + fmt(soma(fe, function (x) { return x.b; }) / fe.length))); d.append(p); }
      g.append(d); s.append(g); return s;
    }
    /* 3. os sabores das Paletitas, em quatro lugares. Compara o ritmo por dia, para mês curto não parecer queda. */
    function sabores() {
      var f = faixa(), ds = diasDe(f), fa = antes(), da = fa ? diasDe(fa) : [], nomes = [];
      D.linhas.forEach(function (r) { if (r.g === MAR[1] && nomes.indexOf(r.p) < 0) nomes.push(r.p); });
      var l = nomes.map(function (p) {
        var por = function (r) { return r.p === p && r.g === MAR[1]; }, x = conta(f, por), a = fa ? conta(fa, por) : null, pri = estreia(p), n = ds.filter(function (d) { return d >= pri; }).length;
        return { p: p, n: T.nome(p), u: x.u, fat: x.fat, luc: x.luc, dia: n ? x.u / n : 0, estreou: pri > ds[0] && pri > D.meses[0] + '-31' ? pri : null, a: a && da[da.length - 1] >= pri ? a.u / da.length : null };
      }).filter(function (x) { return x.u || x.a || estreia(x.p) <= f[1]; });
      var md = soma(l, function (x) { return x.dia; }) / (l.length || 1);
      l.forEach(function (x) { var forte = x.dia >= md; x.lugar = !fa ? (forte ? 'muito' : 'pouco') : forte ? (x.a === null || x.dia >= x.a ? 'campeao' : 'cuidar') : (x.a === null || x.dia >= x.a ? 'promessa' : 'repensar'); });
      l.dias = ds.length; return l;
    }
    function estreia(p) { var m = '9999'; D.linhas.forEach(function (r) { if (r.p !== p) return; r.d.some(function (q, i) { if (q > 0) { var d = isoDe(r.m, i + 1); if (d < m) m = d; return true; } }); }); return m; }
    function produtos() {
      if (st.marca === MAR[0]) return null;
      var l = sabores(), ord = antes() ? ['campeao', 'cuidar', 'promessa', 'repensar'] : ['muito', 'pouco'], s = secao('Sabores das Paletitas', antes() ? 'Venda por dia, comparada com ' + nomeAntes() + '. O risco preto na barra é o ritmo de antes.' : 'Os que vendem mais e menos que a média.');
      var ab = el('div', 'vd-lugares'), corpo = el('div'), por = {}; ord.forEach(function (o) { por[o] = l.filter(function (x) { return x.lugar === o; }); });
      if (!por[st.aba] || !por[st.aba].length) st.aba = ord.filter(function (o) { return por[o].length; })[0];
      ord.forEach(function (o) { var b = el('button', 'vd-lugar ' + o), c = el('span', 'vd-lugar-topo'); b.setAttribute('aria-pressed', String(st.aba === o)); c.append(el('b', '', LUG[o][0]), el('em', '', String(por[o].length))); b.append(c, el('span', '', LUG[o][1]), el('strong', '', LUG[o][2])); b.onclick = function () { st.aba = o; desenhar(); }; ab.append(b); });
      var g = el('div', 'vd-lista dp-lista'), mx = Math.max.apply(null, l.map(function (x) { return Math.max(x.dia, x.a || 0); })) || 1;
      (por[st.aba] || []).sort(function (x, y) { return y.dia - x.dia || y.u - x.u; }).forEach(function (x) {
        var r = el('div', 'vd-item'), no = el('div', 'vd-item-nome'), b = el('span', 'vd-item-barra'), i = el('i'), v = el('div', 'vd-item-valor');
        no.append(el('b', '', x.n), el('small', '', x.estreou ? 'Vende desde ' + dm(x.estreou) + ', ' + rs(x.fat) : rs(x.fat))); i.style.width = Math.max(x.dia ? 1.5 : 0, x.dia / mx * 100) + '%'; b.append(i);
        if (x.a) { var t = el('u'); t.style.left = 'calc(' + x.a / mx * 100 + '% - 1px)'; b.append(t); }
        v.append(el('b', '', n0(x.u) + ' un.')); if (antes()) v.append(el('small', x.a === null || x.dia >= x.a ? 'sobe' : 'cai', !x.a ? 'novo' : (x.dia >= x.a ? '+' : '−') + Math.round(Math.abs(x.dia / x.a - 1) * 100) + '%'));
        r.dataset.dica = x.n + '\n' + n1(x.dia) + ' por dia' + (x.a ? '\nAntes: ' + n1(x.a) + ' por dia' : '') + '\nLucro: ' + rs(x.luc); r.append(no, b, v); g.append(r);
      });
      corpo.append(g); s.append(ab, corpo); return s;
    }

    /* 4. dia por dia */
    function porDia(d, por) { return conta([d, d], por).u; }
    function daEscolha(r) { return !st.marca || r.g === st.marca; }
    /* o maior trecho de 5 dias ou mais em que um produto que sai todo dia quase parou */
    function parada(ds) {
      var achou = null;
      ds.length > 9 && D.linhas.map(function (r) { return r.p; }).filter(function (p, i, l) { return l.indexOf(p) === i; }).forEach(function (p) {
        var g, q = ds.map(function (d) { return porDia(d, function (r) { if (r.p !== p) return false; g = r.g; return daEscolha(r); }); }), t = soma(q, Number); if (t / ds.length < 3) return;
        for (var i = 0; i < q.length; i++) for (var j = i + 4, s; j < q.length; j++) { s = soma(q.slice(i, j + 1), Number); var n = j - i + 1, resto = ds.length - n; if (!resto) continue; var m = (t - s) / resto; if (s <= m * n * .1 && (!achou || n > achou.n)) achou = { n: n, p: p, g: g, de: ds[i], ate: ds[j], q: s, m: m }; }
      });
      return achou;
    }
    function calendario() {
      var f = faixa(), ds = diasDe(f), s = secao('Dia por dia', 'Unidades vendidas' + (st.marca ? ' de ' + st.marca : ', as duas marcas juntas') + '. Quanto mais escuro, mais vendeu.'); if (!ds.length) { s.append(el('p', 'vd-vazio', 'Nenhuma venda nesses dias.')); return s; }
      var l = ds.map(function (d) { return { iso: d, v: porDia(d, daEscolha) }; }), mx = Math.max.apply(null, l.map(function (d) { return d.v; })), mn = Math.min.apply(null, l.map(function (d) { return d.v; })), g = el('div', 'vd-cal-par'), esq = el('div'), dir = el('div'), pa = S.Portal.equipe ? parada(ds) : null;
      ds.map(function (d) { return d.slice(0, 7); }).filter(function (k, i, z) { return z.indexOf(k) === i; }).forEach(function (k, _, ks) {
        if (ks.length > 1) esq.append(el('h3', '', T.mes(k) + ' de ' + k.slice(0, 4)));
        var c = el('div', 'vd-cal'); SEM.forEach(function (n) { c.append(el('span', 'vd-cal-dia', n.slice(0, 3))); }); for (var i = 0; i < sem(k + '-01'); i++) c.append(el('span'));
        for (i = 1; i <= D.diasNoMes[k]; i++) {
          var iso = isoDe(k, i), d = l.filter(function (x) { return x.iso === iso; })[0], q = el('div', 'vd-cel' + (d ? '' : ' nada')); q.append(el('small', '', i));
          if (d) { var x = mx > mn ? (d.v - mn) / (mx - mn) : 1, pct = [8, 22, 38, 72, 94][Math.min(4, Math.floor(x * 5))]; q.style.background = 'color-mix(in srgb, var(--t-texto) ' + pct + '%, #fff)'; if (pct > 48) q.classList.add('escuro'); q.append(el('b', '', n0(d.v))); if (d.v === mx && mx) { q.classList.add('melhor'); q.append(el('em', '', '★')); } else if (pa && iso >= pa.de && iso <= pa.ate) { q.classList.add('conferir'); q.append(el('em', '', '!')); }
            q.dataset.dica = SEM[sem(iso)] + ', ' + dm(iso) + (st.marca ? '\n' + n0(d.v) + ' un.' : MAR.map(function (m) { return '\n' + m + ': ' + n0(porDia(iso, daMarca(m))); }).join('')); }
          c.append(q);
        }
        esq.append(c);
      });
      if (l.length >= 7) {
        var md = SEM.map(function (n, k) { var x = l.filter(function (d) { return sem(d.iso) === k; }); return { n: n, c: x.length, v: x.length ? soma(x, function (d) { return d.v; }) / x.length : 0 }; }), top = md.slice().sort(function (a, b) { return b.v - a.v; })[0], ba = md.slice().sort(function (a, b) { return a.v - b.v; })[0];
        dir.append(el('p', 'vd-conclui', top.n.charAt(0).toUpperCase() + top.n.slice(1) + ' é o melhor dia: ' + n0(top.v) + ' por dia em média. O mais fraco é ' + ba.n + ', com ' + n0(ba.v) + '.'));
        md.forEach(function (x) { var r = el('div', 'vd-sem-l' + (x === top ? ' on' : '')), t = el('span'), i = el('i'); i.style.width = (top.v ? x.v / top.v * 100 : 0) + '%'; t.append(i); r.append(el('span', '', x.n), t, el('b', '', n0(x.v) + ' un.')); dir.append(r); });
      }
      if (pa) { var av = el('div', 'vd-conferir so-equipe'); av.append(el('b', '', 'Pode ter faltado produto'), el('p', '', T.nome(pa.p) + ': de ' + dm(pa.de) + ' a ' + dm(pa.ate) + ' vendeu só ' + n0(pa.q) + '. Nos outros dias, vendeu ' + n0(pa.m) + ' por dia.')); dir.append(av); }
      g.append(esq, dir); s.append(g); return s;
    }

    /* 5. as tabelas: um retângulo convida a clicar, e o texto muda quando está aberta */
    function lista() { var v = {}, f = faixa(); D.linhas.forEach(function (r) { if (daEscolha(r) && r.m <= f[1].slice(0, 7) && r.m >= f[0].slice(0, 7)) v[r.g + '|' + r.p] = r; }); return Object.keys(v).map(function (k) { var r = v[k], x = conta(f, function (y) { return y.p === r.p && y.g === r.g; }); return { r: r, n: T.nome(r.p), x: x }; }).sort(function (a, b) { return b.x.u - a.x.u; }); }
    function linha(sec, l) { var r = sec.insertRow(); l.forEach(function (t) { r.insertCell().textContent = t; }); return r; }
    function cabeca(t, l) { var r = t.createTHead().insertRow(); l.forEach(function (x) { r.append(el('th', '', x)); }); }
    function lucro() {
      var w = el('div', 'vd-rola'), t = el('table'), l = lista(), b; w.append(t); cabeca(t, ['Produto', 'Marca', 'Preço', 'Custo', 'Lucro por un.', 'Markup', 'Unidades', 'Vendido', 'Lucro bruto']); b = t.createTBody();
      l.forEach(function (y) { var r = y.r; linha(b, [y.n, r.g, rs(r.pr), rs(r.c), rs(r.pr - r.c), r.c ? Math.round((r.pr - r.c) / r.c * 100) + '%' : '—', n0(y.x.u), rs(y.x.fat), rs(y.x.luc)]); });
      var a = conta(faixa(), daEscolha); linha(t.createTFoot(), ['Total', '', '', '', '', a.fat > a.luc ? Math.round(a.luc / (a.fat - a.luc) * 100) + '%' : '—', n0(a.u), rs(a.fat), rs(a.luc)]); return w;
    }
    function grade() {
      var w = el('div', 'vd-rola'), t = el('table', 'dp-grade'), ds = diasDe(faixa()), b; w.append(t); cabeca(t, ['Produto'].concat(ds.map(function (d) { return st.mes === 'ALL' || st.dias ? dm(d) : String(+d.slice(8)); }), ['Total'])); b = t.createTBody();
      lista().forEach(function (y) { var r = linha(b, [y.n].concat(ds.map(function (d) { var q = porDia(d, function (z) { return z.p === y.r.p && z.g === y.r.g; }); return q || '·'; }), [n0(y.x.u)])); });
      function pe(n, por) { linha(t.tFoot || t.createTFoot(), [n].concat(ds.map(function (d) { return porDia(d, por); }), [n0(conta(faixa(), por).u)])); }
      if (!st.marca) MAR.forEach(function (m) { pe('Soma ' + m, daMarca(m)); }); pe('Total do dia', daEscolha); return w;
    }

    /* avisos do topo: o sabor que mais saiu e o que mais perdeu ritmo no período */
    function oQueFazer() {
      var l = sabores().slice().sort(function (a, b) { return b.u - a.u; }), c = l.filter(function (x) { return x.a && x.dia < x.a; }).sort(function (a, b) { return (a.dia - a.a) - (b.dia - b.a); })[0];
      return [l[0] && l[0].u ? ['Não deixe faltar', l[0].n, 'É a paletita que mais saiu: ' + n0(l[0].u) + ' unidades.'] : null, c ? ['Descubra por que caiu', c.n, 'De ' + n1(c.a) + ' para ' + n1(c.dia) + ' por dia, contra ' + nomeAntes() + '.'] : null].filter(Boolean);
    }
    function desenhar() {
      var c = $('#corpo'), y = scrollY, d = el('div', 'mt-lado'); c.textContent = '';
      Array.prototype.forEach.call($('#f-marca').children, function (b) { b.setAttribute('aria-pressed', String((b.dataset.v || null) === st.marca)); });
      if (!diasDe(faixa()).length) { T.avisos([]); c.append(el('p', 'vd-cartao', 'Nenhuma venda nesse período. Escolha outros dias.')); return; }
      T.avisos(oQueFazer()); d.append(placar(), comparar());
      [d, produtos(), calendario(), S.convite(st, 't1', 'Preço, custo e lucro', 'Clique aqui para ver o preço, o custo, o lucro e o markup de cada produto', lucro), S.convite(st, 't2', 'Quantidade por dia', 'Clique aqui para ver quantas unidades de cada produto saíram em cada dia', grade)].forEach(function (x) { if (x) c.append(x); });
      window.scrollTo(0, y);
    }

    var dica = el('div', 'vd-dica'); dica.hidden = true; document.body.append(dica);
    document.addEventListener('pointermove', function (e) { var t = e.target.closest && e.target.closest('[data-dica]'); if (!t) { dica.hidden = true; return; } dica.textContent = t.dataset.dica; dica.hidden = false; dica.style.left = Math.min(e.clientX + 14, innerWidth - dica.offsetWidth - 8) + 'px'; dica.style.top = (e.clientY + 18 + dica.offsetHeight > innerHeight ? e.clientY - dica.offsetHeight - 12 : e.clientY + 18) + 'px'; });
    $('#f-marca').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; st.marca = b.dataset.v || null; desenhar(); };
    function mesFechado() { var u = ultimo(); return D.meses.length > 1 && !P.mesAcabou(+u.slice(0, 4), +u.slice(5)) ? D.meses[D.meses.length - 2] : u; }
    per = P({ alvo: $('#f-per'), meses: function () { return D ? D.meses.map(function (m) { return { v: m, ano: +m.slice(0, 4), mes: +m.slice(5), parcial: parcial(m) }; }) : []; }, valor: function () { return st.mes; }, mudar: function (v) { st.mes = v; st.dias = null; desenhar(); }, atalhos: function () { return [{ v: 'ALL', nome: 'Todos os meses' }]; },
      dias: { min: function () { return D.meses[0] + '-01'; }, max: function () { return isoDe(ultimo(), D.ultimoDia[ultimo()]); }, valor: function () { return st.dias; }, escolher: function (a, b) { st.dias = [a, b]; desenhar(); } } });
    async function ler(aoVivo) {
      if (ocupado) return; ocupado = true; $('#reload').disabled = true; $('#live').textContent = 'Lendo a planilha…';
      try {
        if (aoVivo) S.planilha.aoVivoUmaVez(); var r = await V.carregar(); D = r;
        if (!D.meses.length) { $('#corpo').textContent = ''; $('#corpo').append(el('p', 'vd-cartao', 'Nenhuma venda na planilha.')); }
        else { if (!st.mes || (st.mes !== 'ALL' && D.meses.indexOf(st.mes) < 0)) st.mes = mesFechado(); per.desenhar(); desenhar(); }
        $('#live').textContent = S.planilha.carimbo();
      } catch (e) { console.error(e); $('#live').textContent = 'Não consegui ler a planilha: ' + e.message + (D ? ' Mostrando a última leitura que funcionou.' : ''); }
      finally { ocupado = false; $('#reload').disabled = false; }
    }
    $('#reload').onclick = function () { ler(true); }; ler(false);
    return { estado: st, dados: function () { return D; } };   // para conferência
  };
}(window.Soberano = window.Soberano || {}));
