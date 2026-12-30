/* ==========================================================================
   Soberano.painelMoteis: a tela da Conferência dos Motéis (30/12/2026, aprovada
   em simulação). À esquerda, o resultado de cada motel; à direita, só a
   comparação entre os dois. Um lado não repete o outro. Ver notas.md.
   Usa os estilos das Vendas (vendas-painel.css) e a leitura de moteis-leitura.js.
   Requer: formatacao, portal-banco, leitura-planilha, moteis-leitura, tema e periodo.
   ========================================================================== */
(function (S) {
  'use strict';
  var T = S.tema, P = S.periodo, F = S.faltasMoteis, MOT = ['Diamond Motel', 'Status Motel'];
  var $ = function (s) { return document.querySelector(s); };
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; if (t === 'button') e.type = 'button'; return e; }
  function rs(v) { return (Math.abs(v) < .005 ? 0 : v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' '); }
  function n(v) { return v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }); }
  function curto(m) { return m.replace(' Motel', ''); }
  function data(d) { return d.slice(8) + '/' + d.slice(5, 7); }
  function chave(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function bonito(s) { s = s.replace(/\s+/g, ' ').trim(); return s.charAt(0).toUpperCase() + s.slice(1); }
  function soma(l, f) { return l.reduce(function (t, x) { return t + f(x); }, 0); }

  S.painelMoteis = function (cfg) {
    var D = {}, ocupado = false, st = { mes: null, dias: null, motel: null, g: null, tipo: 'falta', busca: '', dia: null }, per;
    function datas() { return Object.keys(D).sort(); }
    function meses() { return datas().map(function (d) { return d.slice(0, 7); }).filter(function (k, i, l) { return l.indexOf(k) === i; }); }
    function parcial(k) { return !P.mesAcabou(+k.slice(0, 4), +k.slice(5)); }
    function doPeriodo() { return datas().filter(function (d) { return st.dias ? d >= st.dias[0] && d <= st.dias[1] : st.mes === 'ALL' || d.slice(0, 7) === st.mes; }); }
    function moteis() { return st.motel ? [st.motel] : MOT; }
    function linhas(ds, m) { return ds.reduce(function (l, d) { return l.concat(D[d].filter(function (x) { return x.motel === m; })); }, []); }
    /* a última contagem do período com pelo menos metade dos produtos de algum motel conferidos */
    function incompleta(d) { return !moteis().some(function (m) { var l = linhas([d], m); return l.length && l.filter(F.conferido).length >= l.length / 2; }); }
    function posicao() { var l = doPeriodo(); if (st.dia && l.indexOf(st.dia) >= 0) return st.dia; return l.filter(function (d) { return !incompleta(d); }).pop() || l[l.length - 1]; }
    function doGrupo(ds, m) { return linhas(ds, m).filter(function (x) { return !st.g || x.grupo === st.g; }); }
    function secao(t, sub) { var s = el('section', 'vd-cartao'), c = el('header', 'vd-cab'), x = el('div'); x.append(el('h2', '', t)); if (sub) x.append(el('p', '', sub)); c.append(x); s.append(c); s.cab = c; return s; }
    function img(o) { var i = new Image(); i.alt = ''; i.src = cfg.objetos + o + '.webp'; return i; }

    /* 1. um cartão por motel: bateu ou não */
    function placar() {
      var g = el('div', 'mt-placar' + (st.motel ? ' um' : '')), ds = doPeriodo(), pos = posicao();
      moteis().forEach(function (m) {
        var l = doGrupo(ds, m), a = F.soma(l), alm = D[pos].filter(function (x) { return x.motel === m && x.alm !== null && (!st.g || x.grupo === st.g); }), dif = a.cf + a.cs, c = el('section', 'vd-cartao mt-motel ' + (!a.n ? 'nada' : dif ? 'dif' : 'ok'));
        c.append(img('chave'), el('span', 'vd-rotulo ' + (m === MOT[0] ? 'dia' : 'sta'), m));
        c.append(el('strong', 'mt-estado', !a.n ? 'Ainda não conferido' : !dif ? 'Tudo bateu' : a.f >= a.s ? 'Faltaram ' + rs(a.f - a.s) : 'Sobraram ' + rs(a.s - a.f)));
        c.append(el('p', 'mt-explica', !a.n ? 'PDV ou Sismotel ainda em branco.' : !dif ? 'PDV e Sismotel iguais nos ' + a.n + ' produtos conferidos.' : 'Faltou ' + rs(a.f) + ' e sobrou ' + rs(a.s) + '. Diferença em ' + dif + ' de ' + a.n + ' conferidos.'));
        var pend = l.filter(function (x) { return (x.pdv === null) !== (x.sis === null); }).length, partes = [['ok', a.c0, 'bateram'], ['falta', a.cf, 'com falta'], ['sobra', a.cs, 'com sobra'], ['pend', pend, 'sem conferir']].filter(function (x) { return x[1]; });
        var b = el('div', 'mt-medida'), u = el('ul', 'mt-legenda'); partes.forEach(function (x) { var i = el('i', x[0]), li = el('li'); i.style.flexGrow = x[1]; b.append(i); li.append(el('i', x[0]), el('b', '', String(x[1])), ' ' + x[2]); u.append(li); }); c.append(b, u);
        c.append(el('p', 'mt-alm so-equipe', 'No almoxarifado: ' + rs(soma(alm, function (x) { return x.alm * x.vlr; })) + ' em ' + data(pos)));
        g.append(c);
      });
      return g;
    }

    /* 2. o que faltou e sobrou, só quando há diferença */
    function diferencas() {
      var ds = doPeriodo(), por = {}, varios = !st.motel;
      moteis().forEach(function (m) { linhas(ds, m).filter(F.conferido).forEach(function (x) { if (st.g && x.grupo !== st.g) return; var k = m + '|' + chave(x.item), o = por[k] || (por[k] = { n: bonito(x.item), m: m, q: 0, v: 0 }); o.q += x.pdv - x.sis; o.v += (x.pdv - x.sis) * x.vlr; }); });
      var l = Object.keys(por).map(function (k) { return por[k]; }).filter(function (x) { return Math.abs(x.q) > 1e-9; });
      if (!l.length) { if (!st.g) return null; var vz = secao('Produtos que não bateram: ' + st.g, ''), bt = el('button', 'vd-limpa', 'Ver todos os grupos'); bt.onclick = function () { st.g = null; desenhar(); }; vz.cab.append(bt); vz.append(el('p', 'vd-vazio', 'Tudo bateu neste grupo.')); return vz; }
      var s = secao('Produtos que não bateram' + (st.g ? ': ' + st.g : ''), ds.length > 1 ? 'Soma das ' + ds.length + ' contagens, já descontada a sobra do mesmo produto.' : 'PDV contra Sismotel na contagem de ' + data(ds[0]) + '.'), g = el('div', 'mt-duas'), lp = st.g ? el('button', 'vd-limpa', 'Ver todos os grupos') : null, mx = Math.max.apply(null, l.map(function (x) { return Math.abs(x.v); })) || 1;
      if (lp) { lp.onclick = function () { st.g = null; desenhar(); }; s.cab.append(lp); }
      [['Faltou', -1, 'falta'], ['Sobrou', 1, 'sobra']].forEach(function (t) {
        var c = el('div'), k = l.filter(function (x) { return x.q * t[1] > 0; }).sort(function (a, b) { return Math.abs(b.v) - Math.abs(a.v); });
        c.append(el('h3', '', t[0] + ' ' + rs(soma(k, function (x) { return Math.abs(x.v); })))); if (!k.length) c.append(el('p', 'vd-vazio', 'Nada.'));
        k.slice(0, 10).forEach(function (x) { var r = el('div', 'mt-dif'), a = el('div'), b = el('span', 'vd-item-barra'), i = el('i', t[2]), v = el('div', 'vd-item-valor'); a.append(el('b', '', x.n)); if (varios) a.append(el('small', '', curto(x.m))); i.style.width = Math.max(2, Math.abs(x.v) / mx * 100) + '%'; b.append(i); v.append(el('b', '', rs(Math.abs(x.v))), el('small', '', n(Math.abs(x.q)) + ' un.')); r.append(a, b, v); c.append(r); });
        g.append(c);
      });
      s.append(g); return s;
    }

    /* 3. comparação: a fatia de cada motel e o mês a mês. Os valores do período já estão nos
       cartões da esquerda; aqui é só quem tem mais. Mostra sempre os dois. */
    function porGrupo(ds) {
      var g = {};
      MOT.forEach(function (m) { linhas(ds, m).filter(F.conferido).forEach(function (x) { var o = g[x.grupo] || (g[x.grupo] = { n: x.grupo, t: 0 }), v = Math.abs(x.pdv - x.sis) * x.vlr; o[m] = (o[m] || 0) + v; o.t += v; }); });
      return Object.keys(g).map(function (k) { return g[k]; }).sort(function (a, b) { return b.t - a.t; });
    }
    /* Quanto faltou (ou sobrou) num motel, somando as contagens ds. Segue o grupo do filtro. */
    function quanto(ds, m) { return F.soma(doGrupo(ds, m))[st.tipo === 'falta' ? 'f' : 's']; }
    function comparar() {
      var A = MOT[0], B = MOT[1], ds = doPeriodo(), a = quanto(ds, A), b = quanto(ds, B), t = a + b, falta = st.tipo === 'falta', verbo = falta ? 'faltou' : 'sobrou', frase;
      var s = secao(falta ? 'Em qual motel falta mais?' : 'Em qual motel sobra mais?', st.g ? 'Só ' + st.g + '.' : ''), seg = el('div', 'seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Faltas ou sobras');
      [['falta', 'Faltas'], ['sobra', 'Sobras']].forEach(function (x) { var k = el('button', '', x[1]); k.setAttribute('aria-pressed', String(st.tipo === x[0])); k.onclick = function () { st.tipo = x[0]; desenhar(); }; seg.append(k); }); s.cab.append(seg);
      var sem = MOT.filter(function (m) { return !doGrupo(ds, m).some(F.conferido); });
      if (sem.length) { s.append(el('p', 'vd-conclui', 'Ainda não dá para comparar: ' + (sem.length === 2 ? 'nenhum dos motéis foi conferido' : 'o ' + curto(sem[0]) + ' não foi conferido') + (st.g ? ' neste grupo.' : ' neste período.'))); t = null; }
      else if (t < .005) frase = 'Nada ' + verbo + ' nos dois motéis.';
      else if (Math.min(a, b) < .005) frase = 'Só ' + verbo + ' no ' + curto(a > b ? A : B) + '.';
      else { var M = a > b ? A : B, m = M === A ? B : A, r = Math.max(a, b) / Math.min(a, b); frase = r < 1.05 ? 'Os dois estão praticamente iguais.' : r < 1.5 ? 'No ' + curto(M) + ' ' + verbo + ' ' + Math.round((r - 1) * 100) + '% a mais que no ' + curto(m) + '.' : 'No ' + curto(M) + ' ' + verbo + ' ' + n(Math.round(r * 10) / 10) + ' vezes o que ' + verbo + ' no ' + curto(m) + '.'; }
      if (frase) s.append(el('p', 'vd-conclui', frase));
      var g = el('div', 'mt-comp'), esq = el('div', 'mt-pizza'), pa = t >= .005 ? a / t : 0;
      if (t >= .005) esq.append(el('h3', '', falta ? 'De tudo o que faltou' : 'De tudo o que sobrou')); if (t !== null) { esq.insertAdjacentHTML('beforeend', pizza(t >= .005 ? pa : null)); g.append(esq); } else g.className += ' so-meses';
      if (t >= .005) { var lg = el('div', 'mt-fatias'); [[A, pa, 'dia'], [B, 1 - pa, 'sta']].forEach(function (x) { var d = el('span', x[2]); d.append(el('b', '', curto(x[0]))); lg.append(d); }); esq.append(lg); }
      /* mês sem conferência dos dois não entra: pareceria um mês sem falta e baixaria a média */
      var v = meses().map(function (k) { return { k: k, d: datas().filter(function (x) { return x.slice(0, 7) === k; }) }; }).filter(function (x) { return MOT.every(function (m) { return doGrupo(x.d, m).some(F.conferido); }); }).slice(-12).map(function (x) { return { k: x.k, a: quanto(x.d, A), b: quanto(x.d, B) }; }), dir = el('div', 'mt-meses');
      dir.append(el('h3', '', 'Todo mês, em R$'));
      if (v.length > 1) {
        var mx = Math.max.apply(null, v.map(function (x) { return Math.max(x.a, x.b); })) || 1, c = el('div', 'mt-cont');
        v.forEach(function (x) { var on = !st.dias && (st.mes === 'ALL' || st.mes === x.k), d = el('button', on ? 'on' : ''), q = el('div', 'mt-torres'); [['dia', x.a], ['sta', x.b]].forEach(function (y) { var i = el('i', y[0]); i.style.height = y[1] ? Math.max(2, y[1] / mx * 100) + '%' : '2px'; i.append(el('span', '', n(Math.round(y[1])))); q.append(i); }); d.append(q, el('small', '', T.mes(x.k).slice(0, 3) + '/' + x.k.slice(2, 4))); d.setAttribute('aria-label', T.mes(x.k) + ': Diamond ' + rs(x.a) + ', Status ' + rs(x.b)); d.onclick = function () { st.mes = x.k; st.dias = null; st.dia = null; per.desenhar(); desenhar(); }; c.append(d); });
        dir.append(c); var md = el('p', 'mt-media'); md.append('Em média, por mês: ', el('b', 'dia', curto(A) + ' ' + rs(soma(v, function (x) { return x.a; }) / v.length)), ' e ', el('b', 'sta', curto(B) + ' ' + rs(soma(v, function (x) { return x.b; }) / v.length)), '.'); dir.append(md); g.append(dir);
      } else { dir.append(el('p', 'mt-espera', 'A partir do segundo mês de contagem, aqui aparece quanto ' + (falta ? 'falta' : 'sobra') + ' em cada motel todo mês, com a média.')); g.append(dir); }
      s.append(g); return s;
    }
    /* p = parte do Diamond (0 a 1); null = nada faltou */
    function pizza(p) {
      var R = 92, c = 100, h = '<svg class="mt-pizza-svg" viewBox="0 0 200 200" role="img" aria-label="' + (p === null ? 'Nada' : 'Diamond ' + Math.round(p * 100) + '%, Status ' + Math.round((1 - p) * 100) + '%') + '">';
      if (p === null) return h + '<circle class="ok" cx="100" cy="100" r="92"/><path class="certo" d="M64 102l25 25 48-52"/></svg>';
      function pt(x) { var g = x * 2 * Math.PI - Math.PI / 2; return (c + R * Math.cos(g)).toFixed(2) + ' ' + (c + R * Math.sin(g)).toFixed(2); }
      function fatia(de, ate, k) { return ate - de < 1e-6 ? '' : ate - de > .9999 ? '<circle class="' + k + '" cx="100" cy="100" r="92"/>' : '<path class="' + k + '" d="M100 100L' + pt(de) + 'A' + R + ' ' + R + ' 0 ' + (ate - de > .5 ? 1 : 0) + ' 1 ' + pt(ate) + 'Z"/>'; }
      function rot(de, ate, x) { if (ate - de < .06) return ''; var g = (de + ate) * Math.PI - Math.PI / 2, d = ate - de > .9999 ? 0 : ate - de < .2 ? 66 : 52; return '<text x="' + (c + d * Math.cos(g)) + '" y="' + (c + d * Math.sin(g) + 5) + '" text-anchor="middle">' + x + '</text>'; }
      /* o Status começa no alto e anda no sentido do relógio */
      var q = 1 - p; return h + fatia(0, q, 'sta') + fatia(q, 1, 'dia') + rot(0, q, Math.round(q * 100) + '%') + rot(q, 1, (100 - Math.round(q * 100)) + '%') + '</svg>';
    }

    /* 6. todos os produtos: uma linha por produto, os motéis lado a lado */
    function tabela() {
      var d = el('details', 'vd-cartao vd-tab'); d.open = st.aberta; d.ontoggle = function () { st.aberta = d.open; if (d.open && !d.querySelector('table')) monta(); };
      d.append(el('summary', '', 'Todos os produtos, um por um')); return d;
      function monta() {
        var ds = doPeriodo().slice().reverse(), pos = posicao(), c = el('div', 'mt-tab-topo'), inp = el('input'); inp.type = 'search'; inp.placeholder = 'Buscar produto'; inp.setAttribute('aria-label', 'Buscar produto'); inp.value = st.busca;
        var lb = el('label', 'vd-busca'); lb.append(inp); c.append(lb);
        if (ds.length > 1) { var sl = el('select'); sl.setAttribute('aria-label', 'Data da contagem'); ds.forEach(function (x) { var o = el('option', '', 'Contagem de ' + data(x) + (incompleta(x) ? ' (incompleta)' : '')); o.value = x; sl.append(o); }); sl.value = pos; sl.onchange = function () { st.dia = sl.value; desenhar(); }; c.append(sl); }
        var w = el('div', 'vd-rola'); d.append(c, w); inp.oninput = function () { st.busca = inp.value; pinta(); }; pinta();
        function pinta() {
          var EQ = S.Portal.equipe, ms = moteis(), por = {}, ord = []; D[pos].forEach(function (x) { if (ms.indexOf(x.motel) < 0 || (st.g && x.grupo !== st.g) || (!EQ && x.pdv === null && x.sis === null)) return; var k = chave(x.item); if (st.busca && k.indexOf(chave(st.busca)) < 0) return; if (!por[k]) { por[k] = { n: bonito(x.item), g: x.grupo, v: x.vlr, m: {} }; ord.push(k); } por[k].m[x.motel] = x; });
          var gs = []; ord.forEach(function (k) { if (gs.indexOf(por[k].g) < 0) gs.push(por[k].g); });
          var t = el('table', 'mt-tab'), h = t.createTHead(), r1 = h.insertRow(), r2 = h.insertRow(); function th(r, x, c, sp) { var e = el('th', c || '', x); if (sp) e.colSpan = sp; r.append(e); }
          th(r1, ''); th(r1, ''); ms.forEach(function (m) { th(r1, m, 'mt-bl', EQ ? 4 : 3); }); th(r2, 'Produto'); th(r2, 'Valor unit.'); ms.forEach(function () { if (EQ) th(r2, 'Almoxarifado', 'mt-bl'); th(r2, 'PDV', EQ ? '' : 'mt-bl'); th(r2, 'Sismotel'); th(r2, 'Diferença'); });
          var b = t.createTBody(); gs.forEach(function (g) { var r = b.insertRow(); r.className = 'gr'; var c = r.insertCell(); c.colSpan = 2 + ms.length * (EQ ? 4 : 3); c.textContent = g;
            ord.filter(function (k) { return por[k].g === g; }).forEach(function (k) { var p = por[k], r = b.insertRow(); r.insertCell().textContent = p.n; r.insertCell().textContent = p.v ? rs(p.v) : '—'; ms.forEach(function (m) { var x = p.m[m] || { alm: null, pdv: null, sis: null }, q = function (v) { return v === null ? '—' : n(v); }, c; if (EQ) { c = r.insertCell(); c.className = 'mt-bl'; c.textContent = q(x.alm); } c = r.insertCell(); if (!EQ) c.className = 'mt-bl'; c.textContent = q(x.pdv); r.insertCell().textContent = q(x.sis); c = r.insertCell(); if (F.conferido(x)) { var z = x.pdv - x.sis; c.textContent = (z > 0 ? '+' : z < 0 ? '−' : '') + n(Math.abs(z)); c.className = z < 0 ? 'neg' : z > 0 ? 'pos' : ''; } else { c.textContent = (x.pdv === null) !== (x.sis === null) ? 'pendente' : '—'; } }); }); });
          w.textContent = ''; w.append(ord.length ? t : el('p', 'vd-vazio', 'Nenhum produto com esse nome.'));
        }
      }
    }

    function aviso() {
      if (!S.Portal.equipe) return null; var a = F.soma(moteis().reduce(function (l, m) { return l.concat(linhas(doPeriodo(), m)); }, [])); if (a.n < 30 || a.cf || a.cs) return null;
      var d = el('div', 'vd-conferir so-equipe'); d.append(el('b', '', 'Vale confirmar'), el('p', '', 'Os ' + a.n + ' produtos deram diferença zero, o que é raro. Veja se o Sismotel foi copiado do relatório do sistema, e não da contagem do PDV.')); return d;
    }
    function oQueFazer() {
      var ks = meses(), f = ks.filter(function (k) { return !parcial(k); }), k = (f.length ? f : ks).pop(), ds = datas().filter(function (d) { return d.slice(0, 7) === k; }), ult = ds[ds.length - 1], por = {}, mt = {};
      MOT.forEach(function (m) { linhas(ds, m).filter(F.conferido).forEach(function (x) { var o = por[x.item] || (por[x.item] = { n: bonito(x.item), v: 0, q: 0 }); o.v += (x.sis - x.pdv) * x.vlr; o.q += x.sis - x.pdv; mt[m] = (mt[m] || 0) + Math.abs(x.sis - x.pdv) * x.vlr; }); });
      var p = Object.keys(por).map(function (i) { return por[i]; }).sort(function (a, b) { return b.v - a.v; })[0], EQ = S.Portal.equipe, pior = Object.keys(mt).filter(function (m) { return mt[m] > .005; }).sort(function (a, b) { return mt[b] - mt[a]; })[0], pg = porGrupo(ds).reduce(function (r, x) { MOT.forEach(function (m) { if ((x[m] || 0) > r.v) r = { n: x.n, m: m, v: x[m] }; }); return r; }, { v: 0 });
      if (!linhas(ds, MOT[0]).concat(linhas(ds, MOT[1])).some(F.conferido)) return [EQ ? ['Falta conferir', 'PDV e Sismotel de ' + T.mes(k), 'Sem os dois números não dá para saber se faltou.'] : ['Em andamento', 'Conferência de ' + T.mes(k), 'O resultado aparece quando ela terminar.']];
      return [p && p.v > .005 ? [EQ ? 'Conte primeiro' : 'O que mais faltou', p.n, 'Faltaram ' + n(p.q) + ' un. em ' + T.mes(k) + ', ' + rs(p.v) + '.'] : pior ? null : ['Tudo bateu', 'Nenhuma diferença em ' + T.mes(k), 'PDV e Sismotel iguais nos dois motéis.'],
        pior ? [EQ ? 'Olhe de perto' : 'Maior diferença', pg.n + ', no ' + curto(pg.m), rs(pg.v) + ' em ' + T.mes(k) + ', somando faltas e sobras.'] : EQ ? ['Próximo passo', 'Fazer a próxima contagem', 'A última é de ' + data(ult) + '.'] : ['Última contagem', data(ult), 'Os dois motéis entram na mesma conferência.']];
    }
    /* os cartões empilhados à esquerda e a comparação à direita */
    function lado() { var d = el('div', 'mt-lado'); d.append(placar(), comparar()); return d; }
    function desenhar() {
      var c = $('#corpo'), y = scrollY; c.textContent = '';
      Array.prototype.forEach.call($('#f-motel').children, function (b) { b.setAttribute('aria-pressed', String((b.dataset.v || null) === st.motel)); });
      var gs = []; datas().forEach(function (d) { D[d].forEach(function (x) { if (gs.indexOf(x.grupo) < 0 && x.pdv !== null) gs.push(x.grupo); }); }); var sg = $('#f-grupo'); sg.textContent = ''; if (gs.indexOf(st.g) < 0) st.g = null; [''].concat(gs).forEach(function (x) { var o = el('option', '', x || 'Todos'); o.value = x; sg.append(o); }); sg.value = st.g || '';
      if (!doPeriodo().length) { c.append(el('p', 'vd-cartao', 'Nenhuma contagem nesse período. Escolha outros dias.')); return; }
      [lado(), aviso(), diferencas(), tabela()].forEach(function (x) { if (x) c.append(x); });
      window.scrollTo(0, y);
    }
    $('#f-grupo').onchange = function (e) { st.g = e.target.value || null; desenhar(); };
    $('#f-motel').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; st.motel = b.dataset.v || null; desenhar(); };
    function mesFechado() { var ks = meses(), f = ks.filter(function (k) { return !parcial(k); }); return (f.length ? f : ks).pop(); }
    per = P({ alvo: $('#f-per'), meses: function () { return meses().map(function (k) { return { v: k, ano: +k.slice(0, 4), mes: +k.slice(5), parcial: parcial(k) }; }); }, valor: function () { return st.mes; }, mudar: function (v) { st.mes = v; st.dias = null; st.dia = null; desenhar(); }, atalhos: function () { return [{ v: 'ALL', nome: 'Todos os meses' }]; },
      dias: { min: function () { return meses()[0] + '-01'; }, max: function () { return datas().pop(); }, valor: function () { return st.dias; }, escolher: function (a, b) { st.dias = [a, b]; st.dia = null; desenhar(); } } });
    /* a leitura normal vem da cópia das 5h no banco; o botão Atualizar vai ao Google */
    async function ler(aoVivo) {
      if (ocupado) return; ocupado = true; $('#reload').disabled = true; $('#live').textContent = 'Lendo a planilha…';
      try {
        if (aoVivo) S.planilha.aoVivoUmaVez();
        var r = await F.carregar(), antes = meses().join(); D = r.dados;
        if (!datas().length) { $('#corpo').textContent = ''; $('#corpo').append(el('p', 'vd-cartao', 'Nenhuma contagem na planilha.')); }
        else {
          if (!st.mes || (st.mes !== 'ALL' && meses().join() !== antes)) st.mes = mesFechado();
          per.desenhar(); desenhar(); T.avisos(oQueFazer().filter(Boolean));
        }
        $('#live').textContent = S.planilha.carimbo() + (r.avisos.length && S.Portal.equipe ? '. ' + r.avisos.join(' ') : '');
      } catch (e) { console.error(e); $('#live').textContent = 'Não consegui ler a planilha: ' + e.message + (datas().length ? ' Mostrando a última leitura que funcionou.' : ''); }
      finally { ocupado = false; $('#reload').disabled = false; }
    }
    $('#reload').onclick = function () { ler(true); };
    ler(false);
  };
}(window.Soberano = window.Soberano || {}));
