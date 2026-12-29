/* ==========================================================================
   Soberano.painelFaltasArtefato(unidade): a tela dos paineis de Faltas PDVs
   (Portal Beach e Shangrila), COPIADA do artefato do claude.ai em 29/12/2026,
   a pedido do usuario ("tudo igual, inclusive as cores"). Original guardado em
   backup/artefatos-originais/. So a leitura dos dados foi trocada.
   Requer: portal-banco, leitura-planilha, config-dados e faltas-pdvs-leitura.
   ========================================================================== */
(function (Soberano) {
/* ===== Leitura das planilhas de faltas dos PDVs ===== */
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
function weekdayOf(iso) {
  var p = iso.split('-');
  return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay();
}

Soberano.painelFaltasArtefato = function (UNIT) {
  'use strict';
  var MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  var DIAS_JS = [1, 2, 3, 4, 5, 6, 0];
  var DIAS_LONGO = ['segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado', 'domingo', 'feriados'];
  function todayIso() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  // Mês em andamento: o ciclo ainda não passou do dia 28.
  function emAndamento(k) { return todayIso() <= k + '-28'; }
  var nfI = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
  var nfM = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  var $ = function (s) { return document.querySelector(s); };
  var st = { mes: 'ALL', unid: UNIT || 'ALL', setor: 'ALL', met: 'R$' };
  var ALL = [], FILES = [], ERRS = [], loading = false, storedAt = null;

  function brl(v) { return nfM.format(Math.round(v * 100) / 100).replace(/ /g, ' '); }
  function un(v) { return nfI.format(Math.round(v)); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var MES_LONGO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  function mlabel(key) { var p = key.split('-'); return MES[+p[1] - 1] + '/' + String(p[0]).slice(2); }
  function dlabel(iso) { var p = iso.split('-'); return p[2] + '/' + p[1]; }

  function sum(recs) {
    var a = { fq: 0, fv: 0, sq: 0, sv: 0 };
    recs.forEach(function (r) {
      if (r.q < 0) { a.fq += -r.q; a.fv += -r.q * r.p; } else if (r.q > 0) { a.sq += r.q; a.sv += r.q * r.p; }
    });
    a.dq = a.sq - a.fq; a.dv = a.sv - a.fv;
    return a;
  }
  function base() {
    return ALL.filter(function (r) { return (st.unid === 'ALL' || r.u === st.unid) && (st.setor === 'ALL' || r.s === st.setor); });
  }
  function cur() { var b = base(); return st.mes === 'ALL' ? b : b.filter(function (r) { return r.m === st.mes; }); }
  function monthsWithData() {
    var s = {}; ALL.forEach(function (r) { s[r.m] = true; });
    return Object.keys(s).sort();
  }
  function lastDate(recs) { var l = ''; recs.forEach(function (r) { if (r.d > l) l = r.d; }); return l; }

  /* ---------- dicas ao passar o mouse ---------- */
  var tip = $('#tip');
  function showTip(html, x, y) {
    tip.innerHTML = html; tip.style.display = 'block';
    var w = tip.offsetWidth, h = tip.offsetHeight, X = x + 14, Y = y + 14;
    if (X + w > window.innerWidth - 8) X = x - w - 14;
    if (Y + h > window.innerHeight - 8) Y = y - h - 14;
    tip.style.left = Math.max(8, X) + 'px'; tip.style.top = Math.max(8, Y) + 'px';
  }
  function hideTip() { tip.style.display = 'none'; }
  function trow(l, v) { return '<div class="r"><span>' + l + '</span><span>' + v + '</span></div>'; }

  /* ---------- totais ---------- */
  function periodo() { return st.mes === 'ALL' ? 'todos os meses' : mlabel(st.mes); }
  function escopo() {
    var p = [];
    p.push(st.unid === 'ALL' ? 'Portal Beach e Shangrila' : st.unid);
    if (st.setor !== 'ALL') p.push(st.setor);
    return p.join(', ');
  }
  function renderTiles() {
    var recs = cur(), a = sum(recs);
    function tile(cls, label, v, q, note, sign) {
      var c = sign ? (v < 0 ? 'neg' : (v > 0 ? 'pos' : '')) : '';
      return '<div class="tile ' + cls + '"><div class="label">' + label + '</div><div class="pair">' +
        '<div class="big ' + c + '">' + brl(v) + '</div></div>' +
        '<div class="note">' + note + '</div></div>';
    }
    var sc = escopo() + ' · ' + periodo();
    $('#tiles').innerHTML =
      tile('falta', 'Faltas', a.fv, a.fq, sc, false) +
      tile('sobra', 'Sobras', a.sv, a.sq, sc, false) +
      tile('saldo', 'Saldo (sobras menos faltas)', a.dv, a.dq, a.dv < 0 ? 'No saldo, faltou mais do que sobrou.' : (a.dv > 0 ? 'No saldo, sobrou mais do que faltou.' : 'Faltas e sobras se igualam.'), true);
  }

  /* ---------- evolução mensal ---------- */
  function niceStep(max) {
    if (max <= 0) return 1;
    var pow = Math.pow(10, Math.floor(Math.log10(max / 3))), n = max / 3 / pow;
    var m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
    return m * pow;
  }
  function renderMeses() {
    var el = $('#ch-mes'), keys = monthsWithData(), k = st.mes !== 'ALL' ? st.mes : keys[keys.length - 1];
    var R = st.met === 'R$';
    if (!k) { el.innerHTML = '<p class="empty">' + (loading ? 'Carregando…' : 'Sem lançamentos.') + '</p>'; $('#sub-mes').textContent = ''; return; }
    var recs = base().filter(function (r) { return r.m === k; });
    $('#sub-mes').textContent = escopo() + ' · ' + mlabel(k) + (st.mes === 'ALL' ? ' (último mês com dados; escolha outro no filtro Mês)' : '') + ' · saldo do dia em ' + (R ? 'R$' : 'unidades') + '.';
    if (!recs.length) { el.innerHTML = '<p class="empty">Sem lançamentos para esse filtro.</p>'; return; }
    // dias do ciclo: 29 do mês anterior até 28
    var y = +k.slice(0, 4), mo = +k.slice(5), days = [], d, pm = mo - 1, py = y;
    if (pm === 0) { pm = 12; py = y - 1; }
    var pdays = new Date(py, pm, 0).getDate();
    function iso(yy, mm, dd) { return yy + '-' + (mm < 10 ? '0' : '') + mm + '-' + (dd < 10 ? '0' : '') + dd; }
    for (d = 29; d <= pdays; d++) days.push(iso(py, pm, d));
    for (d = 1; d <= 28; d++) days.push(iso(y, mo, d));
    var GO = ["Bebidas não alcoólicas", "Cervejas", "Bebidas alcoólicas", "Espumantes e vinhos", "Paletitas", "Sobremesa", "Porções", "Outros"];
    var by = {}, dayTot = {}, mxAbs = 0, SRC = {}, fonte = {};
    recs.forEach(function (r) {
      if (!r.d || !r.q) return;
      var v = R ? r.q * r.p : r.q, it = by[r.i] || (by[r.i] = { n: r.i, g: r.g || 'Outros', c: {}, t: 0 });
      it.c[r.d] = (it.c[r.d] || 0) + v; it.t += v;
      (SRC[r.i + '|' + r.d] = SRC[r.i + '|' + r.d] || []).push(r); fonte[r.m.slice(5) + '.' + r.m.slice(2, 4) + ' ' + r.u] = true;
      dayTot[r.d] = (dayTot[r.d] || 0) + v;
    });
    var rows = Object.keys(by).map(function (n) { return by[n]; }).filter(function (it) { return Object.keys(it.c).some(function (dd) { return Math.abs(it.c[dd]) > 1e-9; }); });
    rows.forEach(function (it) { Object.keys(it.c).forEach(function (dd) { mxAbs = Math.max(mxAbs, Math.abs(it.c[dd])); }); });
    function num(v) {
      if (R) { var a = Math.round(Math.abs(v)); return (v < 0 ? '-' : '+') + 'R$ ' + nfI.format(a); }
      var r = Math.round(v * 10) / 10; return (v > 0 ? '+' : '') + nfI.format(r === 0 && v !== 0 ? (v > 0 ? 1 : -1) : r);
    }
    function bg(v) {
      if (!v) return '';
      var p = 14 + 56 * Math.sqrt(Math.min(1, Math.abs(v) / mxAbs));
      return 'background:color-mix(in srgb, var(' + (v < 0 ? '--falta' : '--sobra') + ') ' + Math.round(p) + '%, transparent);';
    }
    function sumTot(o) { var s = 0; Object.keys(o).forEach(function (dd) { s += o[dd]; }); return s; }
    var DL = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'], ncol = days.length + 2;
    var h = '<table class="dg' + (R ? ' rs' : '') + '"><thead><tr><th class="pn">Produto <small>' + (R ? 'valores em R$' : 'quantidades em un.') + '</small></th>' + days.map(function (dd) {
      return '<th>' + (+dd.slice(8)) + '<small>' + DL[weekdayOf(dd)] + '</small></th>';
    }).join('') + '<th class="tt">Saldo<small>' + (R ? 'R$' : 'un.') + '</small></th></tr></thead><tbody>';
    var tt = sumTot(dayTot);
    h += '<tr class="dia"><td class="pn">Saldo do dia</td>' + days.map(function (dd) {
      var v = dayTot[dd]; return '<td' + (v ? ' class="' + (v < 0 ? 'neg' : 'pos') + '"' : '') + '>' + (v ? num(v) : '') + '</td>';
    }).join('') + '<td class="tt ' + (tt < 0 ? 'neg' : 'pos') + '">' + num(tt) + '</td></tr>';
    GO.forEach(function (gn) {
      var gr = rows.filter(function (it) { return it.g === gn; });
      if (!gr.length) return;
      gr.sort(function (a, b) { return norm(a.n) < norm(b.n) ? -1 : 1; });
      var gd = {}; gr.forEach(function (it) { Object.keys(it.c).forEach(function (dd) { gd[dd] = (gd[dd] || 0) + it.c[dd]; }); });
      var gt = sumTot(gd);
      h += '<tr class="gr"><td class="pn">' + esc(gn) + '</td>' + days.map(function (dd) {
        var v = gd[dd]; return '<td' + (v ? ' class="' + (v < 0 ? 'neg' : 'pos') + '"' : '') + '>' + (v ? num(v) : '') + '</td>';
      }).join('') + '<td class="tt ' + (gt < 0 ? 'neg' : (gt > 0 ? 'pos' : '')) + '">' + (gt ? num(gt) : '0') + '</td></tr>';
      gr.forEach(function (it) {
        h += '<tr><td class="pn" title="' + esc(it.n) + '">' + esc(it.n) + '</td>' + days.map(function (dd) {
          var v = it.c[dd];
          if (!v) return '<td' + (weekdayOf(dd) === 0 ? ' class="off"' : '') + '></td>';
          return '<td class="c" data-i="' + esc(it.n) + '" data-d="' + dd + '" data-v="' + v + '" style="' + bg(v) + '">' + num(v) + '</td>';
        }).join('') + '<td class="tt ' + (it.t < 0 ? 'neg' : (it.t > 0 ? 'pos' : '')) + '">' + (it.t ? num(it.t) : '0') + '</td></tr>';
      });
    });
    h += '</tbody></table>';
    el.innerHTML = h;
    $('#fonte').textContent = 'Origem: planilhas ' + Object.keys(fonte).sort().join(', ') + '. Cada célula é a soma dos lançamentos do dia; passe o mouse para ver a unidade, o setor e a planilha de cada valor. Em R$, quantidade × valor unitário da planilha mais recente.';
    Array.prototype.forEach.call(el.querySelectorAll('td.c'), function (c) {
      function html() {
        var v = +c.getAttribute('data-v'), dd = c.getAttribute('data-d'), nm = c.getAttribute('data-i');
        var lines = (SRC[nm + '|' + dd] || []).map(function (r) {
          return '<div style="margin-top:6px"><b>' + esc(r.u + ' · ' + r.s) + '</b><br><span class="muted">planilha ' + r.m.slice(5) + '.26: ' + (r.q > 0 ? '+' : '') + un(r.q) + ' un. × ' + brl(r.p) + ' = ' + brl(r.q * r.p) + '</span></div>';
        }).join('');
        return '<b>' + esc(nm) + '</b><div class="muted">' + dlabel(dd) + ' · ' + (v < 0 ? 'faltou ' : 'sobrou ') + (R ? brl(Math.abs(v)) : un(Math.abs(v)) + ' un.') + '</div>' + lines;
      }
      c.addEventListener('pointermove', function (e) { showTip(html(), e.clientX, e.clientY); });
      c.addEventListener('pointerleave', hideTip);
    });
  }

  /* ---------- ranking de itens ---------- */
  function rankOne(falta, elId, subId) {
    var recs = cur(), R = st.met === 'R$', by = {};
    recs.forEach(function (r) {
      if (falta ? r.q >= 0 : r.q <= 0) return;
      var q = Math.abs(r.q), k = r.i; if (!by[k]) by[k] = { n: k, fq: 0, fv: 0 };
      by[k].fq += q; by[k].fv += q * r.p;
    });
    var l = Object.keys(by).map(function (k) { return by[k]; });
    l.sort(function (a, b) { return R ? (b.fv - a.fv || b.fq - a.fq) : (b.fq - a.fq || b.fv - a.fv); });
    l = l.filter(function (x) { return R ? x.fv > 0 || x.fq > 0 : x.fq > 0; }).slice(0, 10);
    $(subId).textContent = escopo() + ' · ' + periodo() + ' · os 10 maiores, ' + (R ? 'por valor' : 'por quantidade') + '.';
    if (!l.length) { $(elId).innerHTML = '<p class="empty">' + (loading ? 'Carregando…' : (falta ? 'Nenhuma falta nesse filtro.' : 'Nenhuma sobra nesse filtro.')) + '</p>'; return; }
    var mx = Math.max.apply(null, l.map(function (x) { return R ? x.fv : x.fq; })) || 1;
    $(elId).innerHTML = l.map(function (x) {
      var main = R ? x.fv : x.fq;
      return '<div class="rk-row"><span class="rk-name">' + esc(x.n) + '</span><span class="rk-track" aria-hidden="true"><i' + (falta ? '' : ' class="sob"') + ' style="width:' + Math.max(2, main / mx * 100) + '%"></i></span>' +
        '<span class="rk-val">' + (R ? brl(x.fv) : un(x.fq) + ' un.') + '<small>' + (R ? un(x.fq) + ' un.' : brl(x.fv)) + '</small></span></div>';
    }).join('');
  }
  function renderRank() { rankOne(true, '#rk', '#sub-rk'); rankOne(false, '#rk2', '#sub-rk2'); }

  /* ---------- tabela mensal ---------- */
  function renderTabela() {
    var b = base(), keys = monthsWithData(), rows = '', tot = { fq: 0, fv: 0, sq: 0, sv: 0 };
    $('#sub-tb').textContent = escopo() + '. Cada mês vai do dia 29 do mês anterior ao dia 28. Saldo = sobras menos faltas.';
    if (!keys.length) { $('#tb').innerHTML = '<p class="empty">' + (loading ? 'Carregando…' : 'Sem lançamentos.') + '</p>'; return; }
    keys.forEach(function (k) {
      var rs = b.filter(function (r) { return r.m === k; });
      if (!rs.length) return;
      var a = sum(rs), ld = lastDate(rs), parcial = emAndamento(k);
      tot.fq += a.fq; tot.fv += a.fv; tot.sq += a.sq; tot.sv += a.sv;
      rows += '<tr><td>' + mlabel(k) + '' + '</td><td class="num">' + brl(a.fv) + '</td><td class="num">' + brl(a.sv) + '</td><td class="num ' + (a.dv < 0 ? 'neg' : (a.dv > 0 ? 'pos' : '')) + '">' + brl(a.dv) + '</td></tr>';
    });
    var dv = tot.sv - tot.fv;
    $('#tb').innerHTML = '<table><thead><tr><th>Mês</th><th class="num">Faltas</th><th class="num">Sobras</th><th class="num">Saldo</th></tr></thead><tbody>' + rows +
      '</tbody><tfoot><tr><td>Total</td><td class="num">' + brl(tot.fv) + '</td><td class="num">' + brl(tot.sv) + '</td><td class="num">' + brl(dv) + '</td></tr></tfoot></table>';
  }

  /* ---------- comparar dois meses ---------- */
  var cmpSel = { a: null, b: null };
  function renderComp() {
    var keys = monthsWithData().filter(function (k) { return base().some(function (r) { return r.m === k; }); }), el = $('#cmp');
    if (keys.length < 2) { el.innerHTML = '<p class="empty">Precisa de dois meses com lançamentos.</p>'; return; }
    var closed = keys.filter(function (k) { return !emAndamento(k); }), pool = closed.length >= 2 ? closed : keys;
    ['a', 'b'].forEach(function (s, ix) { if (!cmpSel[s] || keys.indexOf(cmpSel[s]) < 0) cmpSel[s] = pool[pool.length - 2 + ix]; });
    function opts(sel) { return keys.map(function (k) { return '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + mlabelLongo(k) + '</option>'; }).join(''); }
    var b = base();
    var L = ['a', 'b'].map(function (s) { var k = cmpSel[s], a = sum(b.filter(function (r) { return r.m === k; })); return { k: k, n: mlabelLongo(k), dv: a.dv }; });
    var best = L[0].dv >= L[1].dv ? L[0] : L[1], worst = best === L[0] ? L[1] : L[0];
    var txt;
    if (Math.abs(best.dv - worst.dv) < 0.005) txt = 'Os dois meses ficaram iguais.';
    else {
      var pm = Math.abs(worst.dv) > 0.005 ? '<small class="pq">(' + nfI.format(Math.round((best.dv - worst.dv) / Math.abs(worst.dv) * 100)) + '% melhor que ' + worst.n + ')</small>' : '';
      txt = '<b>' + best.n + '</b> foi o melhor mês, com ' + brl(best.dv) + ' ' + pm + '. O pior foi <b>' + worst.n + '</b>, com ' + brl(worst.dv) + '.';
    }
    var aviso = L.filter(function (x) { return emAndamento(x.k); }).map(function (x) { return x.n; });
    var mxA = Math.max.apply(null, L.map(function (x) { return Math.abs(x.dv); })) || 1, W = 520, Ht = 340, mt = 34, mb = 36, ph = Ht - mt - mb, y0 = Ht - mb, slot = W / 2, bw = slot - 8, sv = '';
    sv += '<line x1="0" x2="' + W + '" y1="' + y0 + '" y2="' + y0 + '" stroke="var(--line)" stroke-width="1.5"/>';
    L.forEach(function (x, ix) {
      var cx = slot * ix + slot / 2, hh = Math.abs(x.dv) / mxA * ph, neg = x.dv < 0, isBest = x === best && best !== worst;
      sv += '<rect x="' + (cx - bw / 2) + '" y="' + (y0 - Math.max(hh, 1)) + '" width="' + bw + '" height="' + Math.max(hh, 1) + '" rx="5" fill="var(' + (neg ? '--falta' : '--sobra') + ')"' + (isBest ? '' : ' opacity="0.6"') + '/>';
      sv += '<text x="' + cx + '" y="' + (y0 - hh - 10) + '" text-anchor="middle" font-size="16" font-weight="700" style="fill:var(--ink)">' + (neg ? '-' : '') + 'R$ ' + nfI.format(Math.round(Math.abs(x.dv))) + '</text>';
      sv += '<text x="' + cx + '" y="' + (Ht - 12) + '" text-anchor="middle" font-size="14" style="fill:var(--ink2)"' + (isBest ? ' font-weight="700"' : '') + '>' + x.n + (isBest ? ' ★' : '') + '</text>';
    });
    var pie = '<svg class="c3chart" viewBox="0 0 ' + W + ' ' + Ht + '" width="100%" role="img" aria-label="Saldo dos dois meses">' + sv + '</svg>';
    el.innerHTML = '<div class="csel"><label>Mês 1 <select id="cmp-a">' + opts(cmpSel.a) + '</select></label><label>Mês 2 <select id="cmp-b">' + opts(cmpSel.b) + '</select></label></div>' +
      '<div class="c3">' + L.map(function (x) { return '<div class="cv">' + brl(x.dv) + '<span>' + x.n + '</span></div>'; }).join('') + '</div><p class="c3x">' + txt + '</p>' +
      (aviso.length ? '<p class="sub">' + aviso.join(' e ') + ' ainda ' + (aviso.length > 1 ? 'estão' : 'está') + ' em andamento. O total ainda vai mudar até o dia 28.</p>' : '') + pie;
    ['a', 'b'].forEach(function (s) { $('#cmp-' + s).addEventListener('change', function (e) { cmpSel[s] = e.target.value; renderComp(); }); });
  }
  function mlabelLongo(k) { return MES_LONGO[+k.slice(5) - 1] + '/' + k.slice(2, 4); }

  /* ---------- dia da semana (produto e mês) ---------- */
  var DOW_ORDEM = [1, 2, 3, 4, 5, 6, 0], DOW_NOME = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  function renderDow() {
    var R = st.met === 'R$', rs = cur().filter(function (r) { return r.d && r.q; });
    var F = [0, 0, 0, 0, 0, 0, 0], S = [0, 0, 0, 0, 0, 0, 0];
    rs.forEach(function (r) { var v = Math.abs(R ? r.q * r.p : r.q); if (r.q < 0) F[r.w] += v; else S[r.w] += v; });
    $('#sub-dow').textContent = escopo() + ' · ' + periodo() + ' · ' + (R ? 'em R$' : 'em unidades') + '.';
    function fm(v) { return R ? brl(v) : un(v) + ' un.'; }
    var mxF = Math.max.apply(null, F), mxS = Math.max.apply(null, S), mx = Math.max(mxF, mxS);
    if (mx <= 0) { $('#dow-sum').textContent = ''; $('#dow').innerHTML = '<p class="empty">Sem faltas nem sobras para essa escolha.</p>'; return; }
    var iF = F.indexOf(mxF), iS = S.indexOf(mxS);
    $('#dow-sum').innerHTML = '<span style="color:var(--falta)">■</span> Mais <b>falta</b> na <b>' + DOW_NOME[iF] + '</b> (' + fm(mxF) + ') &nbsp; <span style="color:var(--sobra)">■</span> Mais <b>sobra</b> na <b>' + DOW_NOME[iS] + '</b> (' + fm(mxS) + ').';
    var W = 640, Ht = 320, mt = 30, mb = 34, ph = Ht - mt - mb, y0 = Ht - mb, slot = W / 7, bw = (slot - 6) / 2, sv = '';
    sv += '<line x1="0" x2="' + W + '" y1="' + y0 + '" y2="' + y0 + '" stroke="var(--line)" stroke-width="1.5"/>';
    function bar(cx, v, col, top, nome) {
      var hh = v / mx * ph, lab = R ? nfI.format(Math.round(v)) : un(v), s = '';
      if (v > 0) s += '<rect x="' + (cx - bw / 2) + '" y="' + (y0 - Math.max(hh, 1)) + '" width="' + bw + '" height="' + Math.max(hh, 1) + '" rx="3" fill="var(' + col + ')"' + (top ? '' : ' opacity="0.6"') + '><title>' + esc(nome + ': ' + fm(v)) + '</title></rect>';
      s += '<text x="' + cx + '" y="' + (y0 - hh - 6) + '" text-anchor="middle" font-size="10.5" font-weight="' + (top ? 700 : 500) + '" style="fill:var(--ink)">' + lab + '</text>';
      return s;
    }
    DOW_ORDEM.forEach(function (d, ix) {
      var cx = slot * ix + slot / 2;
      sv += bar(cx - bw / 2, F[d], '--falta', d === iF, DOW_NOME[d] + ' · faltas');
      sv += bar(cx + bw / 2, S[d], '--sobra', d === iS, DOW_NOME[d] + ' · sobras');
      sv += '<text x="' + cx + '" y="' + (Ht - 10) + '" text-anchor="middle" font-size="12.5" style="fill:var(--ink2)">' + DOW_NOME[d].replace('-feira', '').slice(0, 3) + '</text>';
    });
    $('#dow').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + Ht + '" width="100%" role="img" aria-label="Faltas e sobras por dia da semana">' + sv + '</svg>';
  }

  /* ---------- avisos ---------- */
  var IC_WARN = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5 15 14H1Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 6v4M8 11.6v.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  var IC_INFO = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 7.2v4M8 4.6v.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  function renderNotas() {
    var N = [], keys = monthsWithData(), EQ = Soberano.Portal.equipe;
    $('#notes').closest('.card').querySelector('h2').textContent = EQ ? 'Pontos de atenção nos dados' : 'Como ler este relatório';
    $('#notes').closest('.card').querySelector('.sub').hidden = !EQ;
    N.push(['info', EQ ? 'Como ler' : 'Falta e sobra', 'Número negativo na planilha é falta e positivo é sobra. As faltas e as sobras são somadas dia a dia, então uma falta corrigida por uma sobra no dia seguinte aparece nas duas.']);
    N.push(['info', 'Valor em R$', 'O painel calcula a quantidade vezes o valor unitário da última planilha preenchida (hoje, a de ' + MES_LONGO[+keys[keys.length - 1].slice(5) - 1] + '), em todos os meses. Por isso os totais em R$ dos meses antigos podem ser diferentes do "Total (R$)" das planilhas daquela época. Produtos que não estão na planilha mais recente usam o último valor que tiveram.']);
    if (EQ && UNIT !== 'Shangrila') N.push(['info', 'Janeiro a março de 2026 do Portal Beach', 'Nessas planilhas não há conferência dia a dia: janeiro tem poucos dias lançados e fevereiro e março têm uma única conferência, no dia 24. Na grade de saldo por produto e dia, esses meses aparecem só nos dias lançados.']);
    if (EQ && FILES.length) {
      var semDados = FILES.filter(function (f) { return !f.erro && f.n === 0; }).map(function (f) { return f.title; });
      if (semDados.length) N.push(['info', 'Planilhas ainda sem lançamentos', semDados.join(', ') + '.']);
    }
    keys.forEach(function (k) {
      var rs = ALL.filter(function (r) { return r.m === k; }), ld = lastDate(rs);
      if (emAndamento(k)) N.push(['info', mlabel(k) + ' está em andamento', 'Há lançamentos até ' + dlabel(ld) + '. Compare esse mês com os outros só depois que fechar, no dia 28.']);
    });
    var z = {}; ALL.forEach(function (r) { if (r.p <= 0 && r.q !== 0) z[r.u + ' / ' + r.s + ' / ' + r.i] = true; });
    var zl = Object.keys(z);
    if (EQ && zl.length) N.push(['warn', 'Itens sem valor unitário', 'Estes itens têm quantidade lançada e valor zerado, então entram em R$ 0: ' + zl.slice(0, 8).map(esc).join('; ') + (zl.length > 8 ? ' e mais ' + (zl.length - 8) : '') + '.']);
    var u = {}; ALL.forEach(function (r) { if (r.s === 'Bar da Piscina') { (u[r.i] = u[r.i] || {})[r.u] = true; } });
    var only = Object.keys(u).filter(function (k) { return Object.keys(u[k]).length === 1; }).sort();
    if (only.length && !UNIT) {
      var pb = only.filter(function (k) { return u[k]['Portal Beach']; }), sg = only.filter(function (k) { return u[k]['Shangrila']; });
      N.push(['info', 'Nomes de itens', 'Produtos iguais com nomes diferentes entre as unidades foram agrupados pela lista aprovada. Se algum item abaixo for o mesmo produto de outra unidade, me avise para incluir na lista.<details><summary>Itens do Bar da Piscina que aparecem em só uma unidade (' + only.length + ')</summary><p><b>Só no Portal Beach:</b> ' + pb.map(esc).join(', ') + '.</p><p><b>Só na Shangrila:</b> ' + sg.map(esc).join(', ') + '.</p></details>']);
    }
    var av = []; FILES.forEach(function (f) { (f.avisos || []).forEach(function (a) { av.push(a); }); });
    if (EQ && av.length) N.push(['warn', 'Avisos da leitura', av.slice(0, 6).map(esc).join(' ')]);
    ERRS.forEach(function (e) { N.push(['warn', 'Não consegui ler', esc(e)]); });
    $('#notes').innerHTML = N.map(function (n) {
      return '<li><span class="ic ' + n[0] + '">' + (n[0] === 'warn' ? IC_WARN : IC_INFO) + '</span><span><b>' + n[1] + '.</b> ' + n[2] + '</span></li>';
    }).join('');
  }

  /* ---------- tela ---------- */
  function syncControls() {
    // Na Shangrila não há conferência da Cozinha: some a opção e volta para "Todos" se estava nela.
    if (st.unid === 'Shangrila' && st.setor === 'Cozinha') st.setor = 'ALL';
    if (st.unid === 'Portal Beach' && st.setor === 'Recepção') st.setor = 'ALL';
    var bc = $('#f-setor button[data-v="Cozinha"]'); if (bc) bc.hidden = st.unid === 'Shangrila';
    var br = $('#f-setor button[data-v="Recepção"]'); if (br) br.hidden = st.unid === 'Portal Beach';
    ['unid', 'setor', 'met'].forEach(function (k) {
      var box = $(k === 'unid' ? '#f-unid' : k === 'setor' ? '#f-setor' : '#f-met');
      Array.prototype.forEach.call(box.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === st[k])); });
    });
    var sel = $('#f-mes'), keys = monthsWithData(), html = '<option value="ALL">Todos os meses</option>';
    keys.forEach(function (k) { html += '<option value="' + k + '">' + mlabel(k) + '</option>'; });
    if (sel.getAttribute('data-keys') !== keys.join(',')) { sel.innerHTML = html; sel.setAttribute('data-keys', keys.join(',')); }
    sel.value = st.mes;
  }
  function renderAll() {
    hideTip(); syncControls();
    renderTiles(); renderMeses(); renderRank(); renderTabela(); renderComp(); renderDow(); renderNotas();
  }
  $('#f-mes').addEventListener('change', function (e) { st.mes = e.target.value; renderAll(); });
  [['#f-unid', 'unid'], ['#f-setor', 'setor'], ['#f-met', 'met']].forEach(function (p) {
    $(p[0]).addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; st[p[1]] = b.getAttribute('data-v'); renderAll(); });
  });
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(renderMeses, 120); });

  /* ---------- dados ---------- */
  function build(rows, filesArr, fresh) {
    ALL = rows.map(function (a) {
      var d = a[3];
      return { u: a[0], s: a[1], i: itemName(a[2]), d: d, m: a[4], q: a[5], p: a[6], g: a[7], h: false, w: d ? weekdayOf(d) : null };
    });
    // Mesmo produto escrito com maiúsculas ou acentos diferentes vira um só (vale a grafia mais recente); o grupo vem do primeiro registro.
    var spell = {}, gmap = {};
    ALL.slice().sort(function (a, b) { return a.m < b.m ? -1 : (a.m > b.m ? 1 : 0); }).forEach(function (r) { spell[norm(r.i)] = r.i; });
    ALL.slice().sort(function (a, b) { return (a.u === b.u ? 0 : (a.u === 'Portal Beach' ? -1 : 1)) || (a.m < b.m ? 1 : (a.m > b.m ? -1 : 0)); }).forEach(function (r) { r.i = spell[norm(r.i)]; if (!gmap[r.i]) gmap[r.i] = r.g; });
    ALL.forEach(function (r) { r.g = gmap[r.i]; });
    // Valor unitário: sempre o da última planilha preenchida (por unidade e produto; se não houver, de qualquer unidade).
    var pu = {}, pi = {}, ord = ALL.slice().sort(function (a, b) { return a.m < b.m ? -1 : (a.m > b.m ? 1 : 0); });
    ord.forEach(function (r) { if (r.p > 0) { pu[r.u + '|' + r.i] = r.p; pi[r.i] = r.p; } });
    ALL.forEach(function (r) { var p = pu[r.u + '|' + r.i] || pi[r.i]; if (p) r.p = p; });
    if (UNIT) ALL = ALL.filter(function (r) { return r.u === UNIT; });
    FILES = filesArr.map(function (f) { return { title: f[0], n: f[1] }; });
    if (UNIT) { var uk = UNIT === 'Portal Beach' ? 'PORTAL_BEACH' : 'SHANGRILA'; FILES = FILES.filter(function (f) { return f.title.toUpperCase().indexOf(uk) >= 0; }); }
    ERRS = []; loading = false;
    $('#fresh').textContent = fresh;
    $('#status').hidden = true;
    renderAll();
    Soberano.tema.avisos(oQueFazer());
  }

  /* Os dois avisos do topo, sempre do ultimo mes fechado e da unidade toda:
     o item que mais faltou em R$ e o dia da semana com mais falta. */
  function oQueFazer() {
    var T = Soberano.tema, k = monthsWithData().filter(function (m) { return !emAndamento(m); }).pop();
    if (!k) return null;
    var itens = {}, dias = [0, 0, 0, 0, 0, 0, 0];
    ALL.forEach(function (r) {
      if (r.m !== k || r.q >= 0) return;
      var x = itens[r.i] || (itens[r.i] = { n: r.i, q: 0, v: 0 });
      x.q -= r.q; x.v -= r.q * r.p;
      if (r.w !== null) dias[r.w] -= r.q * r.p;
    });
    var pior = Object.keys(itens).map(function (n) { return itens[n]; }).sort(function (a, b) { return b.v - a.v; })[0];
    if (!pior) return [['Tudo certo', 'Nenhuma falta em ' + T.mes(k), 'Nenhum item ficou abaixo do sistema.']];
    var d = dias.indexOf(Math.max.apply(null, dias));
    var EQ = Soberano.Portal.equipe;
    return [
      [EQ ? 'Conte primeiro' : 'O que mais faltou', pior.n, (EQ ? 'Foi o que mais faltou em ' + T.mes(k) : 'Em ' + T.mes(k)) + ': ' + un(pior.q) + ' un., ' + T.reais(pior.v) + '.'],
      dias[d] > 0 ? [EQ ? 'Reforce a conferência' : 'Dia com mais falta', DOW_NOME[d].charAt(0).toUpperCase() + DOW_NOME[d].slice(1), (EQ ? 'Dia com mais falta em ' + T.mes(k) : 'Em ' + T.mes(k)) + ': ' + T.reais(dias[d]) + '.'] : null
    ];
  }
  /* ---------- leitura ----------
     A unica troca em relacao ao artefato: onde ele lia o Drive pelo conector
     do Claude, aqui le a copia do banco (ou o Google, no botao Atualizar),
     com as mesmas regras, em faltas-pdvs-leitura.js. */
  var P = Soberano.planilha, live = { busy: false };
  function lastIso(rows) { var l = ''; rows.forEach(function (a) { if (a[3] && a[3] > l) l = a[3]; }); return l; }
  async function carregar(aoVivo) {
    if (live.busy) return;
    live.busy = true; var btn = $('#reload'); btn.disabled = true; loading = true;
    $('#live').textContent = aoVivo ? 'Lendo as planilhas no Google Drive…' : '';
    try {
      if (aoVivo) P.aoVivoUmaVez();
      var d = await P.lerFonte('faltas-pdvs');
      var lido = Soberano.faltasPdvs._parse(d.arquivos.map(function (a) { return { title: a.nome, abas: a.abas || {} }; }));
      var ld = lastIso(lido.rows.filter(function (a) { return a[0] === UNIT; }));
      build(lido.rows, lido.files.map(function (f) { return [f.nome, f.lancamentos]; }),
        'Dados das planilhas até ' + (ld ? ld.slice(8) + '/' + ld.slice(5, 7) + '/' + ld.slice(0, 4) : '—'));
      $('#live').textContent = P.carimbo();
    } catch (e) {
      console.error(e);
      var t = 'Não consegui ler as planilhas: ' + e.message;
      if (ALL.length) $('#live').textContent = t + ' Mostrando a última leitura que funcionou.';
      else { $('#status').hidden = false; $('#st-text').textContent = t; $('#live').textContent = ''; }
    } finally { live.busy = false; loading = false; btn.disabled = false; }
  }
  if (UNIT) {
    var nm = 'Faltas PDVs ' + UNIT;
    document.title = nm; $('h1').textContent = nm;
    $('#sub').textContent = UNIT + ', lido das planilhas de conferência dos PDVs.';
    var cu = $('#f-unid').closest('.ctl'); if (cu) cu.hidden = true;
  }
  $('#reload').addEventListener('click', function () { carregar(true); });
  carregar(false);
};
})(window.Soberano = window.Soberano || {});
