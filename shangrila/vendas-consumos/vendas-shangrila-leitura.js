/* ==========================================================================
   Soberano.vendasShangrila: leitura da planilha VENDAS_SHANGRILA.xlsx e
   contas do painel de vendas (consumos lançados) do Hotel Shangrilá.

   A planilha é gerada por `ferramentas/atualizar.py` a partir dos PDFs do
   relatório "Consumos lançados" (ver notas.md). Abas usadas:
     Resumo mensal    → mes, chave, itens, valor, taxas, dias, bar, recepcao,
                        estorno, estornos        (define a ORDEM dos meses)
     Familia (R$)     → família × mês + TOTAL
     Produto (R$)     → produto × mês + TOTAL
     Produto (qtde)   → idem, em unidades
     Dia a dia        → data, dia_semana, itens, valor

   O relatório não cruza data com produto nem com família, e não separa
   família por departamento: por isso o painel não tem filtro de área, e o que
   é por dia existe só no total. Bar/Restaurante e Recepção aparecem no resumo
   mensal, que é onde o relatório separa os dois.

   Uso: const d = await Soberano.vendasShangrila.carregar();
   Requer: formatacao.js, leitura-planilha.js, config-dados.js, SheetJS (XLSX).
   ========================================================================== */
(function (S) {
  'use strict';

  var FONTE = 'vendas-shangrila';
  var DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];

  // Os nomes de família saem do relatório em CAIXA ALTA e sem acento.
  var NOME_FAMILIA = {
    'AVES': 'Aves', 'BEBIDAS ALCOOLICAS': 'Bebidas alcoólicas',
    'BEBIDAS N ALCOOLICAS': 'Bebidas não alcoólicas', 'CARNES': 'Carnes',
    'CERVEJAS': 'Cervejas', 'COQUETEIS': 'Coquetéis', 'Indefinido': 'Sem família definida',
    'MASSAS': 'Massas', 'PEIXES E FRUTOS DO MAR': 'Peixes e frutos do mar',
    'PETISCOS': 'Petiscos', 'PORCOES': 'Porções', 'PRATOS FAMILIA': 'Pratos família',
    'RECEPCAO': 'Recepção', 'SANDUICHES': 'Sanduíches', 'SOBREMESAS': 'Sobremesas'
  };

  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    var n = S.formato.lerNumeroBR(v);
    return n === null ? 0 : n;
  }
  function texto(v) { return String(v == null ? '' : v).trim(); }
  function nomeFamilia(n) { return NOME_FAMILIA[n] || n; }

  /** Pivô (1ª coluna = nome, demais = meses, última = TOTAL) → { nome: [valores por mês] }. */
  function lerPivo(matriz, meses, arrumarNome) {
    var fora = {};
    if (!matriz || !matriz.length) return fora;
    var cab = matriz[0].map(texto);
    var col = {};
    meses.forEach(function (m) {
      var j = cab.indexOf(m);
      if (j > 0) col[m] = j;
    });
    for (var i = 1; i < matriz.length; i++) {
      var linha = matriz[i] || [];
      var nome = texto(linha[0]);
      if (!nome) continue;
      fora[arrumarNome ? arrumarNome(nome) : nome] =
        meses.map(function (m) { return col[m] === undefined ? 0 : num(linha[col[m]]); });
    }
    return fora;
  }

  async function carregar() {
    var r = await S.planilha.lerFonte(FONTE);
    var arq = (r.arquivos || []).find(function (a) { return a.abas && a.abas['Resumo mensal']; });
    if (!arq) throw new Error('Não achei a planilha VENDAS_SHANGRILA na pasta do Drive.');
    var ab = arq.abas;

    // ---- meses, na ordem da aba Resumo mensal ----
    var resumo = S.planilha.linhasParaObjetos(ab['Resumo mensal']).filter(function (l) { return texto(l.mes); });
    if (!resumo.length) throw new Error('A aba "Resumo mensal" veio vazia.');

    var rot = resumo.map(function (l) { return texto(l.mes); });
    var ordem = resumo.map(function (l) { return texto(l.chave); });
    var porChave = {};
    ordem.forEach(function (c, i) { porChave[c] = i; });

    var meses = resumo.map(function (l, i) {
      var chave = ordem[i];
      var anoPassado = (parseInt(chave.slice(0, 4), 10) - 1) + chave.slice(4);
      var j = porChave[anoPassado] === undefined ? -1 : porChave[anoPassado];
      var valor = num(l.valor);
      return {
        m: chave, rot: rot[i], valor: valor, itens: num(l.itens), taxas: num(l.taxas),
        dias: num(l.dias) || 1, bar: num(l.bar), rec: num(l.recepcao),
        estorno: num(l.estorno), estornoN: num(l.estornos),
        mesAnt: i > 0 ? rot[i - 1] : null,
        varMes: i > 0 && num(resumo[i - 1].valor) ? (valor / num(resumo[i - 1].valor) - 1) * 100 : null,
        iAnoPassado: j,
        varAno: j >= 0 && num(resumo[j].valor) ? (valor / num(resumo[j].valor) - 1) * 100 : null
      };
    });

    // ---- séries por família e por produto ----
    var fam = lerPivo(ab['Familia (R$)'], rot, nomeFamilia);
    var prodV = lerPivo(ab['Produto (R$)'], rot);
    var prodQ = lerPivo(ab['Produto (qtde)'], rot);
    var prod = {};
    Object.keys(prodV).forEach(function (nome) {
      prod[nome] = { v: prodV[nome], q: prodQ[nome] || prodV[nome].map(function () { return 0; }) };
    });

    // ---- dia a dia e média por dia da semana ----
    var dias = {}, semana = {};
    ordem.forEach(function (c) { dias[c] = []; semana[c] = DIAS.map(function () { return 0; }); });
    var soma = {}, conta = {};
    S.planilha.linhasParaObjetos(ab['Dia a dia']).forEach(function (l) {
      var iso = texto(l.data).slice(0, 10);
      if (!iso) return;
      var chave = iso.slice(0, 4) + '.' + iso.slice(5, 7);
      if (dias[chave] === undefined) return;
      var d = new Date(iso + 'T12:00:00');
      var k = isNaN(d) ? -1 : (d.getDay() + 6) % 7;   // 0 = segunda
      dias[chave].push({ iso: iso, d: S.formato.data(iso), dw: k >= 0 ? DIAS[k] : '',
                         itens: num(l.itens), valor: num(l.valor) });
      if (k >= 0) {
        soma[chave + '|' + k] = (soma[chave + '|' + k] || 0) + num(l.valor);
        conta[chave + '|' + k] = (conta[chave + '|' + k] || 0) + 1;
      }
    });
    ordem.forEach(function (c) {
      dias[c].sort(function (a, b) { return a.iso < b.iso ? -1 : 1; });
      semana[c] = DIAS.map(function (_, k) {
        return conta[c + '|' + k] ? soma[c + '|' + k] / conta[c + '|' + k] : 0;
      });
    });

    return {
      ordem: ordem, rot: rot, meses: meses, fam: fam, prod: prod,
      dias: dias, semana: semana, diasSemana: DIAS,
      atualizadoEm: arq.modificado || r.lidoEm
    };
  }

  // ---------- Contas que o painel usa ----------

  /** Famílias que mais subiram e que mais caíram contra o mesmo mês do ano passado. */
  function movimento(d, i, quantas) {
    var j = d.meses[i].iAnoPassado;
    if (j < 0) return null;
    var linhas = Object.keys(d.fam).map(function (nome) {
      var agora = d.fam[nome][i], antes = d.fam[nome][j];
      return { nome: nome, agora: agora, antes: antes, dif: agora - antes,
               pct: antes ? agora / antes - 1 : null };
    }).filter(function (l) { return l.agora || l.antes; });
    linhas.sort(function (a, b) { return a.dif - b.dif; });
    var n = quantas || 5;
    return { mesAnterior: d.rot[j],
             cairam: linhas.filter(function (l) { return l.dif < 0; }).slice(0, n),
             subiram: linhas.filter(function (l) { return l.dif > 0; }).slice(-n).reverse() };
  }

  /** Repartição do mês entre famílias: as maiores + "demais famílias". */
  function reparticao(d, i, quantas) {
    var n = quantas || 7;
    var total = d.meses[i].valor || 1;
    var lista = Object.keys(d.fam).map(function (nome) { return { nome: nome, valor: d.fam[nome][i] }; })
      .filter(function (f) { return f.valor > 0; }).sort(function (a, b) { return b.valor - a.valor; });
    var topo = lista.slice(0, n).map(function (f) { return { nome: f.nome, valor: f.valor, pct: f.valor / total }; });
    var resto = lista.slice(n);
    if (resto.length) {
      var soma = resto.reduce(function (s, f) { return s + f.valor; }, 0);
      topo.push({ nome: 'Demais ' + resto.length + ' famílias', valor: soma, pct: soma / total });
    }
    return topo;
  }

  /** Produtos do mês, por faturamento e por quantidade, e a concentração 80%. */
  function produtosDoMes(d, i) {
    var lista = Object.keys(d.prod).map(function (nome) {
      return { nome: nome, valor: d.prod[nome].v[i], qtde: d.prod[nome].q[i] };
    }).filter(function (p) { return p.valor !== 0 || p.qtde !== 0; });   // estorno conta como movimento
    var porValor = lista.slice().sort(function (a, b) { return b.valor - a.valor; });
    var porQtde = lista.slice().sort(function (a, b) { return b.qtde - a.qtde; });
    var total = porValor.reduce(function (s, p) { return s + p.valor; }, 0);
    var acumulado = 0, n80 = 0;
    for (var k = 0; k < porValor.length; k++) {
      acumulado += porValor[k].valor; n80 = k + 1;
      if (acumulado >= total * 0.8) break;
    }
    var resto = porValor.slice(3);
    return { porValor: porValor, porQtde: porQtde, n80: n80, quantos: porValor.length,
             podio: porValor.slice(0, 3),
             resto: { n: resto.length, valor: resto.reduce(function (s, p) { return s + p.valor; }, 0) } };
  }

  /** Média de faturamento por dia da semana, dentro de um mês (começa na segunda). */
  function semana(d, i) {
    var v = d.semana[d.ordem[i]] || [];
    return DIAS.map(function (dia, k) { return { dia: dia, valor: v[k] || 0 }; });
  }

  /** Dias do mês que fugiram da média: menos de 40% ou mais de 160% do dia médio. */
  function atencao(d, i) {
    var lista = d.dias[d.ordem[i]] || [];
    var media = d.meses[i].valor / (d.meses[i].dias || 1);
    if (!media) return [];
    return lista.filter(function (x) { return x.valor > media * 1.6 || x.valor < media * 0.4; });
  }

  S.vendasShangrila = {
    carregar: carregar,
    movimento: movimento,
    reparticao: reparticao,
    produtosDoMes: produtosDoMes,
    semana: semana,
    atencao: atencao,
    nomeFamilia: nomeFamilia
  };
})(window.Soberano = window.Soberano || {});
