/* ==========================================================================
   Soberano.secao / Soberano.secaoExpansivel / Soberano.tabelaExpansivel

   - secao: bloco sempre aberto (título + "?" + conteúdo).
   - secaoExpansivel: bloco atrás de seta. FECHADO por padrão; só abre se o
     usuário clicar. Use para tabelas e listas longas.
   - tabelaExpansivel: secaoExpansivel já com uma tabela formatada dentro.
   Requer: formatacao.js, ajuda.js, cartao-resumo.js (formatação de valores)

   Uso:
     Soberano.tabelaExpansivel({
       titulo: 'Saldo por produto',
       ajuda: 'Saldo = sobras − faltas, em R$.',
       colunas: [
         { id: 'produto', rotulo: 'Produto' },
         { id: 'qtd',     rotulo: 'Qtd',   formato: 'numero' },
         { id: 'saldo',   rotulo: 'Saldo', formato: 'moeda', sinal: true }
       ],
       linhas: [{ grupo: 'Bebidas', produto: 'Água', qtd: 3, saldo: -12 }, ...],
       agruparPor: 'grupo',             // opcional: linha de título por grupo
       rodape: { produto: 'Total', saldo: -40 },  // opcional
       aberta: false                    // padrão: fechada
     });
   ========================================================================== */
(function (S) {
  'use strict';

  function cabecalho(titulo, ajuda) {
    var h2 = document.createElement('h2');
    h2.textContent = titulo || '';
    return { h2: h2, ajuda: ajuda ? S.ajuda(ajuda) : null };
  }

  function secao(cfg) {
    var c = cfg || {};
    var box = document.createElement('section');
    box.className = 'sb-secao';
    var cab = document.createElement('div');
    cab.className = 'sb-secao-cabeca';
    var h = cabecalho(c.titulo, c.ajuda);
    cab.appendChild(h.h2);
    if (h.ajuda) cab.appendChild(h.ajuda);
    var corpo = document.createElement('div');
    corpo.className = 'sb-secao-corpo';
    if (c.conteudo) corpo.appendChild(c.conteudo);
    box.appendChild(cab);
    box.appendChild(corpo);
    box.corpo = corpo;
    return box;
  }

  var contador = 0;

  function secaoExpansivel(cfg) {
    var c = cfg || {};
    var box = document.createElement('section');
    box.className = 'sb-secao';
    var cab = document.createElement('div');
    cab.className = 'sb-secao-cabeca';

    var id = 'sb-exp-' + (++contador);
    var botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'sb-expansivel-cabeca';
    botao.setAttribute('aria-controls', id);
    var seta = document.createElement('span');
    seta.className = 'sb-seta';
    seta.setAttribute('aria-hidden', 'true');
    var h = cabecalho(c.titulo, c.ajuda);
    botao.appendChild(seta);
    botao.appendChild(h.h2);
    cab.appendChild(botao);
    if (h.ajuda) cab.appendChild(h.ajuda);

    var corpo = document.createElement('div');
    corpo.className = 'sb-secao-corpo';
    corpo.id = id;
    if (c.conteudo) corpo.appendChild(c.conteudo);

    function definir(aberta) {
      corpo.hidden = !aberta;
      botao.setAttribute('aria-expanded', aberta ? 'true' : 'false');
    }
    definir(!!c.aberta);
    botao.addEventListener('click', function () { definir(corpo.hidden); });

    box.appendChild(cab);
    box.appendChild(corpo);
    box.corpo = corpo;
    box.abrir = function () { definir(true); };
    box.fechar = function () { definir(false); };
    return box;
  }

  function alinhamento(col) {
    if (col.alinhar === 'direita') return 'sb-dir';
    if (col.alinhar === 'centro') return 'sb-centro';
    if (col.alinhar === 'esquerda') return '';
    return col.formato ? 'sb-dir' : ''; // números à direita por padrão
  }

  function celula(tag, col, valor) {
    var td = document.createElement(tag);
    var classes = [alinhamento(col)];
    if (col.formato) {
      td.textContent = (valor === undefined || valor === null || valor === '') ? '' : S._formatarValor(valor, col.formato);
      if (col.sinal && typeof valor === 'number') {
        if (valor < 0) classes.push('sb-neg');
        else if (valor > 0) classes.push('sb-pos');
      }
    } else {
      td.textContent = valor == null ? '' : String(valor);
    }
    td.className = classes.filter(Boolean).join(' ');
    return td;
  }

  function tabela(cfg) {
    var c = cfg || {};
    var cols = c.colunas || [];
    var t = document.createElement('table');
    t.className = 'sb-tabela';

    var thead = document.createElement('thead');
    // Cabeçalho em dois níveis (opcional): grupoColunas: [{ rotulo: '', span: 2 }, { rotulo: 'Almoxarifado', span: 2 }, ...]
    if (c.grupoColunas) {
      var trg0 = document.createElement('tr');
      trg0.className = 'sb-cab-grupo';
      c.grupoColunas.forEach(function (gc) {
        var thg = document.createElement('th');
        thg.textContent = gc.rotulo || '';
        thg.colSpan = gc.span || 1;
        thg.className = 'sb-centro' + (gc.rotulo ? ' sb-cab-bloco' : '');
        trg0.appendChild(thg);
      });
      thead.appendChild(trg0);
    }
    var trh = document.createElement('tr');
    cols.forEach(function (col) {
      var th = document.createElement('th');
      th.textContent = col.rotulo || '';
      th.className = alinhamento(col);
      th.scope = 'col';
      trh.appendChild(th);
    });
    thead.appendChild(trh);
    t.appendChild(thead);

    var tbody = document.createElement('tbody');
    var grupoAtual;
    (c.linhas || []).forEach(function (linha) {
      if (c.agruparPor && linha[c.agruparPor] !== grupoAtual) {
        grupoAtual = linha[c.agruparPor];
        var trg = document.createElement('tr');
        trg.className = 'sb-grupo';
        var tdg = document.createElement('td');
        tdg.colSpan = cols.length;
        tdg.textContent = grupoAtual == null ? '' : String(grupoAtual);
        trg.appendChild(tdg);
        tbody.appendChild(trg);
      }
      var tr = document.createElement('tr');
      cols.forEach(function (col) { tr.appendChild(celula('td', col, linha[col.id])); });
      tbody.appendChild(tr);
    });
    t.appendChild(tbody);

    if (c.rodape) {
      var tfoot = document.createElement('tfoot');
      var trf = document.createElement('tr');
      cols.forEach(function (col) { trf.appendChild(celula('td', col, c.rodape[col.id])); });
      tfoot.appendChild(trf);
      t.appendChild(tfoot);
    }
    return t;
  }

  function tabelaExpansivel(cfg) {
    var c = cfg || {};
    return secaoExpansivel({ titulo: c.titulo, ajuda: c.ajuda, aberta: c.aberta, conteudo: tabela(c) });
  }

  S.secao = secao;
  S.secaoExpansivel = secaoExpansivel;
  S.tabela = tabela;
  S.tabelaExpansivel = tabelaExpansivel;
})(window.Soberano = window.Soberano || {});
