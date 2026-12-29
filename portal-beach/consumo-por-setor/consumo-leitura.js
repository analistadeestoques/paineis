/* ==========================================================================
   Soberano.consumo: leitura das planilhas de Consumo do Portal Beach e regras
   de cálculo, portadas SEM mudança do painel aprovado no claude.ai:
     CONSUMO_CAFE_&_CONFEITARIA · CONSUMO_COZINHA (uma aba por mês)
     BUFFET_PORTAL_BEACH (proteínas somadas à Cozinha)
     CONSUMO_3_CORACOES.xlsx (setor próprio; PAX do café da manhã)
   Cada uma tem um arquivo por ano (2026_…, 2027_…): o ano vem do nome do arquivo, e no
   Buffet, da data do lançamento. A chave do mês é 'Jan' em 2026 e 'Jan/27' nos outros anos.
   Regras: custo = quantidade × valor da última compra do mês; ABC 80/15/5;
   Café por pessoa = (Café & Confeitaria + 3 Corações) ÷ PAX da 3 Corações
   (ou do Café, se em branco); Cozinha por pessoa = (Cozinha + Buffet) ÷ (PAX + funcionários);
   fora do normal = saída ≥ 4× a mediana do item e impacto ≥ R$ 150.

   Uso: const m = await Soberano.consumo.carregar();  // modelo com dados e funções de cálculo
   Requer: formatacao.js, leitura-planilha.js, config-dados.js e SheetJS (window.XLSX) para o .xlsx
   ========================================================================== */
(function (S) {
  'use strict';

  var YEAR = 2026;
  var MONTHS = [['JANEIRO', 'Jan', 'Janeiro', 1], ['FEVEREIRO', 'Fev', 'Fevereiro', 2], ['MARCO', 'Mar', 'Março', 3], ['ABRIL', 'Abr', 'Abril', 4], ['MAIO', 'Mai', 'Maio', 5], ['JUNHO', 'Jun', 'Junho', 6],
    ['JULHO', 'Jul', 'Julho', 7], ['AGOSTO', 'Ago', 'Agosto', 8], ['SETEMBRO', 'Set', 'Setembro', 9], ['OUTUBRO', 'Out', 'Outubro', 10], ['NOVEMBRO', 'Nov', 'Novembro', 11], ['DEZEMBRO', 'Dez', 'Dezembro', 12]];
  var MBYSHEET = {}, MBYKEY = {};
  /* MBYKEY[chave] = [aba, chave, nome na tela, mês, ano, ordem]. YEAR é o primeiro ano, o que fica sem ano no nome. */
  MONTHS.forEach(function (m) { MBYSHEET[m[0]] = m; });
  function chaveMes(ano, mes) {
    var m = MONTHS[mes - 1], suf = ano === YEAR ? '' : '/' + String(ano).slice(2), k = m[1] + suf;
    if (!MBYKEY[k]) MBYKEY[k] = [m[0], k, m[2] + suf, mes, ano, ano * 12 + mes];
    return k;
  }
  MONTHS.forEach(function (m) { chaveMes(YEAR, m[3]); });
  var BUFG = 'PROTEÍNAS (BUFFET)';
  var PROD = ['Café em pó', 'Café com leite', 'Cappuccino', 'Chocolate quente'];
  var SETOR = { CAFE: 'Café & Confeitaria', COZ: 'Cozinha', COR: '3 Corações' };

  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toUpperCase(); }
  function nv(v) { return typeof v === 'number' && isFinite(v) ? v : 0; }
  function zeros() { return new Array(31).fill(0); }

  /* ---------- nomes bonitos (iguais ao painel antigo) ---------- */
  var ACC = { pao: 'pão', feijao: 'feijão', cafe: 'café', acucar: 'açúcar', oleo: 'óleo', mamao: 'mamão', limao: 'limão', melao: 'melão',
    acafrao: 'açafrão', linguica: 'linguiça', fecula: 'fécula', fuba: 'fubá', maca: 'maçã', macarrao: 'macarrão', lactea: 'láctea',
    essencia: 'essência', requeijao: 'requeijão', sabao: 'sabão', pimentao: 'pimentão', maracuja: 'maracujá', caja: 'cajá', abobora: 'abóbora',
    aco: 'aço', alcool: 'álcool', aluminio: 'alumínio', biologico: 'biológico', brocolis: 'brócolis', descartavel: 'descartável',
    grao: 'grão', ingles: 'inglês', liquida: 'líquida', oregano: 'orégano', paprica: 'páprica', parmesao: 'parmesão', pure: 'purê',
    quimico: 'químico', dende: 'dendê', po: 'pó' };
  var UP = { pvc: 1, kg: 1, ml: 1, cm: 1 };
  function title(n) {
    return String(n).trim().split(/\s+/).map(function (w, i) {
      var l = w.toLowerCase();
      if (/\d/.test(l) || UP[l]) return w.toUpperCase();
      if (ACC[l]) l = ACC[l];
      return i === 0 ? l.charAt(0).toUpperCase() + l.slice(1) : l;
    }).join(' ');
  }
  var GRP = { 'CEREAIS ETC': 'Cereais etc.', FRIOS: 'Frios', HORTIFRUTI: 'Hortifrúti', POLPAS: 'Polpas', LIMPEZA: 'Limpeza', BEBIDAS: 'Bebidas' };
  function grp(g) { return GRP[g] || title(g); }
  var UN = { KG: 'kg', UND: 'un', LT: 'L', PCT: 'pct', CX: 'cx', FD: 'fd' };
  function un(u) { return UN[u] || String(u).toLowerCase(); }

  /* ---------- Café & Confeitaria e Cozinha ---------- */
  function parseBook(abas, sector, ano) {
    var out = {};
    Object.keys(abas).forEach(function (nm) {
      var def = MBYSHEET[norm(nm)]; if (!def) return;
      var rows = abas[nm], items = [], any = false;
      for (var i = 1; i < rows.length; i++) {
        var r = rows[i]; if (!r || typeof r[0] !== 'string' || !r[0].trim() || !r[1]) continue;
        var d = []; for (var j = 0; j < 31; j++) { var x = nv(r[4 + j]); d.push(x); if (x > 0) any = true; }
        items.push({ n: r[0].trim(), u: r[1], g: r[2] ? String(r[2]).trim() : 'SEM GRUPO', p: nv(r[3]), d: d });
      }
      var pax = { total: 0, dia: zeros() };
      if (sector === 'CAFE' && rows[1]) {
        var ct = 42, cp = 43;
        (rows[0] || []).forEach(function (c, j) { if (typeof c === 'string' && /^TOTAL DE P/i.test(c.trim())) ct = j; });
        (rows[3] || []).forEach(function (c, j) { if (typeof c === 'string' && c.trim().toUpperCase() === 'QTDE PAX') cp = j; });
        pax.total = nv(rows[1][ct]);
        for (var k = 0; k < 31; k++) { var rr = rows[4 + k]; pax.dia[k] = rr ? nv(rr[cp]) : 0; }
      }
      var cz = null;
      if (sector === 'COZ' && rows[0] && rows[1]) {
        var hh = (rows[0] || []).map(function (c) { return typeof c === 'string' ? norm(c) : ''; });
        var fc = function (re) { for (var q = 0; q < hh.length; q++) if (re.test(hh[q])) return q; return -1; };
        var a1 = fc(/^TOTAL DE PESSOAS/), a2 = fc(/^REFEICOES/), a3 = fc(/^CUSTO TOTAL ESTIMADO/), a4 = fc(/^QUANTO CUSTA/);
        var qc = -1; (rows[3] || []).forEach(function (c, q) { if (typeof c === 'string' && norm(c) === 'QTDE PAX') qc = q; });
        var czd = []; for (var q2 = 0; q2 < 31; q2++) { var rr2 = rows[4 + q2]; czd.push(qc >= 0 && rr2 ? Math.round(nv(rr2[qc])) : 0); }
        if (a1 >= 0 && a4 >= 0) cz = { d: czd, pax: Math.round(nv(rows[1][a1])), func: a2 >= 0 ? Math.round(nv(rows[1][a2])) : 0, custo: a3 >= 0 ? nv(rows[1][a3]) : 0, cpp: nv(rows[1][a4]) };
      }
      out[chaveMes(ano || YEAR, def[3])] = { items: items, pax: pax, any: any, cz: cz };
    });
    return out;
  }

  /* ---------- Buffet ---------- */
  /* Datas válidas só a partir de 2009 (como no painel antigo, que ignorava números de data < 40000):
     uma data digitada errada (ex.: ano 1908) não muda o dia corrente. */
  function dataBuffet(v) {
    if (typeof v === 'number' && v > 40000) { var dt = new Date(Date.UTC(1899, 11, 30) + v * 86400000); return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() }; }
    var m = typeof v === 'string' && /^(\d{4})-(\d{2})-(\d{2})/.exec(v); // o endpoint entrega datas como aaaa-mm-dd
    return m && +m[1] >= 2009 ? { y: +m[1], m: +m[2], d: +m[3] } : null;
  }
  /* Colunas pelo nome do cabeçalho (a planilha ganhou a coluna "Semana" no início em nov/2026);
     se o nome não existir, usa a posição antiga. */
  function colunasBuffet(cab) {
    var h = (cab || []).map(norm);
    function achar(re, padrao) { for (var i = 0; i < h.length; i++) if (re.test(h[i])) return i; return padrao; }
    return { data: achar(/^DATA$/, 0), nome: achar(/^PROTEINA$/, 3), liq: achar(/^PESO LIQUIDO$/, 7), preco: achar(/^VLR\.? ULT\.? COMPRA/, 13), custo: achar(/^CUSTO TOTAL DA PROTEINA/, 15) };
  }
  /* Aceita uma planilha ou a lista delas (uma por ano). */
  function parseBuf(livros, avisos) {
    var map = {}, order = [];
    (Array.isArray(livros) ? livros : [livros]).forEach(function (abas) { lerBuf(abas, avisos, map, order); });
    return order.map(function (key) {
      var o = map[key];
      Object.keys(o.m).forEach(function (k) { o.m[k].p = o.q[k] > 0 ? o.c[k] / o.q[k] : 0; });
      return { n: o.n, u: 'KG', g: BUFG, p: o.p, m: o.m };
    });
  }
  function lerBuf(abas, avisos, map, order) {
    var nm = Object.keys(abas).filter(function (n) { return norm(n) === 'BUFFET'; })[0] || Object.keys(abas)[0];
    var rows = abas[nm] || [], cur = null, c = colunasBuffet(rows[0]);
    for (var i = 1; i < rows.length; i++) {
      var r = rows[i]; if (!r) continue;
      var dt = dataBuffet(r[c.data]);
      if (dt) cur = dt;
      else if (r[c.data] !== '' && r[c.data] != null && avisos) avisos.push('Buffet, linha ' + (i + 1) + ': data inválida (' + r[c.data] + ').');
      var nome = r[c.nome];
      if (!cur || typeof nome !== 'string' || !nome.trim()) continue;
      var liq = nv(r[c.liq]), custo = nv(r[c.custo]); if (liq <= 0 && custo <= 0) continue;
      var mk = chaveMes(cur.y, cur.m);
      var nmc = nome.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim(), key = norm(nmc), o = map[key];
      if (!o) { o = map[key] = { n: nmc.toUpperCase(), u: 'KG', g: BUFG, p: 0, m: {}, c: {}, q: {} }; order.push(key); }
      var mm = o.m[mk] || (o.m[mk] = { d: zeros(), p: 0 });
      o.c[mk] = (o.c[mk] || 0) + custo; o.q[mk] = (o.q[mk] || 0) + liq; mm.d[cur.d - 1] += liq;
      if (nv(r[c.preco]) > 0) o.p = nv(r[c.preco]);
    }
  }

  /* ---------- 3 Corações ---------- */
  /* Aceita uma planilha ou a lista [{ ano, abas }]. Só o último mês de todos pode estar em andamento. */
  function parseCor(livros) {
    var out = [];
    (Array.isArray(livros) ? livros : [{ ano: YEAR, abas: livros }]).forEach(function (l) { out = out.concat(lerCor(l.abas, l.ano)); });
    out.sort(function (a, b) { return MBYKEY[a.k][5] - MBYKEY[b.k][5]; });
    if (out.length) {
      var l = out[out.length - 1], a = 0;
      l.d.forEach(function (r, j) { if (r[0] > 0 || r[5] > 0) a = j + 1; });
      if (a > 0) { l.ate = a; l.parcial = a < l.dias; }
    }
    return out;
  }
  function lerCor(abas, ano) {
    var out = [];
    MONTHS.forEach(function (def) {
      var nm = Object.keys(abas).filter(function (n) { return norm(n) === def[0]; })[0]; if (!nm) return;
      var rows = abas[nm], pr = -1, hr = -1;
      rows.forEach(function (r, j) { if (!r || typeof r[0] !== 'string') return; var u = norm(r[0]); if (pr < 0 && u === 'TOTAL DE PAX') pr = j; if (hr < 0 && u === 'DIA') hr = j; });
      if (pr < 1 || hr < 0 || !rows[pr + 1]) return;
      var s = rows[pr + 1], pc = rows[pr - 1] || [], d = [], used = false;
      for (var j = hr + 1; j <= hr + 31 && j < rows.length; j++) {
        var r = rows[j]; if (!r || typeof r[0] !== 'number' || r[0] < 1 || r[0] > 31) continue;
        var a = [nv(r[1]), nv(r[2]), nv(r[3]), nv(r[4]), nv(r[5]), nv(r[6])];
        if (a.some(function (v) { return v > 0; })) used = true; d.push(a);
      }
      var custo = nv(s[6]); if (custo <= 0 && !used) return;
      var dias = new Date(ano, def[3], 0).getDate(), k = chaveMes(ano, def[3]);
      out.push({ k: k, nome: MBYKEY[k][2], pax: nv(s[0]), kg: [nv(s[2]), nv(s[3]), nv(s[4]), nv(s[5])], preco: [nv(pc[2]), nv(pc[3]), nv(pc[4]), nv(pc[5])], custo: custo, d: d, dias: dias, ate: dias, parcial: false });
    });
    return out;
  }

  /* ---------- junção (buildData do painel antigo) ---------- */
  function buildData(bc, bz, bl) {
    var books = { CAFE: bc, COZ: bz }, ks = {};
    ['CAFE', 'COZ'].forEach(function (s) { Object.keys(books[s]).forEach(function (k) { if (books[s][k].any) ks[k] = true; }); });
    var keys = Object.keys(ks).sort(function (a, b) { return MBYKEY[a][5] - MBYKEY[b][5]; });
    if (!keys.length) throw new Error('As planilhas de Café e Cozinha não têm lançamentos.');
    var meses = keys.map(function (k, i) {
      var dias = new Date(MBYKEY[k][4], MBYKEY[k][3], 0).getDate(), ate = dias;
      if (i === keys.length - 1) {
        ate = 0;
        ['CAFE', 'COZ'].forEach(function (s) {
          var b = books[s][k]; if (!b) return;
          b.items.forEach(function (it) { for (var j = 30; j >= 0; j--) if (it.d[j] > 0) { if (j + 1 > ate) ate = j + 1; break; } });
        });
      }
      return { k: k, nome: MBYKEY[k][2], ano: MBYKEY[k][4], dias: dias, ate: ate, parcial: ate < dias };
    });
    var setores = {}, cad = {};
    ['CAFE', 'COZ'].forEach(function (s) {
      var map = {}, order = [], idx = {};
      keys.forEach(function (k) { idx[k] = {}; if (books[s][k]) books[s][k].items.forEach(function (it) { idx[k][it.n] = it; }); });
      keys.slice().reverse().forEach(function (k) {
        var b = books[s][k]; if (!b) return;
        b.items.forEach(function (it) { if (!map[it.n]) { map[it.n] = { n: it.n, u: it.u, g: it.g, p: it.p, m: {} }; order.push(it.n); } });
      });
      cad[s] = order.length;
      var list = [];
      order.forEach(function (n) {
        var o = map[n], act = false;
        keys.forEach(function (k) {
          var f = idx[k][n];
          if (f) { o.m[k] = { d: f.d, p: f.p }; if (f.d.some(function (v) { return v > 0; })) act = true; }
          else o.m[k] = { d: zeros(), p: o.p };
        });
        if (act) list.push(o);
      });
      setores[s] = list;
    });
    var byN = {}, nNew = 0;
    setores.COZ.forEach(function (i) { byN[i.n] = i; });
    (bl || []).forEach(function (bi) {
      var ex = byN[bi.n];
      if (ex) {
        ex.bfc = {};
        keys.forEach(function (k) {
          var b2 = bi.m[k], q1 = 0, q2 = 0, c1, c2 = 0, dd = zeros();
          ex.m[k].d.forEach(function (v, j) { q1 += v; dd[j] += v; }); c1 = q1 * ex.m[k].p;
          if (b2) { b2.d.forEach(function (v, j) { q2 += v; dd[j] += v; }); c2 = q2 * b2.p; }
          ex.bfc[k] = c2; ex.m[k] = { d: dd, p: q1 + q2 > 0 ? (c1 + c2) / (q1 + q2) : ex.m[k].p };
        });
        return;
      }
      var o = { n: bi.n, u: 'KG', g: BUFG, p: bi.p, m: {} };
      keys.forEach(function (k) { o.m[k] = bi.m[k] || { d: zeros(), p: bi.p }; });
      setores.COZ.push(o); nNew++;
    });
    cad.COZ = (cad.COZ || 0) + nNew;
    var pax = {}, cz = {}, czd = {};
    keys.forEach(function (k) { var b = books.CAFE[k]; pax[k] = b ? b.pax : { total: 0, dia: zeros() }; });
    keys.forEach(function (k) { var b = books.COZ[k]; if (b && b.cz) { cz[k] = b.cz; czd[k] = b.cz.d; } });
    return { cad: cad, meses: meses, setores: setores, pax: pax, cz: cz, czd: czd };
  }

  /* ---------- modelo com as funções de cálculo (setData do painel antigo) ---------- */
  function modelo(D, COR) {
    var M = { D: D, COR: COR || [], MES: D.meses, MESK: D.meses.map(function (m) { return m.k; }), MI: {}, ITEMS: [], CSM: { CAFE: {}, COZ: {} }, costDay: { CAFE: {}, COZ: {} } };
    M.MES.forEach(function (m) { M.MI[m.k] = m; });
    ['CAFE', 'COZ'].forEach(function (s) {
      M.MESK.forEach(function (k) { M.costDay[s][k] = zeros(); M.CSM[s][k] = 0; });
      (D.setores[s] || []).forEach(function (it) {
        var o = { key: s + '|' + it.n, s: s, n: it.n, nome: title(it.n), u: it.u, g: it.g, p: it.p, m: {}, bfc: it.bfc || null };
        M.MESK.forEach(function (k) {
          var x = it.m[k], arr = Array.isArray(x) ? x : (x ? x.d : null), pr = Array.isArray(x) ? it.p : (x ? x.p : 0), q = 0, nd = 0;
          if (!arr) arr = zeros();
          for (var j = 0; j < 31; j++) { q += arr[j]; if (arr[j] > 0) nd++; M.costDay[s][k][j] += arr[j] * pr; }
          o.m[k] = { d: arr, q: q, c: q * pr, nd: nd, p: pr };
          M.CSM[s][k] += q * pr;
        });
        M.ITEMS.push(o);
      });
    });
    M.closedList = function () { var c = M.MESK.filter(function (k) { return !M.MI[k].parcial; }); return c.length ? c : M.MESK.slice(); };
    M.corM = function (k) { return M.COR.filter(function (m) { return m.k === k; })[0]; };
    M.corCost = function (k) { var c = M.corM(k); return c ? c.custo : 0; };
    M.corCpp = function (m) { return m.pax > 0 ? m.custo / m.pax : 0; };
    M.paxOf = function (k) { var c = M.corM(k); return c && c.pax > 0 ? c.pax : D.pax[k].total; };
    M.bufCost = function (k) { var t = 0; M.ITEMS.forEach(function (i) { if (i.s !== 'COZ') return; if (i.g === BUFG && i.m[k]) t += i.m[k].c; else if (i.bfc && i.bfc[k]) t += i.bfc[k]; }); return t; };
    M.czVal = function (ks) { var n = 0, dn = 0; ks.forEach(function (k) { var c = D.cz && D.cz[k]; if (c && c.pax > 0 && c.custo > 0) { n += c.custo + M.bufCost(k); dn += c.pax + c.func; } }); return dn > 0 ? n / dn : 0; };
    /** Café da manhã e Confeitaria por pessoa nos meses ks (só meses com PAX). */
    M.cafeVal = function (ks) { var num = 0, pax = 0; ks.forEach(function (k) { var p = M.paxOf(k); if (p > 0) { num += M.CSM.CAFE[k] + M.corCost(k); pax += p; } }); return { v: pax > 0 ? num / pax : 0, pax: pax }; };
    M.sumC = function (A, ks) { var t = 0; A.forEach(function (s) { ks.forEach(function (k) { t += M.CSM[s][k]; }); }); return t; };
    M.dias = function (ks) { return ks.reduce(function (a, k) { return a + M.MI[k].ate; }, 0); };
    M.outliers = function () {
      function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; }
      var out = [];
      M.ITEMS.forEach(function (it) {
        M.MESK.forEach(function (k) {
          var x = it.m[k], nz = x.d.filter(function (v) { return v > 0; });
          if (nz.length < 5) return;
          var med = median(nz);
          x.d.forEach(function (v, j) {
            if (v >= 4 * med && (v - med) * x.p >= 150) out.push({ s: it.s, mes: k, dia: j + 1, n: it.nome, nOrig: it.n, u: it.u, q: v, med: med, imp: Math.round((v - med) * x.p) });
          });
        });
      });
      return out.sort(function (a, b) { return b.imp - a.imp; });
    };
    return M;
  }

  /** Separa os arquivos da fonte por planilha e já junta os anos de Café e Cozinha. */
  function juntar(arquivos) {
    var g = { cafe: null, coz: null, buf: [], cor: [] };
    arquivos.forEach(function (a) {
      var n = norm(a.nome), mt = /^(\d{4})_/.exec(n), ano = mt ? +mt[1] : YEAR;
      if (n.indexOf('BUFFET') >= 0) g.buf.push(a.abas);
      else if (n.indexOf('3_CORACOES') >= 0) g.cor.push({ ano: ano, abas: a.abas });
      else if (n.indexOf('CAFE') >= 0) g.cafe = Object.assign(g.cafe || {}, parseBook(a.abas, 'CAFE', ano));
      else if (n.indexOf('COZINHA') >= 0) g.coz = Object.assign(g.coz || {}, parseBook(a.abas, 'COZ', ano));
    });
    if (!g.cafe || !g.coz) throw new Error('Não encontrei as planilhas de Café & Confeitaria e Cozinha.');
    return g;
  }

  async function carregar() {
    var r = await S.planilha.lerFonte('consumo');
    var g = juntar(r.arquivos), avisos = [];
    var D = buildData(g.cafe, g.coz, parseBuf(g.buf, avisos));
    var m = modelo(D, parseCor(g.cor));
    m.lidoEm = r.lidoEm;
    m.avisosLeitura = avisos;
    return m;
  }

  S.consumo = { carregar: carregar, title: title, grp: grp, un: un, BUFG: BUFG, PROD: PROD, SETOR: SETOR, MBYKEY: MBYKEY, YEAR: YEAR,
    _juntar: juntar, _parseBook: parseBook, _parseBuf: parseBuf, _parseCor: parseCor, _buildData: buildData, _modelo: modelo };
})(window.Soberano = window.Soberano || {});
