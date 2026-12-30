/* ==========================================================================
   Soberano.tema: a cara de cada relatório (29/12/2026, opção B da maquete
   portal/simulacao-ludico: "tons suaves").

   Topo em tom claro da cor do assunto, objetos em 3D à direita e até dois
   avisos do que fazer. As contas, os blocos e os gráficos não mudam.

   Uso, depois do cabeçalho existir na página:
     Soberano.tema.vestir('pietra');
     Soberano.tema.avisos([['Não deixe faltar', 'Paletito Black 65g', 'É a mais vendida…'], …]);

   Tema novo = uma linha em TEMAS. Os objetos são imagens de _shared/objetos,
   feitas por portal/simulacao-ludico/fabrica.html (Three.js, sem custo e sem
   marca de ninguém). Estilos: tema.css.
   ========================================================================== */
(function (S) {
  'use strict';
  var AQUI = document.currentScript.src.replace(/components\/tema\.js.*$/, '');

  /* tom do topo, fundo da página, cor do texto, [objetos: o de trás, o da frente], desenho da borda */
  var TEMAS = {
    consumo:   ['#d3e8f5', '#f1f7fb', '#0b4870', ['panela', 'xicara'], 'onda'],
    piscina:   ['#d3edf1', '#f0f8f9', '#0b4f5f', ['garrafa', 'latinha'], 'onda'],
    pietra:    ['#fbdce8', '#fdf3f7', '#7c1a4c', ['picoleuva', 'picole'], 'calda'],
    bar:       ['#dbe6f3', '#f3f7fb', '#183f66', ['latinhalaranja', 'drink'], 'onda'],
    shangrila: ['#fbe4d5', '#fdf7f2', '#7a3510', ['latinhalaranja', 'garrafa'], 'onda'],
    recepcao:  ['#e5e0f0', '#f7f5fa', '#40316b', ['latinha', 'drink'], 'onda'],
    moteis:    ['#f2dfe5', '#fbf5f7', '#6e1c35', ['chave'], 'onda']
  };
  var BORDAS = {
    calda: 'M0 0H1200V12C1180 12 1176 34 1156 34S1130 10 1106 10 1080 44 1052 44 1030 8 1000 8 970 26 944 26 920 10 890 10 862 40 832 40 806 8 776 8 750 30 722 30 698 8 668 8 640 45 610 45 584 10 554 10 526 28 500 28 474 8 444 8 416 38 388 38 362 10 332 10 304 26 278 26 252 8 222 8 196 44 166 44 140 10 110 10 84 30 58 30 30 8 0 8Z',
    onda: 'M0 0H1200V20Q1150 44 1100 20T1000 20 900 20 800 20 700 20 600 20 500 20 400 20 300 20 200 20 100 20 0 20Z'
  };

  var lugar = null;

  function el(tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto != null) e.textContent = texto;
    return e;
  }

  function vestir(nome) {
    var t = TEMAS[nome], raiz = document.documentElement;
    raiz.classList.add('tema');
    raiz.setAttribute('data-theme', 'light');   // o tema é claro mesmo com o aparelho no escuro
    ['topo', 'fundo', 'texto'].forEach(function (n, i) { raiz.style.setProperty('--t-' + n, t[i]); });

    var cena = el('div', 'cena'), objetos = el('div', 'cena-objetos');
    objetos.setAttribute('aria-hidden', 'true');
    if (t[3].length === 1) objetos.classList.add('um-so');
    t[3].forEach(function (o) {
      var i = new Image();
      i.alt = ''; i.src = AQUI + 'objetos/' + o + '.webp';
      objetos.appendChild(i);
    });
    lugar = el('div', 'fazer');
    lugar.hidden = true;

    var topo = document.querySelector('.wrap > .top');
    if (topo) {                                  // páginas copiadas do artefato
      var filtros = document.querySelector('.wrap > .controls'), meta = topo.querySelector('.meta');
      topo.parentNode.insertBefore(cena, topo);
      cena.appendChild(topo); cena.appendChild(lugar); cena.appendChild(filtros);
      if (meta) filtros.appendChild(meta);
      prender(filtros);
    } else {                                     // páginas com o cabeçalho comum
      topo = document.getElementById('topo');
      topo.parentNode.insertBefore(cena, topo);
      cena.appendChild(topo); cena.appendChild(lugar);
      cena.classList.add('com-filtro-fora');
    }
    cena.appendChild(objetos);
    cena.insertAdjacentHTML('beforeend', '<svg class="borda" viewBox="0 0 1200 46" preserveAspectRatio="none" aria-hidden="true"><path d="' + BORDAS[t[4]] + '"/></svg>');
  }

  /* Os filtros acompanham a rolagem: quando saem da tela, viram uma barra no topo. O lugar
     deles guarda a altura, para a página não pular. */
  var barra = null;
  function prender(filtros) {
    var guarda = el('div', 'filtros-lugar'), pedido = false; barra = filtros;
    filtros.parentNode.insertBefore(guarda, filtros); guarda.appendChild(filtros);
    function ver() {
      pedido = false; var r = guarda.getBoundingClientRect(), presa = filtros.classList.contains('presa');
      if (!presa && r.top < 0) { guarda.style.height = guarda.offsetHeight + 'px'; filtros.classList.add('presa'); }
      else if (presa && r.top >= 0) { filtros.classList.remove('presa'); guarda.style.height = ''; }
    }
    function pede() { if (!pedido) { pedido = true; requestAnimationFrame(ver); } }
    window.addEventListener('scroll', pede, { passive: true });
    window.addEventListener('resize', function () { if (filtros.classList.contains('presa')) { filtros.classList.remove('presa'); guarda.style.height = ''; } pede(); });
  }

  /** Chamar antes de redesenhar #corpo; a função devolvida, depois. Se a pessoa já rolou, o
      bloco que ela estava lendo volta para o mesmo ponto da tela, mesmo que o que está acima
      tenha mudado de altura. O bloco é achado pelo começo do título. */
  function ancora() {
    var c = document.getElementById('corpo'), y = window.scrollY, alto = barra && barra.classList.contains('presa') ? barra.offsetHeight : 0;
    function blocos() { return Array.prototype.slice.call(c.children); }
    function titulo(b, n) { var h = b.querySelector('h2, summary b'); return h ? h.textContent.split(/[\s:]+/).slice(0, n).join(' ') : ''; }
    var l = blocos(), i = l.findIndex(function (b) { return b.getBoundingClientRect().bottom > alto + 60; }), a = l[i];
    if (!alto || !a) return function () { c.style.paddingBottom = ''; window.scrollTo(0, y); };
    var antes = a.getBoundingClientRect().top, nomes = [3, 2, 1].map(function (n) { return titulo(a, n); });
    return function () {
      var z = blocos(), b = null; c.style.paddingBottom = '';
      nomes.forEach(function (t, k) { if (!b && t) b = z.filter(function (x) { return titulo(x, 3 - k) === t; })[0]; });
      b = b || z[Math.min(i, z.length - 1)]; window.scrollTo(0, y); if (!b) return;
      window.scrollBy(0, b.getBoundingClientRect().top - antes);
      /* página que encurtou não alcança o ponto: abre o espaço que falta no fim, até o próximo desenho */
      var falta = b.getBoundingClientRect().top - antes; if (falta > 1) { c.style.paddingBottom = Math.ceil(falta) + 'px'; window.scrollBy(0, falta); }
    };
  }

  /** lista: [[rótulo, destaque, explicação], …]. Vazia ou nula some com a faixa. */
  function avisos(lista) {
    if (!lugar) return;
    lugar.textContent = '';
    (lista || []).filter(Boolean).slice(0, 2).forEach(function (a) {
      var c = el('div', 'aviso-fazer');
      c.appendChild(el('span', 'aviso-rotulo', a[0]));
      c.appendChild(el('b', '', a[1]));
      c.appendChild(el('span', '', a[2]));
      lugar.appendChild(c);
    });
    lugar.hidden = !lugar.childNodes.length;
  }

  /* Nomes que vêm em CAIXA ALTA das planilhas: "P14 PALETITO BLACK 65G" -> "Paletito Black 65g". */
  function nome(s) {
    return String(s || '').toLowerCase().replace(/^p\d+\s+/, '').replace(/\s+/g, ' ').trim()
      .replace(/(^|[\s(\/])([a-zà-ÿ])/g, function (_, a, b) { return a + b.toUpperCase(); })
      .replace(/ (De|Da|Do|Das|Dos|E|Com|Em|Ao|No|Na|C\/) /g, function (x) { return x.toLowerCase(); })
      .replace(/(\d+)(G|Ml|Kg)\b/g, function (_, n, u) { return n + u.toLowerCase(); });
  }
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  function mes(k) { return MESES[+k.slice(5, 7) - 1]; }
  function reais(v) { return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }

  S.tema = { vestir: vestir, avisos: avisos, ancora: ancora, nome: nome, mes: mes, reais: reais };
})(window.Soberano = window.Soberano || {});
