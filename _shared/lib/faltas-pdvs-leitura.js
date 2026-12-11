/* ==========================================================================
   Soberano.faltasPdvs: leitura e regras de cálculo dos painéis de Faltas PDVs
   (Portal Beach e Shangrila: dois painéis, mesmas regras).

   Portado SEM mudar as regras do painel aprovado no claude.ai (versão de 23/11/2026):
   - lista de equivalências de nomes (EQUIV / ALIAS);
   - grupo de produto vindo da coluna "Grupo" das abas e da aba "VLr (R$)";
   - ciclo do mês: dia 29 do mês anterior ao dia 28 (datas vêm do cabeçalho de dias);
   - valor unitário: sempre o da planilha mais recente (por unidade e produto;
     se faltar, o de qualquer unidade), aplicado a todos os meses;
   - a diferença entre a coluna Qtde/Total e a soma dos dias entra como lançamento sem data.

   Uso:
     const r = await Soberano.faltasPdvs.carregar({ unidade: 'Portal Beach' });
     r.registros → [{ u, s, i, d, m, q, p, g, w }]
       u unidade · s setor · i item · d data 'aaaa-mm-dd' (ou null) · m mês 'aaaa-mm'
       q quantidade (negativa = falta, positiva = sobra) · p valor unitário · g grupo · w dia da semana (0 = dom)
     r.arquivos → [{ nome, lancamentos }]
   Requer: leitura-planilha.js + config-dados.js
   ========================================================================== */
(function (S) {
  'use strict';

  /* ---------- nomes ---------- */
  function norm(s) {
    return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  }
  // Equivalências aprovadas (nome na planilha, sem acento e em minúsculas -> nome no painel)
  var EQUIV = {
    'agua mineral com gas': 'Água com gás',
    'agua com gas': 'Água com gás',
    'agua mineral sem gas': 'Água sem gás',
    'agua sem gas': 'Água sem gás',
    'amstel 600ml': 'Amstel 600ml',
    'coca cola lata': 'Coca-Cola lata',
    'coca cola': 'Coca-Cola lata',
    'fanta laranja lata': 'Fanta Laranja lata',
    'fanta laranja': 'Fanta Laranja lata',
    'guarana antarctica lata': 'Guaraná Antarctica lata',
    'guarana antartica': 'Guaraná Antarctica lata',
    'heineken 600ml': 'Heineken 600ml',
    'heineken lata': 'Heineken lata',
    'red bull tradicional 250ml': 'Red Bull Tradicional',
    'red bull tradicional': 'Red Bull Tradicional'
  };
  function itemName(raw) {
    var k = norm(raw);
    return EQUIV[k] || String(raw).replace(/\s+/g, ' ').trim();
  }
  function unitName(title) {
    var k = norm(title);
    if (k.indexOf('portal') >= 0) return 'Portal Beach';
    if (k.indexOf('shangri') >= 0) return 'Shangrila';
    return null;
  }
  function weekdayOf(iso) {
    var p = iso.split('-');
    return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay();
  }

  /* ---------- grupos de produto ---------- */
  var ALIAS = { 'coca cola': 'coca cola lata', 'fanta laranja': 'fanta laranja lata', 'guarana antartica': 'guarana antarctica lata', 'red bull tradicional': 'red bull tradicional 250ml', 'agua com gas': 'agua mineral com gas', 'agua sem gas': 'agua mineral sem gas', 'agua tonica': 'agua tonica lata' };
  function key(n) { var k = norm(n); return ALIAS[k] || k; }
  function canon(c) {
    var k = norm(c);
    if (k.indexOf('nao alcool') >= 0 || k.indexOf('n alcool') >= 0) return 'Bebidas não alcoólicas';
    if (k.indexOf('cerveja') >= 0) return 'Cervejas';
    if (k.indexOf('alcool') >= 0 || k.indexOf('doses') >= 0) return 'Bebidas alcoólicas';
    if (k.indexOf('espumante') >= 0 || k.indexOf('vinho') >= 0) return 'Espumantes e vinhos';
    if (k.indexOf('palet') >= 0) return 'Paletitas';
    if (k.indexOf('sobremesa') >= 0) return 'Sobremesa';
    if (k.indexOf('porc') >= 0) return 'Porções';
    if (k.indexOf('geladas') >= 0) return 'GELADAS';
    return null;
  }
  var BEER = ['amstel', 'heineken', 'devassa', 'eisenbahn', 'baden', 'skol', 'brahma', 'itaipava', 'stella', 'budweiser', 'corona', 'long neck', 'original', 'bohemia', 'antarctica pilsen', 'spaten'];
  function heur(n, sector) {
    var k = norm(n);
    if (sector === 'Cozinha' || k.indexOf('porcao') === 0 || k.indexOf('hamburguer') === 0) return 'Porções';
    if (/^p(12|14|24)\b/.test(k)) return 'Paletitas';
    if (k.indexOf('picole') === 0) return 'Sobremesa';
    if (k.indexOf('espumante') === 0 || k.indexOf('v. ') === 0 || k.indexOf('vinho') >= 0) return 'Espumantes e vinhos';
    if (BEER.some(function (b) { return k.indexOf(b) >= 0; })) return 'Cervejas';
    if (/martini|rum |whisky|vodka|gin|tequila|cachaca|campari|aperol|licor|conhaque/.test(k)) return 'Bebidas alcoólicas';
    if (/suco|cappuccino|xyz|agua|refri/.test(k)) return 'Bebidas não alcoólicas';
    return null;
  }
  var ORDEM_GRUPOS = ['Bebidas não alcoólicas', 'Cervejas', 'Bebidas alcoólicas', 'Espumantes e vinhos', 'Paletitas', 'Sobremesa', 'Porções', 'Outros'];

  /* ---------- leitura das abas ---------- */
  function isnum(v) { return typeof v === 'number' && isFinite(v); }
  function lowstr(c) { return typeof c === 'string' ? norm(c) : ''; }
  function validDate(y, m, d) { var x = new Date(Date.UTC(y, m - 1, d)); return x.getUTCFullYear() === y && x.getUTCMonth() === m - 1 && x.getUTCDate() === d; }
  function iso(y, m, d) { return y + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2); }
  function sectorOf(sheet, first) { var k = norm(sheet + ' ' + (first == null ? '' : first)); return k.indexOf('cozinha') >= 0 ? 'Cozinha' : (k.indexOf('recep') >= 0 ? 'Recepção' : 'Bar da Piscina'); }

  // books: [{ title, abas: { nome: matriz } }]
  function parse(books) {
    books = books.slice().sort(function (a, b) { return a.title < b.title ? -1 : (a.title > b.title ? 1 : 0); });
    var gPB = {}, gSG = {}, gVlr = {};
    books.forEach(function (bk) {
      Object.keys(bk.abas).forEach(function (nm) {
        var rows = bk.abas[nm]; if (!rows || !rows.length) return;
        var h = rows[0] || [], i, j;
        if (nm.toLowerCase().indexOf('vlr') === 0) {
          for (j = 0; j < h.length; j++) {
            var cg = (typeof h[j] === 'string' && h[j] !== 'Valor') ? canon(h[j]) : null; if (!cg) continue;
            for (i = 1; i < rows.length; i++) { var r = rows[i]; if (r && j < r.length && typeof r[j] === 'string' && r[j].trim()) gVlr[key(r[j])] = cg; }
          }
        } else {
          var gi = -1; for (j = 0; j < h.length; j++) { if (typeof h[j] === 'string' && h[j].toLowerCase() === 'grupo') { gi = j; break; } }
          if (gi < 0) return;
          var tgt = bk.title.toUpperCase().indexOf('PORTAL') >= 0 ? gPB : gSG;
          for (i = 1; i < rows.length; i++) { var r2 = rows[i]; if (r2 && typeof r2[0] === 'string' && r2[0].trim() && r2.length > gi && typeof r2[gi] === 'string') { var c2 = canon(r2[gi]); if (c2 && c2 !== 'GELADAS') tgt[key(r2[0])] = c2; } }
        }
      });
    });
    function grupo(n, sector) {
      var k = key(n), g = gPB[k] || gSG[k];
      if (!g) { g = gVlr[k]; if (g === 'GELADAS') g = null; if (!g && gVlr[k] !== undefined) g = heur(n, sector) || 'Bebidas não alcoólicas'; }
      if (!g) g = heur(n, sector);
      if (g === 'Bebidas não alcoólicas' && heur(n, sector) === 'Cervejas') g = 'Cervejas';
      return g || 'Outros';
    }
    var out = [], files = [];
    books.forEach(function (bk) {
      var title = bk.title, mt = /^(\d{2})\.(\d{2})/.exec(title); if (!mt) return;
      var mm = +mt[1], yy = 2000 + (+mt[2]), ym = yy + '-' + ('0' + mm).slice(-2), unit = unitName(title), n0 = out.length;
      if (!unit) return;
      var vm = {};
      Object.keys(bk.abas).forEach(function (nm) {
        if (nm.toLowerCase().indexOf('vlr') !== 0) return;
        var rows = bk.abas[nm];
        for (var a = 1; a < rows.length; a++) { var r = rows[a] || []; for (var j = 0; j < r.length - 1; j++) { if (typeof r[j] === 'string' && isnum(r[j + 1]) && r[j + 1] > 0 && vm[norm(r[j])] === undefined) vm[norm(r[j])] = r[j + 1]; } }
      });
      Object.keys(bk.abas).forEach(function (nm) {
        if (nm.toLowerCase().indexOf('vlr') === 0) return;
        var rows = bk.abas[nm], hdrs = [];
        rows.forEach(function (r, i) {
          if (!r || typeof r[0] !== 'string') return;
          var low = r.map(lowstr);
          if (low.some(function (x) { return x === 'qtde' || x === 'total'; }) && low.some(function (x) { return x.indexOf('total (r$') === 0; })) hdrs.push(i);
        });
        hdrs.forEach(function (h, k) {
          var end = k + 1 < hdrs.length ? hdrs[k + 1] : rows.length, hdr = rows[h], low = hdr.map(lowstr);
          var qi = -1, ti = -1, pi = -1, j;
          for (j = 0; j < low.length; j++) { if (qi < 0 && (low[j] === 'qtde' || low[j] === 'total')) qi = j; if (ti < 0 && low[j].indexOf('total (r$') === 0) ti = j; if (pi < 0 && low[j].indexOf('vlr') === 0) pi = j; }
          if (qi < 0 || ti < 0) return;
          var dcols = [], labs = [];
          for (j = 0; j < hdr.length && j < qi; j++) { if (isnum(hdr[j]) && hdr[j] >= 1 && hdr[j] <= 31) { dcols.push(j); labs.push(Math.trunc(hdr[j])); } }
          var y = yy, mo = (labs.length && labs[0] >= 25) ? mm - 1 : mm;
          if (mo === 0) { mo = 12; y = yy - 1; }
          var dates = {}, prev = null;
          dcols.forEach(function (c, ix) {
            var l = labs[ix];
            if (prev !== null && l < prev) { mo += 1; if (mo === 13) { mo = 1; y += 1; } }
            prev = l; dates[c] = validDate(y, mo, l) ? iso(y, mo, l) : null;
          });
          var sec = sectorOf(nm, hdr[0]), tn = norm(nm);
          if (tn.indexOf('faltas') === 0) sec = k === 0 ? 'Bar da Piscina' : 'Recepção';
          else if (tn.indexOf('bar') >= 0) sec = k === 0 ? 'Bar da Piscina' : 'Recepção';
          for (var a = h + 1; a < end; a++) {
            var r = rows[a]; if (!r) continue;
            var name = r[0]; if (typeof name !== 'string' || !name.trim()) continue;
            if (norm(name).indexOf('total') === 0) continue;
            var qt = qi < r.length && isnum(r[qi]) ? r[qi] : null, tr = ti < r.length && isnum(r[ti]) ? r[ti] : null, dsum = 0, cells = [];
            dcols.forEach(function (c) { if (c < r.length && isnum(r[c]) && r[c] !== 0) { cells.push([dates[c], r[c]]); dsum += r[c]; } });
            var price = null;
            if (pi >= 0 && pi < r.length && isnum(r[pi]) && r[pi] > 0) price = r[pi];
            if (price === null && qt && tr) price = Math.abs(tr / qt);
            if (price === null && vm[norm(name)] !== undefined) price = vm[norm(name)];
            if (price === null) price = 0;
            price = Math.round(price * 1e6) / 1e6;
            var g = grupo(name.trim(), sec);
            cells.forEach(function (c) { out.push([unit, sec, name.trim(), c[0], ym, c[1], price, g]); });
            if (qt !== null && Math.abs(qt - dsum) > 1e-6) out.push([unit, sec, name.trim(), null, ym, qt - dsum, price, g]);
          }
        });
      });
      files.push({ nome: title, unidade: unit, lancamentos: out.length - n0 });
    });
    return { rows: out, files: files };
  }

  /* ---------- normalização final (mesma do painel aprovado) ---------- */
  function montar(rows, unidade) {
    var all = rows.map(function (a) {
      var d = a[3];
      return { u: a[0], s: a[1], i: itemName(a[2]), d: d, m: a[4], q: a[5], p: a[6], g: a[7], w: d ? weekdayOf(d) : null };
    });
    // Mesmo produto escrito com maiúsculas ou acentos diferentes vira um só (vale a grafia mais recente); o grupo vem do primeiro registro.
    var spell = {}, gmap = {};
    all.slice().sort(function (a, b) { return a.m < b.m ? -1 : (a.m > b.m ? 1 : 0); }).forEach(function (r) { spell[norm(r.i)] = r.i; });
    all.slice().sort(function (a, b) { return (a.u === b.u ? 0 : (a.u === 'Portal Beach' ? -1 : 1)) || (a.m < b.m ? 1 : (a.m > b.m ? -1 : 0)); })
      .forEach(function (r) { r.i = spell[norm(r.i)]; if (!gmap[r.i]) gmap[r.i] = r.g; });
    all.forEach(function (r) { r.g = gmap[r.i]; });
    // Valor unitário: sempre o da última planilha preenchida (por unidade e produto; se não houver, de qualquer unidade).
    var pu = {}, pi = {};
    all.slice().sort(function (a, b) { return a.m < b.m ? -1 : (a.m > b.m ? 1 : 0); })
      .forEach(function (r) { if (r.p > 0) { pu[r.u + '|' + r.i] = r.p; pi[r.i] = r.p; } });
    all.forEach(function (r) { var p = pu[r.u + '|' + r.i] || pi[r.i]; if (p) r.p = p; });
    return unidade ? all.filter(function (r) { return r.u === unidade; }) : all;
  }

  /**
   * Lê todas as planilhas de faltas (as duas unidades, porque grupos e preços
   * de uma completam os da outra, como no painel aprovado) e devolve só a unidade pedida.
   */
  async function carregar(opcoes) {
    var unidade = opcoes && opcoes.unidade;
    var dados = await S.planilha.lerFonte('faltas-pdvs');
    var books = dados.arquivos.map(function (a) { return { title: a.nome, abas: a.abas || {} }; });
    var p = parse(books);
    var registros = montar(p.rows, unidade);
    var ultima = '';
    registros.forEach(function (r) { if (r.d && r.d > ultima) ultima = r.d; });
    return {
      registros: registros,
      arquivos: p.files.filter(function (f) { return !unidade || f.unidade === unidade; }),
      ultimaData: ultima || null,
      lidoEm: dados.lidoEm
    };
  }

  /** Totais de uma lista de registros: fq/fv (faltas un./R$), sq/sv (sobras), dq/dv (saldo). */
  function somar(regs) {
    var a = { fq: 0, fv: 0, sq: 0, sv: 0 };
    regs.forEach(function (r) {
      if (r.q < 0) { a.fq += -r.q; a.fv += -r.q * r.p; } else if (r.q > 0) { a.sq += r.q; a.sv += r.q * r.p; }
    });
    a.dq = a.sq - a.fq; a.dv = a.sv - a.fv;
    return a;
  }

  /** Dias do ciclo do mês 'aaaa-mm': de 29 do mês anterior até 28. */
  function diasDoCiclo(mes) {
    var y = +mes.slice(0, 4), mo = +mes.slice(5), pm = mo - 1, py = y, dias = [], d;
    if (pm === 0) { pm = 12; py = y - 1; }
    var fimAnterior = new Date(py, pm, 0).getDate();
    for (d = 29; d <= fimAnterior; d++) dias.push(iso(py, pm, d));
    for (d = 1; d <= 28; d++) dias.push(iso(y, mo, d));
    return dias;
  }

  S.faltasPdvs = {
    carregar: carregar,
    somar: somar,
    diasDoCiclo: diasDoCiclo,
    ORDEM_GRUPOS: ORDEM_GRUPOS,
    _parse: parse,
    _montar: montar,
    _norm: norm
  };
})(window.Soberano = window.Soberano || {});
