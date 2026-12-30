/* ==========================================================================
   Soberano.resumos: o número principal de cada relatório, para o cartão do
   Início (29/12/2026).

   Quem faz a conta é o arquivo de leitura do PRÓPRIO painel: o número do
   cartão é o mesmo que a pessoa vê ao abrir. Os arquivos só são baixados
   quando a cópia do banco mudou (uma vez por dia); o resultado fica guardado
   no navegador e some no "sair".

   Relatório novo sem linha aqui funciona igual: o cartão só não traz número.
   Requer: formatacao.js, portal-banco.js, leitura-planilha.js.
   ========================================================================== */
(function (S) {
  'use strict';
  var KRES = 'portal-soberano-resumos';
  var XLSX_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

  function hojeIso() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  /* 'aaaa-mm' -> 'novembro', com o ano quando ele não é o de agora. */
  function mes(k) {
    var ano = k.slice(0, 4);
    return MESES[+k.slice(5, 7) - 1] + (ano === hojeIso().slice(0, 4) ? '' : ' de ' + ano);
  }
  function numero(v, casas) { return v.toLocaleString('pt-BR', { minimumFractionDigits: casas || 0, maximumFractionDigits: casas || 0 }); }
  function dinheiro(v) {
    var a = Math.abs(v), sinal = v < 0 && Math.round(a) > 0 ? '-' : '';
    if (a >= 999950) return sinal + 'R$ ' + numero(a / 1e6, 1) + ' mi';
    return sinal + 'R$ ' + (a >= 10000 ? numero(a / 1000, 1) + ' mil' : numero(Math.round(a)));
  }
  function ultimo(l) { return l[l.length - 1]; }

  function faltas(unidade) {
    return async function () {
      var F = S.faltasPdvs, r = (await F.carregar({ unidade: unidade })).registros, ms = {};
      r.forEach(function (x) { ms[x.m] = true; });
      var todos = Object.keys(ms).sort(), fechados = todos.filter(function (k) { return hojeIso() > k + '-28'; });
      var k = ultimo(fechados.length ? fechados : todos);
      if (!k) return null;
      return [dinheiro(F.somar(r.filter(function (x) { return x.m === k; })).dv), 'saldo de ' + mes(k)];
    };
  }

  var CONTAS = {
    'portal-beach/consumo-por-setor': { xlsx: true, libs: ['portal-beach/consumo-por-setor/consumo-leitura.js?v=2'], conta: async function () {
      var M = await S.consumo.carregar(), k = ultimo(M.closedList()), i = M.MI[k];
      var num = S.consumo.MBYKEY[k];
      return [dinheiro(M.sumC(['CAFE', 'COZ'], [k]) + M.corCost(k)), 'em ' + mes(i.ano + '-' + ('0' + num[3]).slice(-2))];
    } },
    'portal-beach/faltas-pdvs': { libs: ['_shared/lib/faltas-pdvs-leitura.js'], conta: faltas('Portal Beach') },
    'shangrila/faltas-pdvs': { libs: ['_shared/lib/faltas-pdvs-leitura.js'], conta: faltas('Shangrila') },
    /* Rendimento de todos os lotes, como o painel mostra ao abrir. A regra
       (lote sem pesos não entra; líquido ÷ bruto) é a de lerLotes, no painel. */
    'portal-beach/a-la-carte': { libs: [], conta: async function () {
      var d = await S.planilha.lerFonte('a-la-carte'), b = 0, l = 0, ler = S.formato.lerNumeroBR;
      function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toUpperCase(); }
      d.arquivos.forEach(function (a) {
        var aba = Object.keys(a.abas).filter(function (n) { return norm(n) === 'A_LA_CARTE'; })[0] || Object.keys(a.abas)[0];
        var linhas = a.abas[aba] || [], cab = (linhas[0] || []).map(norm);
        var p = cab.indexOf('PROTEINA'), cb = cab.findIndex(function (c) { return /^PESO BRUTO/.test(c); }), cl = cab.findIndex(function (c) { return /^PESO LIQUIDO/.test(c); });
        linhas.slice(1).forEach(function (r) {
          var bruto = ler(r[cb]), liq = ler(r[cl]);
          if (!String(r[p] == null ? '' : r[p]).trim() || !(bruto > 0) || liq === null) return;
          b += bruto; l += liq;
        });
      });
      return b ? [numero(l / b * 100, 1) + '%', 'de rendimento'] : null;
    } },
    'portal-beach/vendas-di-pietra-paletitas': { libs: ['portal-beach/vendas-di-pietra-paletitas/vendas-leitura.js'], conta: async function () {
      var V = S.vendasDiPietra, r = await V.carregar(), u = ultimo(r.meses);
      var k = r.meses.length > 1 && r.ultimoDia[u] < r.diasNoMes[u] ? r.meses[r.meses.length - 2] : u;   // último mês fechado, como no relatório
      return k ? [numero(V.agregar(r.linhas.filter(function (x) { return x.m === k; })).u) + ' un.', 'em ' + mes(k)] : null;
    } },
    'portal-beach/cancelamentos': { libs: [], conta: async function () {
      var d = await S.Portal.dadosDoRelatorio('portal-beach/cancelamentos'), l = (d && d.conteudo && d.conteudo.rows) || [];
      return l.length ? [numero(l.length), 'lançamentos cancelados'] : null;
    } },
    'portal-ab/vendas-bar-piscina': { xlsx: true, libs: ['portal-ab/vendas-bar-piscina/vendas-ab-leitura.js'], conta: async function () {
      var d = await S.vendasPortalAB.carregar();
      return [dinheiro(ultimo(d.total.v)), 'em ' + mes(ultimo(d.chaves))];
    } },
    'shangrila/vendas-consumos': { xlsx: true, libs: ['shangrila/vendas-consumos/vendas-shangrila-leitura.js'], conta: async function () {
      var m = ultimo((await S.vendasShangrila.carregar()).meses);
      return [dinheiro(m.valor), 'em ' + mes(m.m.replace('.', '-'))];
    } },
    'moteis/faltas-pdv': { libs: ['moteis/faltas-pdv/moteis-leitura.js'], conta: async function () {
      var r = (await S.faltasMoteis.carregar()).dados, k = (ultimo(Object.keys(r).sort()) || '').slice(0, 7), l = [];
      if (!k) return null;
      Object.keys(r).forEach(function (d) { if (d.slice(0, 7) === k) l = l.concat(r[d]); });
      var s = S.faltasMoteis.soma(l);
      return s.n ? [dinheiro(s.s - s.f), 'saldo de ' + mes(k)] : null;
    } }
  };

  var baixados = {};
  function baixar(url) {
    return baixados[url] || (baixados[url] = new Promise(function (ok, erro) {
      var s = document.createElement('script');
      s.src = url; s.onload = ok;
      s.onerror = function () { delete baixados[url]; erro(new Error('não baixou ' + url)); };
      document.head.appendChild(s);
    }));
  }
  function guardado() { try { return JSON.parse(localStorage.getItem(KRES)) || {}; } catch (e) { return {}; } }
  function guardar(v) { try { localStorage.setItem(KRES, JSON.stringify(v)); } catch (e) { /* sem espaço */ } }

  /** Chama pronto(chave, [valor, rótulo] ou null) para cada relatório, um de cada vez. */
  async function carregar(relatorios, pronto) {
    var P = S.Portal, dono = (P.passe() || {}).uid, g = guardado(), quando = {};
    if (g.uid !== dono) g = { uid: dono, r: {} };
    var datas = await P.pedir('/rest/v1/relatorio_dados?select=relatorio_id,atualizado_em') || [];
    datas.forEach(function (d) { quando[d.relatorio_id] = d.atualizado_em; });
    /* O mês "fechado" muda com o dia, então o guardado vale só para hoje. */
    relatorios = relatorios.filter(function (r) {
      var c = g.r[r.chave];
      if (!CONTAS[r.chave] || !quando[r.id]) { pronto(r.chave, null); return false; }
      if (c && c.quando === quando[r.id] && c.dia === hojeIso()) { pronto(r.chave, c.v); return false; }
      return true;
    });
    for (var i = 0; i < relatorios.length; i++) {
      var r = relatorios[i], C = CONTAS[r.chave], v = null;
      if (!P.passe() || P.passe().uid !== dono) return;     // saiu no meio
      try {
        if (C.xlsx && !window.XLSX) await baixar(XLSX_URL);
        for (var j = 0; j < C.libs.length; j++) await baixar('../' + C.libs[j]);
        S.planilha.doPortal(r.chave);
        v = await C.conta();
        if (!P.passe() || P.passe().uid !== dono) return;
        g.r[r.chave] = { quando: quando[r.id], dia: hojeIso(), v: v };
        guardar(g);
      } catch (e) { console.warn('Resumo de ' + r.chave + ': ' + e.message); }
      pronto(r.chave, v);
    }
  }

  S.resumos = { carregar: carregar, esquecer: function () { try { localStorage.removeItem(KRES); } catch (e) { /* nada */ } } };
})(window.Soberano = window.Soberano || {});
