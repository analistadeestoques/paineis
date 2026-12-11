/* ==========================================================================
   Soberano.graficoColunas / Soberano.graficoBarras: gráficos básicos, sem biblioteca externa.
   Requer: formatacao.js, cartao-resumo.js (formatação de valores)

   graficoColunas: colunas verticais, várias séries lado a lado por categoria.
     Soberano.graficoColunas({
       categorias: ['Set', 'Out', 'Nov'],
       series: [{ nome: 'Faltas', cor: 'var(--cor-negativo)', valores: [120, 90, 140] },
                { nome: 'Sobras', cor: 'var(--cor-positivo)', valores: [60, 80, 40] }],
       formato: 'moeda'
     });

   graficoBarras: barras horizontais ordenadas (rankings).
     Soberano.graficoBarras({ itens: [{ rotulo: 'Água 500ml', valor: 320 }, ...],
                              cor: 'var(--cor-negativo)', formato: 'moeda' });
   ========================================================================== */
(function (S) {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var CORES_PADRAO = ['var(--serie-1)', 'var(--serie-2)', 'var(--serie-3)', 'var(--serie-4)', 'var(--serie-5)'];

  function svgEl(tag, attrs, texto) {
    var e = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (texto !== undefined) e.textContent = texto;
    return e;
  }

  // "Arredonda para cima" o máximo do eixo para um número redondo.
  function tetoBonito(v) {
    if (v <= 0) return 0;
    var pot = Math.pow(10, Math.floor(Math.log10(v)));
    var n = v / pot;
    var passo = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    return passo * pot;
  }

  function legenda(series) {
    var l = document.createElement('div');
    l.className = 'sb-legenda';
    series.forEach(function (s, i) {
      var span = document.createElement('span');
      var cor = document.createElement('i');
      cor.style.background = s.cor || CORES_PADRAO[i % CORES_PADRAO.length];
      span.appendChild(cor);
      span.appendChild(document.createTextNode(s.nome));
      l.appendChild(span);
    });
    return l;
  }

  function graficoColunas(cfg) {
    var c = cfg || {};
    var cats = c.categorias || [];
    var series = c.series || [];
    var fmt = function (v) { return S._formatarValor(v, c.formato || 'numero'); };
    var fmtEixo = c.formatoEixo ? function (v) { return S._formatarValor(v, c.formatoEixo); } : fmt;

    // largura: largura de desenho; use ~1100 em blocos de largura total para o texto não ficar gigante
    var L = c.largura || 600, A = c.altura || 260;
    var m = { topo: 22, dir: 10, base: 28, esq: 80 };
    var w = L - m.esq - m.dir, h = A - m.topo - m.base;

    var todos = [];
    series.forEach(function (s) { (s.valores || []).forEach(function (v) { todos.push(Number(v) || 0); }); });
    var vMax = Math.max.apply(null, [0].concat(todos));
    var vMin = Math.min.apply(null, [0].concat(todos));
    // Passo "redondo" comum ao eixo inteiro, para as marcas caírem em números limpos (inclusive com negativos)
    var passo = tetoBonito((vMax - vMin) / 4) || 1;
    var max = Math.ceil(vMax / passo) * passo;
    var min = Math.floor(vMin / passo) * passo;
    if (max === min) max = min + passo;
    var y = function (v) { return m.topo + h - ((v - min) / (max - min)) * h; };

    var svg = svgEl('svg', { viewBox: '0 0 ' + L + ' ' + A, role: 'img', 'aria-label': c.titulo || 'Gráfico de colunas' });

    // Linhas de grade, uma por passo
    for (var v = min; v <= max + passo / 2; v += passo) {
      var yy = y(v);
      svg.appendChild(svgEl('line', { x1: m.esq, x2: L - m.dir, y1: yy, y2: yy, stroke: Math.abs(v) < passo / 1e6 ? 'var(--borda)' : 'var(--grade)' }));
      svg.appendChild(svgEl('text', { x: m.esq - 8, y: yy + 4, 'text-anchor': 'end' }, fmtEixo(Math.abs(v) < passo / 1e6 ? 0 : v)));
    }

    var faixa = w / Math.max(cats.length, 1);
    var larguraBarra = Math.min(faixa * 0.72 / Math.max(series.length, 1), 90); // barras não ficam gigantes com poucas categorias
    var larguraGrupo = larguraBarra * Math.max(series.length, 1);

    cats.forEach(function (cat, ci) {
      var x0 = m.esq + ci * faixa + (faixa - larguraGrupo) / 2;
      series.forEach(function (s, si) {
        var val = Number((s.valores || [])[ci]) || 0;
        var x = x0 + si * larguraBarra;
        var yTopo = y(Math.max(val, 0)), yBase = y(Math.min(val, 0));
        var cor = s.cor || CORES_PADRAO[si % CORES_PADRAO.length];
        var r = svgEl('rect', { x: x + 1, y: yTopo, width: Math.max(larguraBarra - 2, 1), height: Math.max(yBase - yTopo, 0.5), rx: 2, style: 'fill:' + cor });
        r.appendChild(svgEl('title', {}, s.nome + ' — ' + cat + ': ' + fmt(val)));
        svg.appendChild(r);
        if (c.mostrarValores !== false && larguraBarra >= 28) {
          svg.appendChild(svgEl('text', { x: x + larguraBarra / 2, y: (val >= 0 ? yTopo - 5 : yBase + 13), 'text-anchor': 'middle', 'class': 'sb-rotulo-valor' }, fmt(val)));
        }
      });
      svg.appendChild(svgEl('text', { x: m.esq + ci * faixa + faixa / 2, y: A - 8, 'text-anchor': 'middle' }, cat));
    });

    var box = document.createElement('div');
    box.className = 'sb-grafico';
    if (series.length > 1) box.appendChild(legenda(series));
    box.appendChild(svg);
    return box;
  }

  function graficoBarras(cfg) {
    var c = cfg || {};
    var itens = (c.itens || []).slice();
    if (c.ordenar !== false) itens.sort(function (a, b) { return Math.abs(b.valor) - Math.abs(a.valor); });
    var max = Math.max.apply(null, [0].concat(itens.map(function (i) { return Math.abs(Number(i.valor) || 0); })));

    var box = document.createElement('div');
    box.className = 'sb-grafico sb-barras';
    itens.forEach(function (it) {
      var linha = document.createElement('div');
      linha.className = 'sb-barra-linha';
      var rot = document.createElement('div');
      rot.className = 'sb-barra-rotulo';
      rot.textContent = it.rotulo;
      rot.title = it.rotulo;
      var trilho = document.createElement('div');
      trilho.className = 'sb-barra-trilho';
      var barra = document.createElement('div');
      barra.className = 'sb-barra';
      barra.style.width = (max ? Math.abs(Number(it.valor) || 0) / max * 85 : 0) + '%';
      barra.style.background = it.cor || c.cor || 'var(--serie-1)';
      var val = document.createElement('span');
      val.className = 'sb-barra-valor';
      val.textContent = S._formatarValor(it.valor, c.formato || 'numero');
      trilho.appendChild(barra);
      trilho.appendChild(val);
      linha.appendChild(rot);
      linha.appendChild(trilho);
      box.appendChild(linha);
    });
    return box;
  }

  S.graficoColunas = graficoColunas;
  S.graficoBarras = graficoBarras;
})(window.Soberano = window.Soberano || {});
