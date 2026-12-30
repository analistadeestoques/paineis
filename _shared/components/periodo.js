/* ==========================================================================
   Soberano.periodo: a escolha do período, igual em todos os relatórios
   (30/12/2026). ‹ Novembro 2026 ›: as setas trocam o mês; o nome abre duas
   abas, Mês (atalhos e os 12 meses do ano) e Dias (calendário: primeiro
   clique é o começo, segundo é o fim).

   Só escolhe. Quem guarda a escolha e faz as contas é o painel:

     var p = Soberano.periodo({
       alvo: elemento,                       // onde desenhar
       meses: () => [{ v, ano, mes, parcial }],   // só os que têm dados
       valor: () => v do mês escolhido,      // ou de um atalho
       mudar: v => { … },                    // mês ou atalho; o painel larga os dias
       atalhos: () => [{ v, nome }],         // opcional: 'Ano todo'…
       dias: {                               // opcional
         min: () => 'aaaa-mm-dd', max: () => 'aaaa-mm-dd',
         valor: () => [de, ate] ou null, escolher: (de, ate) => { … }
       }
     });
     p.desenhar();                           // depois de o painel mudar algo sozinho

   Com dias escolhidos, a seta vai para os MESMOS dias do mês ao lado.
   Ajudas: Soberano.periodo.nome(de, ate), .mesmosDias([de, ate], -1) e
   .mesAcabou(ano, mes). Estilos: periodo.css.
   ========================================================================== */
(function (S) {
  'use strict';
  var ABR = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var LONGO = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  function el(tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto != null) e.textContent = texto;
    if (tag === 'button') e.type = 'button';
    return e;
  }
  function dois(n) { return ('0' + n).slice(-2); }
  function iso(a, m, d) { return a + '-' + dois(m) + '-' + dois(d); }
  function ultimoDia(a, m) { return new Date(a, m, 0).getDate(); }
  function partes(x) { return x.split('-').map(Number); }

  /* '1 a 10 de novembro' ou '25 nov a 5 dez'; comAno acrescenta o ano. */
  function nome(de, ate, comAno) {
    var a = partes(de), b = partes(ate), fim = comAno ? ' ' + b[0] : '';
    if (de === ate) return a[2] + ' de ' + LONGO[a[1] - 1].toLowerCase() + fim;
    if (a[0] === b[0] && a[1] === b[1]) return a[2] + ' a ' + b[2] + ' de ' + LONGO[a[1] - 1].toLowerCase() + fim;
    return a[2] + ' ' + ABR[a[1] - 1] + (a[0] === b[0] ? '' : ' ' + a[0]) + ' a ' + b[2] + ' ' + ABR[b[1] - 1] + fim;
  }
  /* Os mesmos dias, n meses para lá. Mês inteiro continua inteiro; dia 31 vira o último do mês. */
  function mesmosDias(r, n) {
    var a = partes(r[0]), b = partes(r[1]), inteiro = a[2] === 1 && b[2] === ultimoDia(b[0], b[1]);
    return [a, b].map(function (p, i) {
      var t = new Date(p[0], p[1] - 1 + n, 1), A = t.getFullYear(), M = t.getMonth() + 1, u = ultimoDia(A, M);
      return iso(A, M, inteiro && i ? u : Math.min(p[2], u));
    });
  }
  function mesAcabou(a, m) { var h = new Date(); return h.getFullYear() * 12 + h.getMonth() + 1 > a * 12 + m; }

  function periodo(cfg) {
    var caixa = el('div', 'per'), aberto = false, aba = 'mes', ano = null, visto = null, primeiro = null;
    cfg.alvo.appendChild(caixa);

    function meses() { return cfg.meses(); }
    function atalhos() { return cfg.atalhos ? cfg.atalhos() : []; }
    function dias() { return cfg.dias ? cfg.dias.valor() : null; }
    function mesAtual(M) { var v = cfg.valor(); return (M || meses()).filter(function (x) { return x.v === v; })[0]; }

    function botao(classe, texto, id, acao, rotulo) {
      var b = el('button', classe, texto);
      b.dataset.f = id;
      if (rotulo) b.setAttribute('aria-label', rotulo);
      b.addEventListener('click', acao);
      return b;
    }
    function fechar() { aberto = false; ano = visto = primeiro = null; }
    function irMes(v) { fechar(); cfg.mudar(v); desenhar('nome'); }
    function irDias(r, foco) { fechar(); cfg.dias.escolher(r[0], r[1]); desenhar(foco || 'nome'); }
    function cabe(r) { return r[1] >= cfg.dias.min() && r[0] <= cfg.dias.max() && r[0] >= cfg.dias.min(); }

    function cabeca(texto, antes, depois, podeAntes, podeDepois, oque) {
      var c = el('div', 'per-cabeca');
      var a = botao('', '‹', 'antes', antes, oque + ' anterior'), d = botao('', '›', 'depois', depois, oque + ' seguinte');
      a.disabled = !podeAntes; d.disabled = !podeDepois;
      c.append(a, el('b', '', texto), d);
      return c;
    }

    function abaMes() {
      var f = document.createDocumentFragment(), M = meses(), x = mesAtual(), livre = !dias(), v = cfg.valor();
      if (atalhos().length) {
        var q = el('div', 'per-atalhos');
        atalhos().forEach(function (t) {
          var b = botao('', t.nome, 'at' + t.v, function () { irMes(t.v); });
          b.setAttribute('aria-pressed', String(livre && v === t.v));
          q.append(b);
        });
        f.append(q);
      }
      var a = ano || (x || M[M.length - 1]).ano;
      f.append(cabeca(String(a), function () { ano = a - 1; desenhar('antes'); }, function () { ano = a + 1; desenhar('depois'); },
        M.some(function (y) { return y.ano < a; }), M.some(function (y) { return y.ano > a; }), 'Ano'));
      var g = el('div', 'per-meses');
      ABR.forEach(function (n, i) {
        var y = M.filter(function (z) { return z.ano === a && z.mes === i + 1; })[0];
        var b = botao('', n, 'm' + i, function () { irMes(y.v); }, LONGO[i] + ' de ' + a + (y ? (y.parcial ? ', em andamento' : '') : ', sem dados'));
        b.disabled = !y;
        if (y && y.parcial) b.append(el('small', '', 'até agora'));
        if (y) b.setAttribute('aria-pressed', String(livre && y.v === v));
        g.append(b);
      });
      f.append(g);
      return f;
    }

    function abaDias() {
      var f = document.createDocumentFragment(), r = dias(), x = mesAtual(), M = meses(), u = x || M[M.length - 1], min = cfg.dias.min(), max = cfg.dias.max();
      if (!visto) visto = r ? partes(r[1]).slice(0, 2) : [u.ano, u.mes];
      var a = visto[0], m = visto[1], n = ultimoDia(a, m);
      f.append(el('p', 'per-dica', primeiro ? 'Agora clique no último dia.' : 'Clique no primeiro dia e depois no último.'));
      f.append(cabeca(LONGO[m - 1] + ' ' + a, function () { visto = m === 1 ? [a - 1, 12] : [a, m - 1]; desenhar('antes'); },
        function () { visto = m === 12 ? [a + 1, 1] : [a, m + 1]; desenhar('depois'); }, iso(a, m, 1) > min, iso(a, m, n) < max, 'Mês'));
      var s = el('div', 'per-semana'); s.setAttribute('aria-hidden', 'true');
      ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].forEach(function (t) { s.append(el('span', '', t)); });
      f.append(s);
      var g = el('div', 'per-dias'), sel = primeiro ? [primeiro, primeiro] : r;
      for (var i = 0; i < new Date(a, m - 1, 1).getDay(); i++) g.append(el('span'));
      for (i = 1; i <= n; i++) g.append(dia(iso(a, m, i), i));
      f.append(g);
      return f;

      function dia(k, i) {
        var b = botao(!sel ? '' : k === sel[0] || k === sel[1] ? 'ponta' : k > sel[0] && k < sel[1] ? 'meio' : '', i, 'd' + i, function () {
          if (!primeiro) { primeiro = k; desenhar('d' + i); return; }
          irDias([primeiro, k].sort());
        }, i + ' de ' + LONGO[m - 1].toLowerCase());
        b.disabled = k < min || k > max;
        b.setAttribute('aria-pressed', String(!!sel && k >= sel[0] && k <= sel[1]));
        return b;
      }
    }

    function painel() {
      var p = el('div', 'per-painel');
      p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Escolher o período');
      if (cfg.dias) {
        var abas = el('div', 'per-abas');
        [['mes', 'Mês'], ['dias', 'Dias']].forEach(function (t) {
          var b = botao('', t[1], 'aba' + t[0], function () { aba = t[0]; primeiro = null; desenhar('aba' + t[0]); });
          b.setAttribute('aria-pressed', String(aba === t[0]));
          abas.append(b);
        });
        p.append(abas);
      }
      p.append(cfg.dias && aba === 'dias' ? abaDias() : abaMes());
      return p;
    }

    /* foco: o botão que deve ficar com o teclado depois de redesenhar. */
    function desenhar(foco) {
      var M = meses();
      caixa.textContent = '';
      if (!M.length) return;
      var r = dias(), x = mesAtual(M), i = x ? M.indexOf(x) : -1, v = cfg.valor();
      var at = atalhos().filter(function (t) { return t.v === v; })[0];
      var linha = el('div', 'per-linha'), antes, depois;
      if (r) {
        var ra = mesmosDias(r, -1), rd = mesmosDias(r, 1);
        antes = botao('per-seta', '‹', 'menos', function () { irDias(ra, 'menos'); }, 'Os mesmos dias no mês anterior');
        depois = botao('per-seta', '›', 'mais', function () { irDias(rd, 'mais'); }, 'Os mesmos dias no mês seguinte');
        antes.disabled = !cabe(ra); depois.disabled = !cabe(rd);
      } else {
        antes = botao('per-seta', '‹', 'menos', function () { cfg.mudar(M[i - 1].v); desenhar('menos'); }, 'Mês anterior');
        depois = botao('per-seta', '›', 'mais', function () { cfg.mudar(M[i + 1].v); desenhar('mais'); }, 'Mês seguinte');
        antes.disabled = i <= 0; depois.disabled = i < 0 || i >= M.length - 1;
      }
      var n = botao('per-nome', r ? nome(r[0], r[1], true) : x ? LONGO[x.mes - 1] + ' ' + x.ano : at ? at.nome : '', 'nome', function () {
        if (aberto) fechar(); else { fechar(); aberto = true; aba = dias() ? 'dias' : 'mes'; }
        desenhar('nome');
      });
      n.setAttribute('aria-expanded', String(aberto)); n.setAttribute('aria-haspopup', 'dialog');
      linha.append(antes, n, depois);
      caixa.append(linha);
      if (aberto) {
        var p = painel(); caixa.append(p);
        var sobra = p.getBoundingClientRect().right - (document.documentElement.clientWidth - 8);
        if (sobra > 0) p.style.left = -sobra + 'px';
      }
      if (foco) { var alvo = caixa.querySelector('[data-f="' + foco + '"]:not(:disabled)') || n; alvo.focus({ preventScroll: true }); }
    }

    document.addEventListener('pointerdown', function (e) { if (aberto && !caixa.contains(e.target)) { fechar(); desenhar(); } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && aberto) { fechar(); desenhar('nome'); } });
    desenhar();
    return { desenhar: function () { desenhar(); } };
  }

  periodo.nome = nome;
  periodo.mesmosDias = mesmosDias;
  periodo.mesAcabou = mesAcabou;
  S.periodo = periodo;
}(window.Soberano = window.Soberano || {}));
