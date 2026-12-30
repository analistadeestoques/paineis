/* ==========================================================================
   Blocos que se repetem nos relatórios. Estilos: blocos.css.

   Soberano.convite(estado, chave, titulo, texto, monta, [texto do botão])
     Retângulo "Clique aqui para ver…" no lugar da seta. O conteúdo só é montado quando
     abre: monta() devolve o elemento. estado[chave] guarda se está aberto, para
     continuar aberto quando a tela é redesenhada.
   Soberano.pizza(p, [classeA, nomeA], [classeB, nomeB])
     Texto svg com duas fatias. p = parte de A, de 0 a 1; null = nada a repartir (certo verde).
   ========================================================================== */
(function (S) {
  'use strict';
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }

  S.convite = function (estado, chave, titulo, texto, monta, botao) {
    var d = el('details', 'vd-cartao vd-tab vd-convite'), m = el('summary'), x = el('span', 'vd-convite-texto'), t = el('small'), b = el('span', 'vd-convite-botao'), corpo = null;
    x.append(el('b', '', titulo), t); m.append(x, b); d.append(m);
    function diz() {
      t.textContent = d.open ? 'Clique aqui para fechar' : texto; b.textContent = d.open ? 'Fechar' : botao || 'Ver tabela';
      if (d.open && !corpo) { corpo = el('div', 'vd-convite-corpo'); corpo.append(monta()); d.append(corpo); }
    }
    d.open = !!estado[chave]; diz();
    d.addEventListener('toggle', function () { estado[chave] = d.open; diz(); });
    return d;
  };

  S.pizza = function (p, A, B) {
    var h = '<svg class="mt-pizza-svg" viewBox="0 0 200 200" role="img" aria-label="' + (p === null ? 'Nada' : A[1] + ' ' + Math.round(p * 100) + '%, ' + B[1] + ' ' + (100 - Math.round(p * 100)) + '%') + '">', q = 1 - p;
    if (p === null) return h + '<circle class="ok" cx="100" cy="100" r="92"/><path class="certo" d="M64 102l25 25 48-52"/></svg>';
    function pt(x) { var g = x * 2 * Math.PI - Math.PI / 2; return (100 + 92 * Math.cos(g)).toFixed(2) + ' ' + (100 + 92 * Math.sin(g)).toFixed(2); }
    function fatia(de, ate, k) { return ate - de < 1e-6 ? '' : ate - de > .9999 ? '<circle class="' + k + '" cx="100" cy="100" r="92"/>' : '<path class="' + k + '" d="M100 100L' + pt(de) + 'A92 92 0 ' + (ate - de > .5 ? 1 : 0) + ' 1 ' + pt(ate) + 'Z"/>'; }
    function rot(de, ate, x) { if (ate - de < .06) return ''; var g = (de + ate) * Math.PI - Math.PI / 2, d = ate - de > .9999 ? 0 : ate - de < .2 ? 66 : 52; return '<text x="' + (100 + d * Math.cos(g)) + '" y="' + (105 + d * Math.sin(g)) + '" text-anchor="middle">' + x + '%</text>'; }
    /* B começa no alto e anda no sentido do relógio */
    return h + fatia(0, q, B[0]) + fatia(q, 1, A[0]) + rot(0, q, 100 - Math.round(p * 100)) + rot(q, 1, Math.round(p * 100)) + '</svg>';
  };
}(window.Soberano = window.Soberano || {}));
