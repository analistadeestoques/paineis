/* ==========================================================================
   Soberano.vendasDiPietra: leitura da planilha 2026_DI_PIETRA_&_PALETITAS
   (uma aba por mês: SETEMBRO, OUTUBRO, ...) e regras de cálculo do painel.

   Regras (iguais às do painel aprovado no claude.ai):
   - em cada aba, a tabela começa na linha "PRODUTO" e vai até a linha "TOTAL";
   - colunas usadas: Grupo, Custo unitário, Preço de venda e os dias (01 a 31);
   - grupo em branco conta como Paletitas;
   - um mês só aparece se tiver venda; o "último dia com venda" do mês define se
     ele está em andamento e é o divisor da média por dia;
   - faturamento = unidades × preço; lucro = unidades × (preço − custo); markup = lucro ÷ custo.

   Uso: const r = await Soberano.vendasDiPietra.carregar();
        r.linhas → [{ m: 'aaaa-mm', p: produto, g: marca, pr: preço, c: custo, d: [31 dias], u: unidades }]
        r.meses, r.ultimoDia { 'aaaa-mm': n }, r.diasNoMes { 'aaaa-mm': n }
   Requer: formatacao.js, leitura-planilha.js, config-dados.js
   ========================================================================== */
(function (S) {
  'use strict';

  var MESES = ['JANEIRO', 'FEVEREIRO', 'MARCO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];
  function nrm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toUpperCase(); }
  function dinheiro(v) { var n = S.formato.lerNumeroBR(v); return n === null ? 0 : n; }
  function inteiro(v) {
    if (v === null || v === undefined || v === '') return 0;
    var n = typeof v === 'number' ? Math.trunc(v) : parseInt(String(v), 10);
    return isFinite(n) ? n : 0;
  }

  function lerAba(mes, valores) {
    var h = -1, i;
    for (i = 0; i < valores.length; i++) { var row = valores[i]; if (row && row[0] && nrm(row[0]) === 'PRODUTO') { h = i; break; } }
    if (h < 0) return [];
    var cab = valores[h], gI = -1, cI = -1, pI = -1, dia = {};
    for (var j = 0; j < cab.length; j++) {
      var t = nrm(cab[j]);
      if (t === 'GRUPO') gI = j;
      else if (t === 'CUSTO UNITARIO') cI = j;
      else if (t === 'PRECO DE VENDA') pI = j;
      else if (/^\d{1,2}$/.test(t)) dia[parseInt(t, 10)] = j;
    }
    var out = [];
    for (var k = h + 1; k < valores.length; k++) {
      var r = valores[k];
      if (!r || !r[0] || !String(r[0]).trim()) continue;
      if (nrm(r[0]).indexOf('TOTAL') === 0) break;
      var d = [];
      for (var x = 1; x <= 31; x++) { var idx = dia[x]; d.push(idx !== undefined && idx < r.length ? inteiro(r[idx]) : 0); }
      out.push({
        m: mes, p: String(r[0]).trim(),
        g: gI >= 0 && r[gI] ? String(r[gI]).trim() : 'Paletitas',
        pr: pI >= 0 ? dinheiro(r[pI]) : 0,
        c: cI >= 0 ? dinheiro(r[cI]) : 0,
        d: d
      });
    }
    return out;
  }

  /** Junta as abas: só meses com venda; corta os dias ao tamanho do mês; calcula o último dia com venda. */
  function montar(bruto) {
    var comVenda = {};
    bruto.forEach(function (r) { if (r.d.some(function (v) { return v > 0; })) comVenda[r.m] = true; });
    var meses = Object.keys(comVenda).sort(), dim = {}, ultimo = {};
    meses.forEach(function (m) { dim[m] = new Date(+m.slice(0, 4), +m.slice(5), 0).getDate(); });
    var linhas = bruto.filter(function (r) { return comVenda[r.m]; }).map(function (r) {
      var d = r.d.slice(0, dim[r.m]);
      return { m: r.m, p: r.p, g: r.g, pr: r.pr, c: r.c, d: d, u: d.reduce(function (a, b) { return a + b; }, 0) };
    });
    meses.forEach(function (m) {
      var l = 0;
      linhas.forEach(function (r) { if (r.m === m) r.d.forEach(function (v, i) { if (v > 0 && i + 1 > l) l = i + 1; }); });
      ultimo[m] = l;
    });
    return { linhas: linhas, meses: meses, ultimoDia: ultimo, diasNoMes: dim };
  }

  async function carregar() {
    var dados = await S.planilha.lerFonte('di-pietra-paletitas');
    var bruto = [];
    dados.arquivos.forEach(function (a) {
      var mt = /^(\d{4})_/.exec(a.nome), ano = mt ? mt[1] : String(new Date().getFullYear());
      Object.keys(a.abas || {}).forEach(function (aba) {
        var n = MESES.indexOf(nrm(aba));
        if (n < 0) return; // ignora abas que não são meses (ex.: SOLICITAÇÕES)
        bruto = bruto.concat(lerAba(ano + '-' + (n < 9 ? '0' : '') + (n + 1), a.abas[aba]));
      });
    });
    // ordem cronológica (como no painel antigo): preço e custo da tabela de lucro vêm do mês mais antigo do produto
    bruto.sort(function (a, b) { return a.m < b.m ? -1 : a.m > b.m ? 1 : 0; });
    var r = montar(bruto);
    r.lidoEm = dados.lidoEm;
    return r;
  }

  function agregar(linhas) {
    var a = { u: 0, fat: 0, luc: 0, custo: 0 };
    linhas.forEach(function (r) { a.u += r.u; a.fat += r.u * r.pr; a.luc += r.u * (r.pr - r.c); a.custo += r.u * r.c; });
    a.mk = a.custo > 0 ? a.luc / a.custo : 0;
    return a;
  }

  S.vendasDiPietra = { carregar: carregar, agregar: agregar, _lerAba: lerAba, _montar: montar };
})(window.Soberano = window.Soberano || {});
