/* ==========================================================================
   Soberano.ajuda(texto): ícone "?" que mostra a explicação ao clicar.
   É a ÚNICA forma de mostrar explicação de fórmula/metodologia: títulos ficam
   limpos. Usado pelo header, cartões e seções. Carregar antes dos demais
   componentes.
   ========================================================================== */
(function (S) {
  'use strict';

  var aberto = null; // só um balão aberto por vez

  function fechar() {
    if (!aberto) return;
    aberto.balao.hidden = true;
    aberto.botao.setAttribute('aria-expanded', 'false');
    aberto = null;
  }

  document.addEventListener('click', function (e) {
    if (aberto && !aberto.wrap.contains(e.target)) fechar();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') fechar();
  });

  var contador = 0;

  function ajuda(texto) {
    var wrap = document.createElement('span');
    wrap.className = 'sb-ajuda-wrap';

    var id = 'sb-ajuda-' + (++contador);
    var botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'sb-ajuda';
    botao.textContent = '?';
    botao.setAttribute('aria-label', 'Como é calculado');
    botao.setAttribute('aria-expanded', 'false');
    botao.setAttribute('aria-controls', id);

    var balao = document.createElement('span');
    balao.className = 'sb-ajuda-balao';
    balao.id = id;
    balao.setAttribute('role', 'tooltip');
    balao.textContent = texto;
    balao.hidden = true;

    botao.addEventListener('click', function (e) {
      e.stopPropagation(); // não deixa o clique abrir/fechar uma seção expansível
      var estava = aberto && aberto.botao === botao;
      fechar();
      if (!estava) {
        balao.hidden = false;
        botao.setAttribute('aria-expanded', 'true');
        aberto = { wrap: wrap, botao: botao, balao: balao };
      }
    });

    wrap.appendChild(botao);
    wrap.appendChild(balao);
    return wrap;
  }

  S.ajuda = ajuda;
})(window.Soberano = window.Soberano || {});
