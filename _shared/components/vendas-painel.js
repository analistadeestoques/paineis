/* ==========================================================================
   Soberano.painelVendas: a tela das Vendas do Bar da Piscina (Portal A&B) e da
   Shangrilá (30/12/2026, simulação aprovada em portal/simulacao-vendas/).
   Do geral para o detalhe: resumo do mês, cardápio em cartões, produtos em
   quatro lugares (cada um com uma ação), dia por dia e tabela completa.

   Os números vêm dos arquivos de leitura de cada relatório; aqui só se junta
   produto em GRUPO, pelo nome (REGRAS). O sistema não informa a família de cada
   produto, então os grupos são conferidos com os totais oficiais por família:
   se um produto novo cair no lugar errado, a equipe vê um aviso.
   Requer: formatacao, portal-banco, leitura-planilha, tema, periodo e blocos.
   ========================================================================== */
(function (S) {
  'use strict';
  var T = S.tema, P = S.periodo;
  var LONGO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var SEM = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
  /* Grupos do cardápio: nome na tela e objeto. */
  var GRUPOS = { buffet: ['Buffet e refeições', 'panela'], sem: ['Bebidas sem álcool', 'latinha'], cerveja: ['Cervejas', 'garrafa'], petisco: ['Petiscos e porções', 'batata'],
    prato: ['Pratos', 'prato'], drink: ['Drinks e vinhos', 'drink'], lanche: ['Lanches', 'hamburguer'], picole: ['Picolés', 'picole'], fora: ['Outros serviços', 'mala'] };
  var $ = function (s) { return document.querySelector(s); };
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; if (t === 'button') e.type = 'button'; return e; }
  function n0(v) { return Math.round(v).toLocaleString('pt-BR'); }
  function rs(v) { return 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function curto(v) { var a = Math.abs(v), s = v < 0 ? '-' : ''; return s + 'R$ ' + (a >= 1000 ? (a / 1000).toLocaleString('pt-BR', { maximumFractionDigits: a >= 1e5 ? 0 : 1 }) + ' mil' : n0(a)); }
  function pc(v) { return Math.round(Math.abs(v) * 100) + '%'; }
  function soma(l, f) { return l.reduce(function (t, x) { return t + f(x); }, 0); }

  S.painelVendas = function (cfg) {
    var D = null, st = { i: null, dias: null, med: 'v', g: null, aba: null, busca: '', tudo: false }, per;
    function m() { return D.meses[st.i]; }
    function ant() { return D.meses.findIndex(function (x) { return x.ano === m().ano - 1 && x.mes === m().mes; }); }
    function nomeMes(k, ano) { return LONGO[D.meses[k].mes - 1] + (ano === false ? '' : ' de ' + D.meses[k].ano); }
    function fmt(v) { return st.med === 'v' ? curto(v) : n0(v) + ' un.'; }
    function nomeG(g) { return g === 'fora' && cfg.nomeFora ? cfg.nomeFora : GRUPOS[g][0]; }
    function chip(dif, base, texto) { var c = el('span', 'vd-chip ' + (dif >= 0 ? 'sobe' : 'cai'), (dif >= 0 ? '▲ ' : '▼ ') + (base ? pc(dif / base) : 'novo') + (texto || '')); return c; }

    /* ------- produtos do mês, com o lugar de cada um ------- */
    function produtos(med) {
      var i = st.i, a = ant(), l = Object.keys(D.prod).map(function (k) { var p = D.prod[k]; return { k: k, g: p.g, n: T.nome(k).replace(/ A /g, ' a '), v: p[med][i], a: a >= 0 ? p[med][a] : null, q: p.q[i], r: p.v[i], s: p[med] }; });
      var vivos = l.filter(function (x) { return x.g !== 'fora' && x.v > 0; }).sort(function (x, y) { return y.v - x.v; }), t = soma(vivos, function (x) { return x.v; }), ac = 0;
      vivos.forEach(function (x) { x.forte = ac < t * .8; ac += x.v; });
      l.forEach(function (x) {
        if (x.g === 'fora') return;
        if (!(x.v > 0) && !(x.a > 0)) return;
        x.lugar = a < 0 ? (x.forte ? 'muito' : 'pouco') : x.forte ? (x.v >= x.a ? 'campeao' : 'cuidar') : (x.v >= x.a ? 'promessa' : 'repensar');
      });
      return l;
    }
    var LUGARES = {
      campeao: ['Campeões', 'Vendem muito e cresceram', 'Não deixe faltar.'],
      cuidar: ['Perdendo força', 'Vendem muito, mas caíram', 'Descubra o motivo.'],
      promessa: ['Promessas', 'Vendem pouco, mas cresceram', 'Dê destaque no cardápio.'],
      repensar: ['Para repensar', 'Vendem pouco e caíram', 'Melhore a oferta ou tire.'],
      muito: ['Vendem muito', 'Juntos, são 80% da venda', 'Não deixe faltar.'], pouco: ['Vendem pouco', 'Os outros 20% da venda', 'Dê destaque ou repense.']
    };

    /* ------- 1. manchete com a régua dos meses ------- */
    function manchete() {
      var s = el('section', 'vd-cartao vd-topo'), e = el('div', 'vd-fala'), a = ant(), v = m().valor, dias = st.dias, l;
      if (dias) {
        var ra = P.mesmosDias(dias, -12), la = D.dias.filter(function (d) { return d.iso >= ra[0] && d.iso <= ra[1]; }); l = noPeriodo();
        v = soma(l, function (d) { return d.valor; }); var va = soma(la, function (d) { return d.valor; }), q = soma(l, function (d) { return d.itens; });
        e.append(el('span', 'vd-rotulo', P.nome(dias[0], dias[1], true)), el('strong', 'vd-numero', rs(v)));
        if (va) e.append(chip(v - va, va, ' contra os mesmos dias de ' + ra[0].slice(0, 4)));
        e.append(el('p', 'vd-frase', n0(q) + ' itens, ' + rs(v / (l.length || 1)) + ' por dia. Por dia, o sistema só informa o total: para ver o cardápio e os produtos, escolha um mês inteiro.'));
      } else {
        e.append(el('span', 'vd-rotulo', nomeMes(st.i)), el('strong', 'vd-numero', rs(v)));
        if (a >= 0) e.append(chip(v - D.meses[a].valor, D.meses[a].valor, ' contra ' + nomeMes(a)));
        var f = el('p', 'vd-frase');
        if (a >= 0) {
          var gs = grupos('v').filter(function (x) { return x.g !== 'fora'; }).sort(function (x, y) { return (y.v - y.a) - (x.v - x.a); }), c = gs[0], b = gs[gs.length - 1], dif = v - D.meses[a].valor;
          f.innerHTML = (dif >= 0 ? 'Vendeu <b>' + curto(dif) + ' a mais</b>. ' : 'Vendeu <b>' + curto(-dif) + ' a menos</b>. ') +
            (c.v > c.a ? 'Quem mais ajudou foi <b>' + nomeG(c.g) + '</b> <span>(+' + curto(c.v - c.a) + ')</span>. ' : '') + (b.v < b.a ? 'Quem mais puxou para baixo foi <b>' + nomeG(b.g) + '</b> <span>(−' + curto(b.a - b.v) + ')</span>.' : '');
        } else f.textContent = 'Ainda não há o mesmo mês do ano anterior para comparar.';
        e.append(f);
        var u = el('ul', 'vd-fatos');
        [[n0(m().itens), 'itens vendidos'], [curto(v / m().dias), 'por dia']].concat(cfg.fatos ? cfg.fatos(m(), curto, pc) : [[rs(v / m().itens), 'por item']]).forEach(function (x) { var li = el('li'); li.append(el('b', '', x[0]), ' ' + x[1]); u.append(li); });
        e.append(u);
      }
      s.append(e, regua()); return s;
    }
    function regua() {
      var c = el('div', 'vd-regua'), mx = Math.max.apply(null, D.meses.map(function (x) { return x.valor; })), a = ant(), b = el('div', 'vd-regua-barras');
      c.append(el('h3', '', 'Os ' + D.meses.length + ' meses. Clique para trocar.'));
      D.meses.forEach(function (x, k) {
        var y = D.meses[k - 1], buraco = y ? (x.ano * 12 + x.mes) - (y.ano * 12 + y.mes) - 1 : 0;
        for (; buraco > 0; buraco--) { var z = el('span', 'vd-falta'); z.dataset.dica = 'Sem relatório deste mês'; z.append(el('span', 'vd-torre', ''), el('small', '', '?'), el('small', 'ano', '')); z.firstChild.append(el('i')); b.append(z); }
        var on = !st.dias && k === st.i, bt = el('button', on ? 'on' : !st.dias && k === a ? 'ant' : '');
        bt.setAttribute('aria-label', nomeMes(k) + ': ' + rs(x.valor)); bt.setAttribute('aria-pressed', String(on)); bt.dataset.dica = nomeMes(k) + '\n' + rs(x.valor);
        var t = el('i'); t.style.height = Math.max(3, x.valor / mx * 100) + '%';
        var val = on || (!st.dias && k === a) || x.valor === mx ? el('span', 'vd-regua-v', curto(x.valor).replace('R$ ', '')) : null, torre = el('span', 'vd-torre'); if (val) t.append(val); torre.append(t);
        bt.append(torre, el('small', '', LONGO[x.mes - 1].slice(0, 3)), el('small', 'ano', k === 0 || x.mes === 1 ? x.ano : ''));
        bt.onclick = function () { st.i = k; st.dias = null; per.desenhar(); desenhar(); }; b.append(bt);
      });
      c.append(b); return c;
    }

    /* ------- 2. o cardápio em cartões ------- */
    function grupos(med) {
      var i = st.i, a = ant(), g = {};
      Object.keys(D.prod).forEach(function (k) { var p = D.prod[k], x = g[p.g] || (g[p.g] = { g: p.g, v: 0, a: 0 }); x.v += p[med][i]; if (a >= 0) x.a += p[med][a]; });
      return Object.keys(g).map(function (k) { return g[k]; }).sort(function (x, y) { return y.v - x.v; });
    }
    function cardapio() {
      var s = secao('O que vendeu', 'Clique num grupo para ver só os produtos dele.'), g = el('div', 'vd-grupos'), l = grupos(st.med), t = soma(l, function (x) { return x.v; }) || 1, a = ant();
      s.cab.append(medida());
      if (l.length % 2) g.classList.add('impar');
      l.forEach(function (x) {
        var b = el('button', 'vd-grupo'); b.setAttribute('aria-pressed', String(st.g === x.g));
        var im = new Image(); im.alt = ''; im.src = cfg.objetos + GRUPOS[x.g][1] + '.webp';
        var bar = el('span', 'vd-parte'), i = el('i'); i.style.width = Math.max(2, x.v / t * 100) + '%'; bar.append(i);
        var pe = el('span', 'vd-grupo-pe'); if (a >= 0) pe.append(chip(x.v - x.a, x.a)); pe.append(el('small', '', pc(x.v / t) + ' do total'));
        b.append(im, el('span', 'vd-grupo-nome', nomeG(x.g)), el('strong', '', fmt(x.v)), pe, bar);
        b.onclick = function () { st.g = st.g === x.g ? null : x.g; st.aba = null; st.tudo = false; desenhar(); var p = $('#vd-produtos'); if (st.g && p) p.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };
        g.append(b);
      });
      s.append(g);
      var fora = S.Portal.equipe ? D.fora(i0()) : [];
      if (fora.length) {
        var av = el('div', 'vd-conferir so-equipe'); av.append(el('b', '', 'Produto no grupo errado'));
        av.append(el('p', '', fora.map(function (x) { return nomeG(x.g) + ' está ' + curto(Math.abs(x.dif)) + (x.dif > 0 ? ' acima' : ' abaixo') + ' do total do sistema'; }).join('; ') + '. Deve haver produto novo: avise para incluir no grupo certo. O total do mês está certo.'));
        s.append(av);
      }
      return s;
    }
    function i0() { return st.i; }
    function medida() {
      var d = el('div', 'seg'); d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Medida');
      [['v', 'Em R$'], ['q', 'Em unidades']].forEach(function (x) { var b = el('button', '', x[1]); b.setAttribute('aria-pressed', String(st.med === x[0])); b.onclick = function () { st.med = x[0]; st.aba = null; desenhar(); }; d.append(b); });
      return d;
    }

    /* ------- 3. produtos em quatro lugares ------- */
    function blocoProdutos() {
      var s = secao('Produtos' + (st.g ? ': ' + nomeG(st.g) : ''), ant() >= 0 ? 'Comparados com ' + nomeMes(ant()) + '. "Vendem muito" são os que, juntos, fazem 80% da venda. O risco preto na barra é a venda do ano anterior.' : 'Sem o ano anterior, mostra só quem vende muito e pouco.');
      s.id = 'vd-produtos';
      var todos = produtos(st.med).filter(function (x) { return !st.g || x.g === st.g; }), busca = el('label', 'vd-busca'), inp = el('input'); inp.type = 'search'; inp.placeholder = 'Buscar produto'; inp.value = st.busca; inp.setAttribute('aria-label', 'Buscar produto');
      busca.append(inp); if (st.g) { var x = el('button', 'vd-limpa', 'Ver todos os grupos'); x.onclick = function () { st.g = null; desenhar(); }; s.cab.append(x); } s.cab.append(busca);
      var corpo = el('div'); s.append(corpo);
      inp.oninput = function () { st.busca = inp.value; pinta(); };
      function pinta() {
        corpo.textContent = '';
        if (st.g === 'fora') { corpo.append(linhas(todos.filter(function (x) { return x.v > 0; }))); return; }
        var q = st.busca.trim().toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
        if (q) { var ach = todos.filter(function (x) { return (x.k + ' ' + x.n.toUpperCase()).indexOf(q) >= 0 && (x.v > 0 || x.a > 0); }).sort(function (a, b) { return b.v - a.v; }); corpo.append(ach.length ? linhas(ach) : el('p', 'vd-vazio', 'Nenhum produto com "' + st.busca + '" neste mês.')); return; }
        var ordem = ant() >= 0 ? ['campeao', 'cuidar', 'promessa', 'repensar'] : ['muito', 'pouco'], ab = el('div', 'vd-lugares');
        var por = {}; ordem.forEach(function (o) { por[o] = todos.filter(function (x) { return x.lugar === o; }); });
        if (!st.aba || !por[st.aba]) st.aba = ordem.filter(function (o) { return por[o].length; })[0];
        ordem.forEach(function (o) {
          var L = LUGARES[o], b = el('button', 'vd-lugar ' + o); b.setAttribute('aria-pressed', String(st.aba === o));
          var c = el('span', 'vd-lugar-topo'); c.append(el('b', '', L[0]), el('em', '', String(por[o].length)));
          b.append(c, el('span', '', L[1]), el('strong', '', L[2])); b.onclick = function () { st.aba = o; st.tudo = false; pinta(); }; ab.append(b);
        });
        corpo.append(ab);
        var l = por[st.aba].slice().sort(function (x, y) { return st.aba === 'cuidar' || st.aba === 'repensar' ? (x.v - x.a) - (y.v - y.a) : st.aba === 'promessa' ? (y.v - y.a) - (x.v - x.a) : y.v - x.v; });
        corpo.append(linhas(l));
      }
      pinta(); return s;
    }
    function linhas(l) {
      var c = el('div'), g = el('div', 'vd-lista'), corte = 12, mx = Math.max.apply(null, l.map(function (x) { return Math.max(x.v, x.a || 0); }).concat([1]));
      if (!l.length) return el('p', 'vd-vazio', 'Nenhum produto aqui neste mês.');
      l.slice(0, st.tudo ? l.length : corte).forEach(function (x) {
        var r = el('div', 'vd-item'), n = el('div', 'vd-item-nome'); n.append(el('b', '', x.n), el('small', '', st.med === 'v' ? n0(x.q) + ' un.' : curto(x.r)));
        var b = el('span', 'vd-item-barra'), i = el('i'); i.style.width = Math.max(x.v > 0 ? 1.5 : 0, x.v / mx * 100) + '%'; b.append(i);
        if (x.a) { var t = el('u'); t.style.left = 'calc(' + x.a / mx * 100 + '% - 1px)'; b.append(t); }
        var v = el('div', 'vd-item-valor'); v.append(el('b', '', fmt(x.v)));
        if (x.a !== null) v.append(el('small', x.v >= x.a ? 'sobe' : 'cai', x.a > 0 ? (x.v >= x.a ? '+' : '−') + fmt(Math.abs(x.v - x.a)).replace(' un.', '') : 'novo'));
        r.dataset.dica = x.n + '\n' + nomeMes(st.i) + ': ' + fmt(x.v) + (x.a !== null ? '\n' + nomeMes(ant()) + ': ' + fmt(x.a) : '');
        r.append(n, b, linhazinha(x.s), v); g.append(r);
      });
      c.append(g);
      if (l.length > corte) { var bt = el('button', 'vd-mais', st.tudo ? 'Mostrar só os 12 primeiros' : 'Ver todos os ' + l.length); bt.onclick = function () { st.tudo = !st.tudo; desenhar(); }; c.append(bt); }
      return c;
    }
    function linhazinha(s) {
      var mx = Math.max.apply(null, s) || 1, W = 84, H = 26, p = s.map(function (v, i) { return [(3 + i * (W - 6) / (s.length - 1)).toFixed(1), (H - 4 - Math.max(0, v) / mx * (H - 8)).toFixed(1)]; }), q = p[st.i], h = el('span', 'vd-linha');
      h.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-hidden="true"><polyline points="' + p.map(function (x) { return x.join(); }).join(' ') + '"/><circle cx="' + q[0] + '" cy="' + q[1] + '" r="3.6"/></svg>'; return h;
    }

    /* ------- 4. calendário ------- */
    function noPeriodo() { return D.dias.filter(function (d) { return st.dias ? d.iso >= st.dias[0] && d.iso <= st.dias[1] : d.i === st.i; }); }
    function sem(iso) { return (new Date(iso + 'T12:00').getDay() + 6) % 7; }
    function calendario() {
      var l = noPeriodo(), s = secao('Dia por dia', (st.g || st.busca ? 'O total da casa: por dia, o sistema não separa produto. ' : '') + 'Venda em mil reais. Quanto mais escuro, mais vendeu.'), g = el('div', 'vd-cal-par');
      if (!l.length) { s.append(el('p', 'vd-vazio', 'Nenhuma venda nesses dias.')); return s; }
      var mx = Math.max.apply(null, l.map(function (d) { return d.valor; })), mn = Math.min.apply(null, l.map(function (d) { return d.valor; })), esq = el('div'), fora = {};
      if (S.Portal.equipe) cfg.conferir(D, l).forEach(function (d) { fora[d.iso] = d.porque; });
      var meses = []; l.forEach(function (d) { var k = d.iso.slice(0, 7); if (meses.indexOf(k) < 0) meses.push(k); });
      meses.forEach(function (k) {
        if (meses.length > 1) esq.append(el('h3', '', LONGO[+k.slice(5) - 1] + ' de ' + k.slice(0, 4)));
        var c = el('div', 'vd-cal'); SEM.forEach(function (n) { c.append(el('span', 'vd-cal-dia', n.slice(0, 3))); });
        var u = new Date(+k.slice(0, 4), +k.slice(5), 0).getDate(), por = {}; l.forEach(function (d) { por[d.iso] = d; });
        for (var i = 0; i < sem(k + '-01'); i++) c.append(el('span'));
        for (i = 1; i <= u; i++) { var iso = k + '-' + ('0' + i).slice(-2), d = por[iso], q = el('div', 'vd-cel' + (d ? '' : ' nada')); q.append(el('small', '', i));
          if (d) { var f = mx > mn ? (d.valor - mn) / (mx - mn) : 1, pct = [8, 22, 38, 72, 94][Math.min(4, Math.floor(f * 5))]; q.style.background = 'color-mix(in srgb, var(--t-texto) ' + pct + '%, #fff)'; if (pct > 48) q.classList.add('escuro');
            q.append(el('b', '', (d.valor / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }))); if (d.valor === mx) { q.classList.add('melhor'); q.append(el('em', '', '★')); } if (fora[iso]) { q.classList.add('conferir'); q.append(el('em', '', '!')); }
            q.dataset.dica = SEM[sem(iso)] + ', ' + i + '/' + k.slice(5) + '\n' + rs(d.valor) + '\n' + n0(d.itens) + ' itens' + (fora[iso] ? '\n' + fora[iso] : ''); }
          c.append(q); }
        esq.append(c);
      });
      var dir = el('div', 'vd-semana'), md = SEM.map(function (n, k) { var x = l.filter(function (d) { return sem(d.iso) === k; }); return { n: n, v: x.length ? soma(x, function (d) { return d.valor; }) / x.length : 0, c: x.length }; }), top = md.slice().sort(function (a, b) { return b.v - a.v; }), ba = md.filter(function (x) { return x.c; }).sort(function (a, b) { return a.v - b.v; })[0];
      if (l.length >= 7) {
        var T1 = top[0]; dir.append(el('p', 'vd-conclui', T1.n.charAt(0).toUpperCase() + T1.n.slice(1) + ' é o melhor dia: ' + curto(T1.v) + ' em média, ' + pc(T1.v / ba.v - 1) + ' a mais que ' + ba.n + '.'));
        md.forEach(function (x) { var r = el('div', 'vd-sem-l' + (x === T1 ? ' on' : '')), t = el('span'), i = el('i'); i.style.width = x.v / T1.v * 100 + '%'; t.append(i); r.append(el('span', '', x.n), t, el('b', '', curto(x.v))); dir.append(r); });
      }
      var fk = Object.keys(fora); if (fk.length) { var av = el('div', 'vd-conferir so-equipe'); av.append(el('b', '', fk.length === 1 ? 'Um dia para conferir' : fk.length + ' dias para conferir')); fk.slice(0, 4).forEach(function (k) { av.append(el('p', '', k.slice(8) + '/' + k.slice(5, 7) + ': ' + fora[k])); }); dir.append(av); }
      g.append(esq, dir); s.append(g); return s;
    }

    /* ------- 5. tabela completa ------- */
    function tabela() {
      var a = ant();
      return S.convite(st, 'aberta', 'Tabela completa', 'Clique aqui para ver as unidades e o valor vendido de cada produto em ' + nomeMes(st.i) + (a >= 0 ? ', ao lado de ' + nomeMes(a) : ''), function () {
        var l = produtos('v').filter(function (x) { return (x.v || x.a) && (!st.g || x.g === st.g); }).sort(function (x, y) { return y.q - x.q || y.v - x.v; }), w = el('div', 'vd-rola');
        w.innerHTML = '<table><thead><tr><th>Produto</th><th>Grupo</th><th>Unidades</th><th>Venda</th>' + (a >= 0 ? '<th>' + nomeMes(a) + '</th><th>Diferença</th>' : '') + '</tr></thead><tbody></tbody><tfoot></tfoot></table>';
        l.forEach(function (x) { var r = w.querySelector('tbody').insertRow(); [x.n, nomeG(x.g), n0(x.q), rs(x.v)].concat(a >= 0 ? [rs(x.a), (x.v >= x.a ? '+' : '') + rs(x.v - x.a)] : []).forEach(function (t) { r.insertCell().textContent = t; }); });
        var r = w.querySelector('tfoot').insertRow(), tv = soma(l, function (x) { return x.v; }), ta = soma(l, function (x) { return x.a || 0; }); ['Total', '', n0(soma(l, function (x) { return x.q; })), rs(tv)].concat(a >= 0 ? [rs(ta), rs(tv - ta)] : []).forEach(function (t) { r.insertCell().textContent = t; }); return w;
      });
    }
    function secao(t, sub) { var s = el('section', 'vd-cartao'), c = el('header', 'vd-cab'), x = el('div'); x.append(el('h2', '', t)); if (sub) x.append(el('p', '', sub)); c.append(x); s.append(c); s.cab = c; return s; }

    function oQueFazer() {
      var l = produtos('v'), c = l.filter(function (x) { return x.lugar === 'campeao' || x.lugar === 'muito'; }).sort(function (x, y) { return y.v - x.v; })[0], b = l.filter(function (x) { return x.lugar === 'cuidar'; }).sort(function (x, y) { return (x.v - x.a) - (y.v - y.a); })[0], q = D.prod, i = st.i, a = ant();
      return [c && ['Não deixe faltar', c.n, (a >= 0 ? 'Campeão de ' : 'O mais vendido de ') + nomeMes(i, false) + ': ' + rs(c.v) + ', ' + n0(c.q) + ' un.'], b && ['Descubra por que caiu', b.n, 'De ' + n0(q[b.k].q[a]) + ' para ' + n0(b.q) + ' un. em um ano: ' + rs(b.a - b.v) + ' a menos.']];
    }
    /* o mesmo que clicar no cartão do grupo, sem precisar voltar até ele */
    var sgr = $('#f-grupo');
    function listaGrupos() { sgr.closest('.ctl').hidden = !!st.dias; sgr.textContent = ''; [''].concat(grupos('v').filter(function (x) { return x.v || x.a; }).map(function (x) { return x.g; })).forEach(function (g) { var o = el('option', '', g ? nomeG(g) : 'Todos os grupos'); o.value = g; sgr.append(o); }); sgr.value = st.g || ''; if (sgr.selectedIndex < 0) { st.g = null; sgr.value = ''; } }
    sgr.onchange = function () { st.g = sgr.value || null; st.aba = null; st.tudo = false; desenhar(); };
    function desenhar() {
      var c = $('#corpo'), volta = T.ancora(); c.textContent = ''; listaGrupos();
      T.avisos(oQueFazer().filter(Boolean)); c.append(manchete());
      if (st.dias) { c.append(calendario()); } else { c.append(cardapio(), blocoProdutos(), calendario(), tabela()); }
      volta();
    }

    var dica = el('div', 'vd-dica'); dica.hidden = true; document.body.append(dica);
    document.addEventListener('pointermove', function (e) { var t = e.target.closest && e.target.closest('[data-dica]'); if (!t) { dica.hidden = true; return; } dica.textContent = t.dataset.dica; dica.hidden = false; var w = dica.offsetWidth, h = dica.offsetHeight; dica.style.left = Math.min(e.clientX + 14, innerWidth - w - 8) + 'px'; dica.style.top = (e.clientY + 18 + h > innerHeight ? e.clientY - h - 12 : e.clientY + 18) + 'px'; });

    per = P({
      alvo: $('#f-per'),
      meses: function () { return D ? D.meses.map(function (x, k) { return { v: k, ano: x.ano, mes: x.mes, parcial: !P.mesAcabou(x.ano, x.mes) }; }) : []; },
      valor: function () { return st.i; },
      mudar: function (v) { st.i = v; st.dias = null; st.aba = null; desenhar(); },
      dias: {
        min: function () { return D.dias[0].iso; }, max: function () { return D.dias[D.dias.length - 1].iso; },
        valor: function () { return st.dias; }, escolher: function (a, b) { st.dias = [a, b]; desenhar(); }
      }
    });
    var ocupado = false;
    async function carregar(aoVivo) {
      if (ocupado) return;
      ocupado = true; $('#reload').disabled = true;
      $('#live').textContent = aoVivo ? 'Lendo a planilha no Google…' : 'Lendo a planilha…';
      try {
        if (aoVivo) S.planilha.aoVivoUmaVez();
        var antes = D && st.i !== null ? D.meses[st.i] : null;
        D = await cfg.carregar();
        var k = antes ? D.meses.findIndex(function (x) { return x.ano === antes.ano && x.mes === antes.mes; }) : -1;
        if (k < 0) { k = D.meses.length - 1; if (k && !P.mesAcabou(D.meses[k].ano, D.meses[k].mes)) k--; }   // último mês fechado
        st.i = k; per.desenhar(); desenhar();
        $('#live').textContent = S.planilha.carimbo();
      } catch (e) {
        console.error(e);
        $('#live').textContent = D ? 'Não consegui atualizar: ' + e.message + ' Mostrando a última leitura.' : '';
        if (!D) { $('#corpo').textContent = ''; $('#corpo').append(el('p', 'vd-cartao', 'Não foi possível abrir o relatório: ' + e.message)); }
      } finally { ocupado = false; $('#reload').disabled = false; }
    }
    $('#reload').addEventListener('click', function () { carregar(true); });
    carregar(false);
    return { dados: function () { return D; }, estado: st, grupos: grupos };   // para conferência
  };

  /* ---- de que grupo é cada produto: vale a primeira regra que casar com o nome ---- */
  var REGRAS = {
   ab:[
    ['fora',/DANIFICAD|EXTRAVIADO|^LAVAR|^PASSAR|^COFRE|^TOALHA|COPO PERSONALIZADO|BALDE DE GELO|BOLO DE ANIVERS/],
    ['picole',/PALETITAS|PICOLE|^P\d\d |^ACAI$/],
    ['buffet',/BUFFET|JANTAR|CAFE DA MANHA/],
    ['sem',/^AGUA|^COCA|^FANTA|^GUARANA|^SPRITE|SCHWEPPES|^SUCO|^RED BULL|^CE |CAPPUCCINO|^CHA$|^SHOT/],
    ['cerveja',/AMSTEL|HEINEKEN|DEVASSA|EISENBAHN|BADEN|IMPERIO|SKOL|BRAHMA/],
    ['drink',/CAIPI|GIN |APEROL|MOJITO|MARGARITA|MARTINI|MOSCOW|PINA|SEX ON|COQUETEL|BEIJO NA BOCA|CAMPARI|CACHACA|WHISK|BALLATINES|LABEL|CHIVAS|OLD PAR|CONHAQUE|RUM |TEQUILA|VODKA|VINHO|ESPUMANTE|COZUMEL|^PORTAL BEACH/],
    ['lanche',/CARAIVA|TRANCOSO|MUNDAI|^CLASSIC$|PIZZA|AMERICANO|MISTO|SANDU|HAMB|CHEESE/],
    ['prato',/PROCURANDO NEMO|GALINHA PINT|TOURO FERD|SPAGHETTI|PENNE|TALHARIM|MOQUECA|BOBO|ARROZ PIA|\d00G|AO PANKO COM PURE/],
    ['petisco',/./]
   ],
   sg:[
    ['fora',/DANIFICAD|^TOALHA|ESTACIONAMENTO|UPGRADE|CAMA EXTRA|^PACOTE|CAFE DA MANHA|REFEICAO|CARTAO|^COFRE|DIARIA|MULTA|CONSUMO FECHADO/],
    ['picole',/PICOLE/],
    ['sem',/^AGUA|^COCA|^FANTA|^GUARANA|^SUCO|^RED BULL/],
    ['cerveja',/AMSTEL|HEINEKEN|DEVASSA|SKOL|BRAHMA/],
    ['drink',/CAIPI|GIN |CUBA|PINA|CAMPARI|CACHA|LABEL|RUM |VODKA/],
    ['lanche',/AMERICANO|MISTO|HAMB|CHEESE/],
    ['prato',/ESPAGUETE|MOQUECA|\d00G|STROGONOFF/],
    ['petisco',/./]
   ]};
  /* Famílias do sistema que formam cada grupo, para conferir. Buffet, drinks e serviços
     ficam de fora: neles entram produtos que o sistema deixa sem família. */
  var FAMILIAS = {
    ab: { sem: ['BEBIDAS N ALCOOLICAS'], cerveja: ['CERVEJAS'], petisco: ['PETISCOS', 'PORCOES', 'ESPETINHOS'], prato: ['CARNES', 'AVES', 'PEIXES E FRUTOS DO M', 'MASSAS', 'PRATOS FAMILIA', 'MENU KIDS'], lanche: ['SANDUICHES', 'PIZZAS'], picole: ['SOBREMESAS', 'PALETITAS'] },
    sg: { sem: ['Bebidas não alcoólicas'], cerveja: ['Cervejas'], petisco: ['Petiscos', 'Porções'], prato: ['Carnes', 'Aves', 'Peixes e frutos do mar', 'Massas', 'Pratos família'], lanche: ['Sanduíches'], picole: ['Sobremesas'], drink: ['Coquetéis', 'Bebidas alcoólicas'] }
  };
  function juntar(prod, regras, arruma) {
    var r = {};
    Object.keys(prod).forEach(function (k) {
      var n = arruma(k), g = regras.filter(function (x) { return x[1].test(n); })[0][0], x = r[n] || (r[n] = { g: g, v: [], q: [] });
      ['v', 'q'].forEach(function (c) { prod[k][c].forEach(function (y, i) { x[c][i] = (x[c][i] || 0) + y; }); });
    });
    return r;
  }
  /* fam: { nome: [valor por mês] }. Devolve [{ g, dif }] do mês i com diferença que importa. */
  function foraDoGrupo(prod, fam, mapa, i) {
    return Object.keys(mapa).map(function (g) {
      var oficial = soma(mapa[g], function (f) { return (fam[f] || [])[i] || 0; });
      return { g: g, dif: soma(Object.keys(prod), function (k) { return prod[k].g === g ? prod[k].v[i] : 0; }) - oficial };
    }).filter(function (x) { return Math.abs(x.dif) > 300; });
  }

  /* ---- os dois relatórios no mesmo formato ---- */
  S.painelVendas.lerBar = async function () {
    var d = await S.vendasPortalAB.carregar(), fam = {};
    /* nomes que o PDF cortou no fim da linha */
    var CORTADO = { 'P24 COCO COM DOCE DE': 'P24 COCO COM DOCE DE LEITE 120G PALETITAS', 'PIZZA FRANGO COM': 'PIZZA FRANGO COM CATUPIRY', 'SPAGHETTI COM MOLHO DE': 'SPAGHETTI COM MOLHO DE CAMARAO', 'P14 SORVETE SMURFS BLUE': 'P14 SORVETE SMURFS BLUE ICE 55G PALETITAS' };
    var prod = juntar(d.produtos, REGRAS.ab, function (k) { return CORTADO[k] || k; });
    Object.keys(d.familias).forEach(function (f) { fam[f] = d.familias[f].v; });
    return { meses: d.chaves.map(function (c, i) { return { ano: +c.slice(0, 4), mes: +c.slice(5), valor: d.total.v[i], itens: d.total.q[i], dias: d.diasComVenda[i] || 1 }; }),
      prod: prod, fora: function (i) { return foraDoGrupo(prod, fam, FAMILIAS.ab, i); },
      dias: d.dias.map(function (x) { return { iso: x.iso, valor: x.valor, itens: x.qtde, i: x.i }; }).sort(function (a, b) { return a.iso < b.iso ? -1 : 1; }) };
  };
  S.painelVendas.lerShangrila = async function () {
    var d = await S.vendasShangrila.carregar();
    /* Se o PDF misturar o nome de alguém no do produto, ele é a única parte com minúsculas.
       A planilha já vem limpa (ferramentas/ler.py); isto é a segunda tranca. */
    function limpo(k) { return k.replace(/(^|\s)(?:[A-ZÀ-Ú][a-zà-ú]{2,}|d[eao]s?)(?=[\s,]|$),?/g, ' ').replace(/\s+/g, ' ').trim(); }
    var prod = juntar(d.prod, REGRAS.sg, limpo);
    return { meses: d.meses.map(function (x) { return { ano: +x.m.slice(0, 4), mes: +x.m.slice(5), valor: x.valor, itens: x.itens, dias: x.dias, bar: x.bar, rec: x.rec, taxas: x.taxas, estorno: x.estorno, estornoN: x.estornoN }; }),
      prod: prod, fora: function (i) { return foraDoGrupo(prod, d.fam, FAMILIAS.sg, i); },
      dias: d.ordem.reduce(function (l, c, i) { return l.concat(d.dias[c].map(function (x) { return { iso: x.iso, valor: x.valor, itens: x.itens, i: i }; })); }, []) };
  };
}(window.Soberano = window.Soberano || {}));
