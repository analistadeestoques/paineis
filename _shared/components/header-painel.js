/* ==========================================================================
   Soberano.headerPainel: cabeçalho padrão de todos os painéis.
   Título limpo + "?" (opcional) à esquerda e botão "Atualizar" no topo à direita.
   Requer: ajuda.js

   Uso:
     const header = Soberano.headerPainel({
       titulo: 'Faltas PDVs — Portal Beach',
       ajuda: 'Texto explicando a metodologia (opcional)',
       onAtualizar: async () => { dados = await carregar(); desenhar(); },
       mostrarAtualizar: true   // false só onde estiver documentado (ex.: Cancelamentos)
     });
     document.body.prepend(header);
   ========================================================================== */
(function (S) {
  'use strict';

  function headerPainel(cfg) {
    var c = cfg || {};
    var header = document.createElement('header');
    header.className = 'sb-header';

    var esq = document.createElement('div');
    esq.className = 'sb-header-titulo';
    var h1 = document.createElement('h1');
    h1.textContent = c.titulo || '';
    esq.appendChild(h1);
    if (c.ajuda) esq.appendChild(S.ajuda(c.ajuda));
    header.appendChild(esq);

    var dir = document.createElement('div');
    dir.className = 'sb-header-acoes';
    var erro = document.createElement('span');
    erro.className = 'sb-header-erro';
    erro.setAttribute('role', 'status');
    dir.appendChild(erro);

    if (c.mostrarAtualizar !== false) {
      var botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'sb-botao';
      botao.textContent = 'Atualizar';
      botao.addEventListener('click', async function () {
        if (typeof c.onAtualizar !== 'function') return;
        botao.disabled = true;
        botao.textContent = 'Atualizando…';
        erro.textContent = '';
        try {
          await c.onAtualizar();
        } catch (e) {
          console.error(e);
          erro.textContent = 'Não foi possível atualizar. Tente de novo.';
        } finally {
          botao.disabled = false;
          botao.textContent = 'Atualizar';
        }
      });
      dir.appendChild(botao);
    }

    header.appendChild(dir);
    return header;
  }

  S.headerPainel = headerPainel;
})(window.Soberano = window.Soberano || {});
