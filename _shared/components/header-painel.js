/* ==========================================================================
   Soberano.headerPainel: cabeçalho padrão de todos os painéis.
   Título limpo + "?" (opcional) à esquerda e botão "Atualizar" no topo à direita.
   Requer: ajuda.js

   Uso:
     const header = Soberano.headerPainel({
       titulo: 'Faltas PDVs — Portal Beach',
       ajuda: 'Texto explicando a metodologia (opcional)',
       onAtualizar: async () => { dados = await carregar(); desenhar(); },
       mostrarAtualizar: true,  // false só onde estiver documentado (ex.: Cancelamentos)
       mostrarVoltar: true      // false só se um painel não for do portal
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

    /* Voltar para a lista do portal (24/12/2026). Antes disto, quem abria um
       relatorio pelo portal ficava sem saida: so a seta do navegador trazia
       de volta, e no celular muita gente nao usa.
       So aparece para quem ENTROU PELO PORTAL. Quem abriu o painel pelo
       endereco direto, sem passe, nao teria para onde voltar — e o link
       levaria a uma tela de login que a pessoa nao pediu.
       O endereco e fixo porque todo painel mora dois niveis abaixo de
       dashboards/ (casa/painel/); o portal e dashboards/portal/. */
    /* Dentro do portal novo (num quadro) o menu ja esta ao lado. */
    if (window.self === window.top && c.mostrarVoltar !== false && S.Portal && S.Portal.passe && S.Portal.passe()) {
      var voltar = document.createElement('a');
      voltar.className = 'sb-voltar';
      voltar.href = '../../portal/';
      voltar.textContent = '← Relatórios';
      voltar.title = 'Voltar para a lista dos seus relatórios';
      esq.appendChild(voltar);
    }

    var h1 = document.createElement('h1');
    h1.textContent = c.titulo || '';
    esq.appendChild(h1);
    if (c.ajuda) esq.appendChild(S.ajuda(c.ajuda));
    header.appendChild(esq);

    var dir = document.createElement('div');
    dir.className = 'sb-header-acoes';
    /* De quando e o numero que esta na tela. Com a copia do banco (23/12/2026)
       o painel abre com o que foi lido de madrugada, e copia velha nunca pode
       passar por numero de agora. Lido ao vivo pelo botao, o carimbo some. */
    var quando = document.createElement('span');
    quando.className = 'sb-header-quando';
    quando.setAttribute('role', 'status');
    dir.appendChild(quando);
    window.addEventListener('soberano:lido', function (e) {
      quando.textContent = textoQuando((e.detail || {}).quando);
    });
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
        /* O Atualizar e o caminho do numero do minuto: so ele vai ao Google. */
        if (S.planilha && S.planilha.aoVivoUmaVez) S.planilha.aoVivoUmaVez();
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

  function doisDigitos(n) { return (n < 10 ? '0' : '') + n; }
  function textoQuando(quando) {
    if (!quando) return '';
    var d = new Date(quando);
    if (isNaN(d.getTime())) return '';
    return 'Atualizado em ' + doisDigitos(d.getDate()) + '/' + doisDigitos(d.getMonth() + 1) +
      ' às ' + doisDigitos(d.getHours()) + ':' + doisDigitos(d.getMinutes());
  }

  S.headerPainel = headerPainel;
})(window.Soberano = window.Soberano || {});
