/* ==========================================================================
   Soberano.vendasPortalAB: leitura da planilha VENDAS_PORTAL_A&B.xlsx e
   regras de cálculo do painel de vendas do Bar da Piscina do Portal A&B.

   A planilha é gerada pelos scripts de `ferramentas/` a partir dos PDFs que o
   HITS exporta (ver notas.md). Abas usadas:
     Resumo mensal   → mes, itens, valor, dias            (define a ORDEM dos meses)
     Familia (R$)    → familia × mês + TOTAL
     Familia (qtde)  → idem, em unidades
     Produto (R$)    → produto × mês + TOTAL
     Produto (qtde)  → idem, em unidades
     Dia a dia       → data, qtde, valor                  (só no total do bar)

   O relatório do HITS não cruza data com produto: por isso tudo o que é por dia
   existe só no total, e os filtros de família e de produto não alcançam.

   Uso: const d = await Soberano.vendasPortalAB.carregar();
   Requer: formatacao.js, leitura-planilha.js, config-dados.js, SheetJS (XLSX).
   ========================================================================== */
(function (S) {
  'use strict';

  var FONTE = 'vendas-portal-ab';
  var DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    var n = S.formato.lerNumeroBR(v);
    return n === null ? 0 : n;
  }

  /** Pivô (1ª coluna = nome, demais = meses, última = TOTAL) → { nome: [valores por mês] }. */
  function lerPivo(matriz, meses) {
    var fora = {};
    if (!matriz || !matriz.length) return fora;
    var cab = matriz[0].map(function (c) { return String(c == null ? '' : c).trim(); });
    var col = {};
    meses.forEach(function (m) {
      var j = cab.indexOf(m);
      if (j > 0) col[m] = j;
    });
    for (var i = 1; i < matriz.length; i++) {
      var linha = matriz[i] || [];
      var nome = String(linha[0] == null ? '' : linha[0]).trim();
      if (!nome) continue;
      fora[nome] = meses.map(function (m) { return col[m] === undefined ? 0 : num(linha[col[m]]); });
    }
    return fora;
  }

  function juntar(valores, quantidades) {
    var fora = {};
    Object.keys(valores).forEach(function (nome) {
      fora[nome] = { v: valores[nome], q: quantidades[nome] || valores[nome].map(function () { return 0; }) };
    });
    return fora;
  }

  async function carregar() {
    var r = await S.planilha.lerFonte(FONTE);
    var arq = (r.arquivos || []).find(function (a) { return a.abas && a.abas['Resumo mensal']; });
    if (!arq) throw new Error('Não achei a planilha VENDAS_PORTAL_A&B na pasta do Drive.');
    var ab = arq.abas;

    // ---- meses, na ordem da aba Resumo mensal ----
    var resumo = S.planilha.linhasParaObjetos(ab['Resumo mensal']);
    var meses = [], diasComVenda = [], itens = [], valores = [];
    resumo.forEach(function (l) {
      var m = String(l.mes == null ? '' : l.mes).trim();
      if (!m) return;
      meses.push(m);
      diasComVenda.push(num(l.dias));
      itens.push(num(l.itens));
      valores.push(num(l.valor));
    });
    if (!meses.length) throw new Error('A aba "Resumo mensal" veio vazia.');

    // ---- séries por família e por produto ----
    var familias = juntar(lerPivo(ab['Familia (R$)'], meses), lerPivo(ab['Familia (qtde)'], meses));
    var produtos = juntar(lerPivo(ab['Produto (R$)'], meses), lerPivo(ab['Produto (qtde)'], meses));

    // ---- dia a dia (só total) ----
    var dias = S.planilha.linhasParaObjetos(ab['Dia a dia']).map(function (l) {
      var iso = String(l.data || '').slice(0, 10);
      var d = new Date(iso + 'T12:00:00');
      return { iso: iso, data: S.formato.data(iso), qtde: num(l.qtde), valor: num(l.valor),
               mes: iso.slice(0, 7), ds: isNaN(d) ? '' : DIAS[d.getDay()] };
    }).filter(function (d) { return d.iso; });

    // Liga 'aaaa-mm' do dia a dia ao rótulo 'nov/26' da aba Resumo mensal, pela ordem.
    var chaves = [];
    dias.forEach(function (d) { if (chaves.indexOf(d.mes) < 0) chaves.push(d.mes); });
    chaves.sort();
    var porRotulo = {};
    meses.forEach(function (m, i) { porRotulo[m] = chaves[i]; });
    var indicePorChave = {};
    meses.forEach(function (m, i) { indicePorChave[porRotulo[m]] = i; });
    dias.forEach(function (d) { d.i = indicePorChave[d.mes]; });

    return {
      meses: meses,
      chaves: chaves,
      total: { v: valores, q: itens },
      dias: dias,
      diasComVenda: diasComVenda,
      familias: familias,
      produtos: produtos,
      atualizadoEm: arq.modificado || r.lidoEm
    };
  }

  // ---------- Contas que o painel usa ----------

  /** Série do que está filtrado: total do bar, uma família ou um produto. */
  function alvo(d, familia, produto) {
    if (produto && d.produtos[produto]) return { tipo: 'produto', nome: produto, serie: d.produtos[produto] };
    if (familia && d.familias[familia]) return { tipo: 'familia', nome: familia, serie: d.familias[familia] };
    return { tipo: 'total', nome: 'Bar da Piscina', serie: d.total };
  }

  /** Famílias que mais subiram e que mais caíram contra o mesmo mês do ano anterior. */
  function movimento(d, i, quantas) {
    var ant = i - 12;
    if (ant < 0) return null;
    var linhas = Object.keys(d.familias).map(function (nome) {
      var s = d.familias[nome];
      return { nome: nome, agora: s.v[i], antes: s.v[ant],
               dif: s.v[i] - s.v[ant], pct: s.v[ant] ? s.v[i] / s.v[ant] - 1 : null };
    }).filter(function (l) { return l.agora || l.antes; });
    linhas.sort(function (a, b) { return a.dif - b.dif; });
    var n = quantas || 3;
    return { cairam: linhas.slice(0, n), subiram: linhas.slice(-n).reverse(), mesAnterior: d.meses[ant] };
  }

  /** Repartição do mês entre famílias: as maiores + "outras N famílias". */
  function reparticao(d, i, quantas) {
    var n = quantas || 6;
    var total = d.total.v[i] || 1;
    var lista = Object.keys(d.familias).map(function (nome) {
      return { nome: nome, valor: d.familias[nome].v[i] };
    }).filter(function (f) { return f.valor > 0; }).sort(function (a, b) { return b.valor - a.valor; });
    var topo = lista.slice(0, n).map(function (f) { return { nome: f.nome, valor: f.valor, pct: f.valor / total }; });
    var resto = lista.slice(n);
    if (resto.length) {
      var soma = resto.reduce(function (s, f) { return s + f.valor; }, 0);
      topo.push({ nome: 'Outras ' + resto.length + ' famílias', valor: soma, pct: soma / total });
    }
    return topo;
  }

  /** Produtos do mês, por faturamento e por quantidade, e a concentração 80%. */
  function produtosDoMes(d, i) {
    var lista = Object.keys(d.produtos).map(function (nome) {
      var s = d.produtos[nome];
      return { nome: nome, valor: s.v[i], qtde: s.q[i] };
    }).filter(function (p) { return p.valor !== 0 || p.qtde !== 0; });  // estorno conta como movimento
    var porValor = lista.slice().sort(function (a, b) { return b.valor - a.valor; });
    var porQtde = lista.slice().sort(function (a, b) { return b.qtde - a.qtde; });
    var total = porValor.reduce(function (s, p) { return s + p.valor; }, 0);
    var acumulado = 0, n80 = 0;
    for (var k = 0; k < porValor.length; k++) {
      acumulado += porValor[k].valor; n80 = k + 1;
      if (acumulado >= total * 0.8) break;
    }
    var resto = porValor.slice(3);
    return {
      porValor: porValor, porQtde: porQtde, n80: n80, quantos: porValor.length,
      podio: porValor.slice(0, 3),
      resto: { n: resto.length, valor: resto.reduce(function (s, p) { return s + p.valor; }, 0) }
    };
  }

  /** Média de faturamento por dia da semana, dentro de um mês. */
  function semana(d, i) {
    var soma = {}, conta = {};
    d.dias.forEach(function (x) {
      if (x.i !== i || !x.ds) return;
      soma[x.ds] = (soma[x.ds] || 0) + x.valor;
      conta[x.ds] = (conta[x.ds] || 0) + 1;
    });
    // começa na segunda, como o calendário de trabalho
    return DIAS.slice(1).concat([DIAS[0]]).map(function (dia) {
      return { dia: dia, valor: conta[dia] ? soma[dia] / conta[dia] : 0, dias: conta[dia] || 0 };
    });
  }

  /**
   * Dias do mês em que o valor por item fugiu da média: abaixo de 40% ou acima
   * de 2,5x. Volume de dia cheio com faturamento de dia parado costuma ser
   * lançamento com valor zerado, cortesia ou estorno.
   */
  function atencao(d, i) {
    var doMes = d.dias.filter(function (x) { return x.i === i && x.qtde > 0; });
    if (!doMes.length) return [];
    var itens = doMes.reduce(function (s, x) { return s + x.qtde; }, 0);
    var valor = doMes.reduce(function (s, x) { return s + x.valor; }, 0);
    var medio = itens ? valor / itens : 0;
    if (!medio) return [];
    return doMes.map(function (x) {
      return { data: x.data, qtde: x.qtde, valor: x.valor, medioDia: x.valor / x.qtde, medioMes: medio };
    }).filter(function (x) {
      return x.medioDia < medio * 0.4 || x.medioDia > medio * 2.5;
    }).sort(function (a, b) { return a.medioDia - b.medioDia; });
  }

  S.vendasPortalAB = {
    carregar: carregar,
    alvo: alvo,
    movimento: movimento,
    reparticao: reparticao,
    produtosDoMes: produtosDoMes,
    semana: semana,
    atencao: atencao
  };
})(window.Soberano = window.Soberano || {});
