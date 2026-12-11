/* ==========================================================================
   Soberano.faltasMoteis: leitura da planilha 2027_CONFERENCIA_ESTOQUES_MOTEIS
   (abas STATUS_MOTEL e DIAMOND_MOTEL) e regras de cálculo do painel dos Motéis.

   Estrutura de cada aba:
     linha "Cod | Descrição | Grupo | VLr unit. | (Almoxarifado | PDV | Sismotel | Diferença) × N"
     a linha de cima traz a DATA de cada contagem, sobre o bloco de 4 colunas.
   Regras (iguais às do painel aprovado no claude.ai):
     - diferença = PDV − Sismotel (negativa = falta, positiva = sobra); R$ = diferença × valor unitário;
     - produto com PDV ou Sismotel em branco não entra em faltas nem sobras;
     - bloco sem data não é lido.

   Uso: const r = await Soberano.faltasMoteis.carregar();
        r.dados  → { 'aaaa-mm-dd': [{ motel, item, grupo, vlr, alm, pdv, sis }] }
        r.avisos → mensagens de leitura (blocos sem data, colunas fora de ordem)
   Requer: formatacao.js, leitura-planilha.js, config-dados.js
   ========================================================================== */
(function (S) {
  'use strict';

  var ABAS = { 'STATUS_MOTEL': 'Status Motel', 'DIAMOND_MOTEL': 'Diamond Motel' };
  var MOTEIS = ['Status Motel', 'Diamond Motel'];

  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase(); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function numero(v) {
    if (v === '' || v == null) return null;
    return S.formato.lerNumeroBR(v);
  }
  /** Data da contagem: 'aaaa-mm-dd', 'dd/mm/aaaa', 'dd/mm/aa' ou 'dd/mm' (usa o ano da planilha). */
  function dataDe(v, ano) {
    if (v == null || v === '') return null;
    var s = String(v).trim(), m;
    if ((m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s))) return m[1] + '-' + m[2] + '-' + m[3];
    if ((m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/.exec(s))) {
      var y = m[3] ? (+m[3] < 100 ? 2000 + (+m[3]) : +m[3]) : ano;
      return y + '-' + p2(+m[2]) + '-' + p2(+m[1]);
    }
    return null;
  }

  /** Lê uma aba (matriz) e acumula em out[data]. */
  function lerAba(rows, motel, ano, out, avisos) {
    var h = -1, i, j;
    for (i = 0; i < Math.min(rows.length, 10); i++) { if (norm((rows[i] || [])[0]) === 'cod') { h = i; break; } }
    if (h < 0) { avisos.push(motel + ': não achei a linha de cabeçalho (Cod).'); return; }
    var head = rows[h].map(norm), datas = rows[h - 1] || [];
    var iDesc = head.indexOf('descricao'), iGrupo = head.indexOf('grupo'), iVlr = head.indexOf('vlr unit.');
    if (iDesc < 0 || iGrupo < 0 || iVlr < 0) { avisos.push(motel + ': não achei as colunas Descrição, Grupo e VLr unit.'); return; }
    var blocos = [];
    for (j = 0; j < head.length; j++) {
      if (head[j] !== 'almoxarifado') continue;
      if (head[j + 1] !== 'pdv' || head[j + 2] !== 'sismotel') { avisos.push(motel + ': um bloco está com as colunas fora da ordem e não foi lido.'); continue; }
      var data = null, k;
      for (k = j; k < j + 4 && !data; k++) data = dataDe(datas[k], ano);
      blocos.push({ col: j, data: data });
    }
    blocos.forEach(function (b) {
      var linhas = [];
      for (var r = h + 1; r < rows.length; r++) {
        var l = rows[r] || [], desc = String(l[iDesc] == null ? '' : l[iDesc]).trim();
        if (!desc) continue;
        linhas.push({
          motel: motel, item: desc,
          grupo: String(l[iGrupo] || 'Sem grupo').trim() || 'Sem grupo',
          vlr: numero(l[iVlr]) || 0,
          alm: numero(l[b.col]), pdv: numero(l[b.col + 1]), sis: numero(l[b.col + 2])
        });
      }
      var preenchido = linhas.some(function (x) { return x.alm !== null || x.pdv !== null || x.sis !== null; });
      if (!preenchido) return;
      if (!b.data) { avisos.push(motel + ': um bloco de contagem preenchido está sem data e não foi lido.'); return; }
      out[b.data] = (out[b.data] || []).concat(linhas);
    });
  }

  async function carregar() {
    var d = await S.planilha.lerFonte('moteis');
    var dados = {}, avisos = [];
    d.arquivos.forEach(function (a) {
      var mt = /^(\d{4})_/.exec(a.nome), ano = mt ? +mt[1] : new Date().getFullYear();
      Object.keys(a.abas || {}).forEach(function (nome) {
        var motel = ABAS[nome.toUpperCase()];
        if (motel) lerAba(a.abas[nome], motel, ano, dados, avisos);
      });
    });
    return { dados: dados, avisos: avisos, lidoEm: d.lidoEm };
  }

  /* ---------- regras de cálculo ---------- */
  function conferido(x) { return x.pdv !== null && x.sis !== null; }
  /** f/s = faltas/sobras em R$, fq/sq em unidades, n = conferidos, cf/cs/c0 = lançamentos com falta, com sobra e sem diferença */
  function soma(l) {
    var a = { f: 0, s: 0, fq: 0, sq: 0, n: 0, cf: 0, cs: 0, c0: 0 };
    l.forEach(function (x) {
      if (!conferido(x)) return;
      a.n++;
      var d = x.pdv - x.sis;
      if (d < 0) { a.fq -= d; a.f -= d * x.vlr; a.cf++; }
      else if (d > 0) { a.sq += d; a.s += d * x.vlr; a.cs++; }
      else a.c0++;
    });
    return a;
  }

  S.faltasMoteis = { carregar: carregar, soma: soma, conferido: conferido, MOTEIS: MOTEIS, _lerAba: lerAba, _norm: norm };
})(window.Soberano = window.Soberano || {});
