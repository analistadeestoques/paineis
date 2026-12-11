/* ==========================================================================
   Soberano.curvaABC: classificação A/B/C por participação acumulada no valor.

   Uso:
     Soberano.curvaABC(itens, { valor: i => i.custo, limiteA: 0.80, limiteB: 0.95 })
   Devolve os itens ordenados do maior para o menor valor:
     [{ item, valor, participacao, acumulado, classe: 'A'|'B'|'C' }, ...]

   Regra: o item entra na classe pela participação acumulada ANTES dele.
   Assim o item que "cruza" o limite ainda fica na classe de cima.

   >>> CONFIRMAR: as faixas aprovadas no painel de Consumo (memória
       "painel-consumo"). Até lá vale 80% / 95%.
   ========================================================================== */
(function (S) {
  'use strict';

  function curvaABC(itens, opcoes) {
    var o = opcoes || {};
    var pegaValor = o.valor || function (i) { return i.valor; };
    var limiteA = o.limiteA === undefined ? 0.80 : o.limiteA;
    var limiteB = o.limiteB === undefined ? 0.95 : o.limiteB;

    var lista = (itens || []).map(function (item) {
      var v = Number(pegaValor(item));
      return { item: item, valor: isNaN(v) ? 0 : v };
    }).sort(function (a, b) { return b.valor - a.valor; });

    var total = lista.reduce(function (s, x) { return s + x.valor; }, 0);
    var acum = 0;

    return lista.map(function (x) {
      var antes = total ? acum / total : 0;
      acum += x.valor;
      x.participacao = total ? x.valor / total : 0;
      x.acumulado = total ? acum / total : 0;
      x.classe = antes < limiteA ? 'A' : (antes < limiteB ? 'B' : 'C');
      return x;
    });
  }

  S.curvaABC = curvaABC;
})(window.Soberano = window.Soberano || {});
