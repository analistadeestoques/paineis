/* ==========================================================================
   Soberano.cartaoResumo / Soberano.grupoCartoes: cartões de resumo do topo.
   Sempre visíveis, com rótulo curto e valor grande. Explicação só no "?".
   Requer: formatacao.js, ajuda.js

   Uso:
     Soberano.grupoCartoes([
       Soberano.cartaoResumo({ rotulo: 'Faltas', valor: 1234.5, formato: 'moeda', cor: 'var(--cor-negativo)' }),
       Soberano.cartaoResumo({ rotulo: 'Sobras', valor: 800,    formato: 'moeda', cor: 'var(--cor-positivo)' }),
       Soberano.cartaoResumo({ rotulo: 'Saldo',  valor: -434.5, formato: 'moeda', corPorSinal: true, ajuda: 'Sobras − Faltas' })
     ]);
   formato: 'moeda' | 'numero' | 'percentual' | função (v) => texto
   destaque: true no cartão principal do painel (um só por tela)
   ========================================================================== */
(function (S) {
  'use strict';

  function formatar(valor, formato) {
    if (typeof formato === 'function') return formato(valor);
    var f = S.formato;
    if (formato === 'numero') return f.numero(valor);
    if (formato === 'percentual') return f.percentual(valor);
    if (formato === 'texto') return valor == null ? '—' : String(valor);
    return f.moeda(valor); // padrão: R$
  }

  function cartaoResumo(cfg) {
    var c = cfg || {};
    var card = document.createElement('div');
    card.className = 'sb-cartao';
    /* destaque: true -> fundo azul-marinho e numero maior. E para UM cartao
       por painel: o numero que resume o painel inteiro. Dois destaques na
       mesma tela nao destacam nada. Ver padrao-visual-ux.md. */
    if (c.destaque) card.classList.add('sb-destaque');

    var cor = c.cor;
    if (c.corPorSinal && typeof c.valor === 'number') {
      cor = c.valor < 0 ? 'var(--cor-negativo)' : (c.valor > 0 ? 'var(--cor-positivo)' : cor);
    }
    if (cor) card.style.setProperty('--cartao-cor', cor);

    var rot = document.createElement('div');
    rot.className = 'sb-cartao-rotulo';
    var span = document.createElement('span');
    span.textContent = c.rotulo || '';
    rot.appendChild(span);
    if (c.ajuda) rot.appendChild(S.ajuda(c.ajuda));

    card.appendChild(rot);

    // Valores discriminados (opcional): partes: [{ rotulo: 'Di Pietra', valor: 120, cor: '...' }, ...]
    // Mostra cada parte separada, sem somar num único número.
    if (c.partes) {
      card.classList.add('sb-cartao-partes');
      var box = document.createElement('div');
      box.className = 'sb-partes';
      c.partes.forEach(function (pt) {
        var item = document.createElement('div');
        item.className = 'sb-parte';
        if (pt.cor) item.style.setProperty('--parte-cor', pt.cor);
        var pr = document.createElement('span');
        pr.className = 'sb-parte-rotulo';
        pr.textContent = pt.rotulo;
        var pv = document.createElement('span');
        pv.className = 'sb-parte-valor';
        pv.textContent = formatar(pt.valor, pt.formato || c.formato);
        item.appendChild(pr);
        item.appendChild(pv);
        box.appendChild(item);
      });
      card.appendChild(box);
      return card;
    }

    var val = document.createElement('div');
    val.className = 'sb-cartao-valor';
    val.textContent = formatar(c.valor, c.formato);
    card.appendChild(val);
    return card;
  }

  function grupoCartoes(cartoes) {
    var g = document.createElement('div');
    g.className = 'sb-cartoes';
    (cartoes || []).forEach(function (c) { g.appendChild(c); });
    return g;
  }

  S.cartaoResumo = cartaoResumo;
  S.grupoCartoes = grupoCartoes;
  S._formatarValor = formatar; // uso interno dos outros componentes
})(window.Soberano = window.Soberano || {});
