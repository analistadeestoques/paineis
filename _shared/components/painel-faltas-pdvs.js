/* ==========================================================================
   Soberano.painelFaltasPdvs(cfg): montagem da tela dos painéis de Faltas PDVs.
   Layout aprovado em 11/12/2026 (portal-beach/faltas-pdvs/simulacao.html).
   Usado por portal-beach/faltas-pdvs e shangrila/faltas-pdvs: mesmo layout,
   unidade, setores, título e cor (classe do <body>) diferentes.
   Requer: formatacao, leitura-planilha, config-dados, faltas-pdvs-leitura e os
   componentes ajuda, header-painel, filtro-topo, cartao-resumo,
   tabela-expansivel, grafico-base. Estilos: painel-faltas-pdvs.css.
   ========================================================================== */
(function (Sg) {
  'use strict';

  /** cfg: { unidade, setores: [...], titulo } */
  Sg.painelFaltasPdvs = function (cfg) {
  var S = window.Soberano, F = S.faltasPdvs, fmt = S.formato;
  var UNIDADE = cfg.unidade;
  var SETORES = cfg.setores;
  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  var DIAS_SEMANA = [['Seg', 1], ['Ter', 2], ['Qua', 3], ['Qui', 4], ['Sex', 5], ['Sáb', 6], ['Dom', 0]];

  var REG = [];                       // registros da unidade
  var st = { mes: 'ALL', setor: 'ALL', cmpA: null, cmpB: null, dowProduto: 'ALL', dowMes: null, unid: 'R$', saldoAberto: false };
  var main = document.getElementById('conteudo');

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function nomeMes(k) { return MESES[+k.slice(5) - 1] + '/' + k.slice(0, 4); }
  function meses() { var s = {}; REG.forEach(function (r) { s[r.m] = true; }); return Object.keys(s).sort(); }
  function base() { return REG.filter(function (r) { return st.setor === 'ALL' || r.s === st.setor; }); }
  function doMes(regs, k) { return k === 'ALL' ? regs : regs.filter(function (r) { return r.m === k; }); }
  function hojeIso() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function emAndamento(k) { return hojeIso() <= k + '-28'; }
  function vazio(txt) { return el('p', 'vazio', txt); }

  /* ---------- cabeçalho ---------- */
  document.getElementById('topo').appendChild(S.headerPainel({
    titulo: cfg.titulo,
    ajuda: 'Faltas e sobras das conferências dos PDVs, em R$ (quantidade × valor unitário).\n' +
           'O mês vai do dia 29 do mês anterior ao dia 28.\n' +
           'O valor unitário é sempre o da planilha mais recente, aplicado a todos os meses.\n' +
           'Produtos com nomes diferentes são somados pela lista de equivalências.\n' +
           'Fonte: pastas de conferências dos PDVs de 2026 e 2027 no Google Drive.',
    onAtualizar: carregar
  }));

  /* ---------- blocos ---------- */
  function blocoFiltros() {
    var ms = meses();
    return S.filtroTopo({
      filtros: [
        { id: 'mes', rotulo: 'Mês', valor: st.mes, opcoes: [{ valor: 'ALL', rotulo: 'Todos os meses' }].concat(ms.map(function (k) { return { valor: k, rotulo: nomeMes(k) }; })) },
        { id: 'setor', rotulo: 'Setor', valor: st.setor, opcoes: [{ valor: 'ALL', rotulo: 'Todos' }].concat(SETORES.map(function (s) { return { valor: s, rotulo: s }; })) }
      ],
      onChange: function (v) { st.mes = v.mes; st.setor = v.setor; desenhar(); }
    });
  }

  function blocoCartoes() {
    var a = F.somar(doMes(base(), st.mes));
    return S.grupoCartoes([
      S.cartaoResumo({ rotulo: 'Faltas', valor: a.fv, cor: 'var(--cor-falta)', destaque: true }),
      S.cartaoResumo({ rotulo: 'Sobras', valor: a.sv, cor: 'var(--cor-sobra)' }),
      S.cartaoResumo({ rotulo: 'Saldo', valor: a.dv, corPorSinal: true, ajuda: 'Saldo = sobras − faltas.' })
    ]);
  }

  function blocoResumo() {
    var b = base(), linhas = meses().map(function (k) {
      var a = F.somar(doMes(b, k));
      return { mes: nomeMes(k), faltas: a.fv, sobras: a.sv, saldo: a.dv };
    }).filter(function (l) { return l.faltas || l.sobras; });
    return S.secao({
      titulo: 'Resumo por mês',
      conteudo: linhas.length ? S.tabela({
        colunas: [
          { id: 'mes', rotulo: 'Mês' },
          { id: 'faltas', rotulo: 'Faltas', formato: 'moeda' },
          { id: 'sobras', rotulo: 'Sobras', formato: 'moeda' },
          { id: 'saldo', rotulo: 'Saldo', formato: 'moeda', sinal: true }
        ],
        linhas: linhas
      }) : vazio('Sem lançamentos para esse filtro.')
    });
  }

  function blocoComparar() {
    var b = base(), ks = meses().filter(function (k) { return b.some(function (r) { return r.m === k; }); });
    var box = el('div');
    if (ks.length < 2) {
      box.appendChild(vazio('São precisos dois meses com lançamentos.'));
      return S.secao({ titulo: 'Comparar dois meses', conteudo: box });
    }
    var fechados = ks.filter(function (k) { return !emAndamento(k); }), pool = fechados.length >= 2 ? fechados : ks;
    if (ks.indexOf(st.cmpA) < 0) st.cmpA = pool[pool.length - 2];
    if (ks.indexOf(st.cmpB) < 0) st.cmpB = pool[pool.length - 1];
    var opcoes = ks.map(function (k) { return { valor: k, rotulo: nomeMes(k) }; });
    box.appendChild(S.filtroTopo({
      filtros: [
        { id: 'a', rotulo: 'Mês 1', opcoes: opcoes, valor: st.cmpA },
        { id: 'b', rotulo: 'Mês 2', opcoes: opcoes, valor: st.cmpB }
      ],
      onChange: function (v) { st.cmpA = v.a; st.cmpB = v.b; trocar('cmp', blocoComparar()); }
    }));
    var A = F.somar(doMes(b, st.cmpA)), B = F.somar(doMes(b, st.cmpB));
    box.appendChild(S.graficoColunas({
      categorias: ['Faltas', 'Sobras', 'Saldo'],
      series: [
        { nome: nomeMes(st.cmpA), cor: '#9FB7C4', valores: [A.fv, A.sv, A.dv] },
        { nome: nomeMes(st.cmpB), cor: 'var(--cor-identidade)', valores: [B.fv, B.sv, B.dv] }
      ],
      formato: 'moeda', altura: 230
    }));
    var s = S.secao({ titulo: 'Comparar dois meses', conteudo: box });
    s.dataset.bloco = 'cmp';
    return s;
  }

  function ranking(falta) {
    var by = {};
    doMes(base(), st.mes).forEach(function (r) {
      if (falta ? r.q >= 0 : r.q <= 0) return;
      var x = by[r.i] || (by[r.i] = { rotulo: r.i, valor: 0, q: 0 });
      x.valor += Math.abs(r.q) * r.p; x.q += Math.abs(r.q);
    });
    var l = Object.keys(by).map(function (k) { return by[k]; })
      .filter(function (x) { return x.valor > 0; })
      .sort(function (a, b) { return b.valor - a.valor || b.q - a.q; })
      .slice(0, 10);
    return S.secao({
      titulo: falta ? 'Itens que mais faltam' : 'Itens que mais sobram',
      conteudo: l.length ? S.graficoBarras({ itens: l, cor: falta ? 'var(--cor-falta)' : 'var(--cor-sobra)', formato: 'moeda', ordenar: false })
                         : vazio(falta ? 'Nenhuma falta nesse filtro.' : 'Nenhuma sobra nesse filtro.')
    });
  }

  function blocoDiaSemana() {
    var b = base(), ks = meses();
    if (st.dowMes === null) st.dowMes = ks[ks.length - 1] || 'ALL';
    var produtos = {}; b.forEach(function (r) { produtos[r.i] = true; });
    var lista = Object.keys(produtos).sort(function (x, y) { return F._norm(x) < F._norm(y) ? -1 : 1; });
    if (st.dowProduto !== 'ALL' && !produtos[st.dowProduto]) st.dowProduto = 'ALL';
    var box = el('div');
    box.appendChild(S.filtroTopo({
      filtros: [
        { id: 'produto', rotulo: 'Produto', valor: st.dowProduto, opcoes: [{ valor: 'ALL', rotulo: 'Todos os produtos' }].concat(lista.map(function (p) { return { valor: p, rotulo: p }; })) },
        { id: 'mes', rotulo: 'Mês', valor: st.dowMes, opcoes: [{ valor: 'ALL', rotulo: 'Todos os meses' }].concat(ks.map(function (k) { return { valor: k, rotulo: nomeMes(k) }; })) }
      ],
      onChange: function (v) { st.dowProduto = v.produto; st.dowMes = v.mes; trocar('dow', blocoDiaSemana()); }
    }));
    var Fv = [0, 0, 0, 0, 0, 0, 0], Sv = [0, 0, 0, 0, 0, 0, 0];
    doMes(b, st.dowMes).forEach(function (r) {
      if (!r.d || !r.q || (st.dowProduto !== 'ALL' && r.i !== st.dowProduto)) return;
      var v = Math.abs(r.q * r.p);
      if (r.q < 0) Fv[r.w] += v; else Sv[r.w] += v;
    });
    var temDados = Fv.some(Boolean) || Sv.some(Boolean);
    box.appendChild(temDados ? S.graficoColunas({
      categorias: DIAS_SEMANA.map(function (d) { return d[0]; }),
      series: [
        { nome: 'Faltas', cor: 'var(--cor-falta)', valores: DIAS_SEMANA.map(function (d) { return Fv[d[1]]; }) },
        { nome: 'Sobras', cor: 'var(--cor-sobra)', valores: DIAS_SEMANA.map(function (d) { return Sv[d[1]]; }) }
      ],
      formato: 'moeda', altura: 260, largura: 1150
    }) : vazio('Sem faltas nem sobras para essa escolha.'));
    var s = S.secao({ titulo: 'Falta e sobra por dia da semana', conteudo: box });
    s.dataset.bloco = 'dow';
    return s;
  }

  function blocoSaldo() {
    var ks = meses(), k = st.mes !== 'ALL' ? st.mes : ks[ks.length - 1];
    var conteudo = el('div');
    conteudo.appendChild(S.filtroTopo({
      filtros: [{ id: 'unid', rotulo: 'Mostrar', valor: st.unid, opcoes: [{ valor: 'R$', rotulo: 'Em R$' }, { valor: 'UN', rotulo: 'Em unidades' }] }],
      onChange: function (v) { st.unid = v.unid; st.saldoAberto = true; trocar('saldo', blocoSaldo()); }
    }));
    if (!k) { conteudo.appendChild(vazio('Sem lançamentos.')); }
    else {
      var R = st.unid === 'R$', dias = F.diasDoCiclo(k), por = {};
      doMes(base(), k).forEach(function (r) {
        if (!r.d || !r.q) return;
        var v = R ? r.q * r.p : r.q, it = por[r.i] || (por[r.i] = { grupo: r.g || 'Outros', produto: r.i, total: 0 });
        it['d' + r.d] = (it['d' + r.d] || 0) + v; it.total += v;
      });
      var linhas = [];
      F.ORDEM_GRUPOS.forEach(function (g) {
        Object.keys(por).map(function (n) { return por[n]; })
          .filter(function (it) { return it.grupo === g && Math.abs(it.total) + dias.reduce(function (s, d) { return s + Math.abs(it['d' + d] || 0); }, 0) > 1e-9; })
          .sort(function (a, b) { return F._norm(a.produto) < F._norm(b.produto) ? -1 : 1; })
          .forEach(function (it) {
            dias.forEach(function (d) { if (it['d' + d] && Math.abs(it['d' + d]) < 1e-9) delete it['d' + d]; });
            linhas.push(it);
          });
      });
      var num = function (v) { return R ? fmt.numero(v, 2) : fmt.numero(v, Math.abs(v % 1) > 1e-9 ? 1 : 0); };
      var colunas = [{ id: 'produto', rotulo: 'Produto (' + (R ? 'R$' : 'un.') + ') — ' + nomeMes(k) }]
        .concat(dias.map(function (d) { return { id: 'd' + d, rotulo: String(+d.slice(8)), formato: num, sinal: true }; }))
        .concat([{ id: 'total', rotulo: 'Total', formato: R ? 'moeda' : num, sinal: true }]);
      if (linhas.length) {
        var grade = S.tabela({ colunas: colunas, linhas: linhas, agruparPor: 'grupo' });
        grade.classList.add('grade-dias');
        conteudo.appendChild(grade);
      } else conteudo.appendChild(vazio('Sem lançamentos para esse filtro.'));
    }
    var s = S.secaoExpansivel({
      titulo: 'Saldo por produto e por dia',
      ajuda: 'Positivo = sobra, negativo = falta. Os produtos seguem os grupos da planilha.\nCom "Todos os meses" no filtro, mostra o mês mais recente.',
      conteudo: conteudo,
      aberta: st.saldoAberto
    });
    s.dataset.bloco = 'saldo';
    s.querySelector('.sb-expansivel-cabeca').addEventListener('click', function () { st.saldoAberto = !s.corpo.hidden; });
    return s;
  }

  function trocar(nome, novo) {
    var velho = main.querySelector('[data-bloco="' + nome + '"]');
    if (velho) velho.replaceWith(novo);
  }

  function desenhar() {
    main.innerHTML = '';
    main.appendChild(blocoFiltros());
    main.appendChild(blocoCartoes());
    var l1 = el('div', 'duas'); l1.appendChild(blocoResumo()); l1.appendChild(blocoComparar()); main.appendChild(l1);
    var l2 = el('div', 'duas'); l2.appendChild(ranking(true)); l2.appendChild(ranking(false)); main.appendChild(l2);
    main.appendChild(blocoDiaSemana());
    main.appendChild(blocoSaldo());
  }

  /* ---------- leitura (ao abrir e no botão Atualizar) ---------- */
  async function carregar() {
    var r = await F.carregar({ unidade: UNIDADE });
    REG = r.registros;
    window.__faltas = r; // para conferência de totais
    desenhar();
  }

  carregar().catch(function (e) {
    console.error(e);
    var p = document.getElementById('estado');
    if (p) { p.className = 'estado erro'; p.textContent = 'Não foi possível ler as planilhas: ' + e.message; }
  });
  };
})(window.Soberano = window.Soberano || {});
