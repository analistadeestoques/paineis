/* ==========================================================================
   Tela do administrador: os relatórios do portal.
   Acrescentar, renomear, mudar a casa, trocar a cor, mudar a ordem,
   esconder e excluir. Requer: config-portal.js, portal-banco.js.

   Nada aqui é proteção: quem protege é o banco (23-portal.sql e
   33-relatorios-editaveis.sql). Se esta página fosse burlada, as regras
   continuariam recusando. Isto é só a tela.

   ESCONDER x EXCLUIR, a decisão que manda nesta tela:
   - Esconder põe `situacao = 'inativo'`. O cartão some para todo mundo, as
     liberações ficam guardadas, e volta com um clique. É o caminho do dia a
     dia, para painel que não se usa mais mas pode voltar.
   - Excluir apaga a linha, e o `on delete cascade` leva junto as liberações
     e os números. É para painel que deixou de existir.
   ========================================================================== */
(function (S) {
  'use strict';
  var P = S.Portal;
  var $ = function (id) { return document.getElementById(id); };

  var rels = [], contagem = {}, aberto = null, novo = null;

  function recado(t) { var e = $('erro'); e.textContent = t || ''; e.hidden = !t; }
  function certo(t) {
    var e = $('ok'); e.textContent = t || ''; e.hidden = !t;
    if (t) setTimeout(function () { e.hidden = true; }, 6000);
  }
  function escapar(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* As mesmas duas letras do cartão do portal (portal.js). A primeira
     palavra nunca é pulada, mesmo sendo miúda: sem isso "À la carte"
     virava "LC". */
  var MIUDAS = ['de', 'da', 'do', 'das', 'dos', 'e', 'a', 'à', 'o', 'no', 'na', 'em', 'por'];
  function iniciais(nome) {
    var todas = String(nome || '').replace(/[^0-9A-Za-zÀ-ÿ ]/g, ' ').split(/\s+/).filter(Boolean);
    if (!todas.length) return '•';
    var p = [todas[0]].concat(todas.slice(1).filter(function (x) {
      return MIUDAS.indexOf(x.toLowerCase()) < 0;
    }));
    return (p[0].charAt(0) + (p[1] ? p[1].charAt(0) : '')).toUpperCase();
  }

  /* O endereço da pasta: mesma trava do banco (33-relatorios-editaveis.sql).
     Conferir aqui também é só gentileza — dá recado em português em vez do
     erro cru do Postgres. */
  var CHAVE_OK = /^[a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)+$/;

  /* ------------------------------------------------------- carregar tudo */
  async function carregar() {
    recado('');
    var ligacoes;
    try {
      /* O administrador vê também os escondidos, pela policy nova. */
      rels = await P.pedir('/rest/v1/relatorios?select=id,chave,nome,secao,cor,ordem,situacao&order=ordem.asc,id.asc') || [];
      ligacoes = await P.pedir('/rest/v1/usuario_relatorios?select=relatorio_id') || [];
    } catch (e) {
      if (e.semPasse) { location.href = './'; return; }
      recado(e.message); return;
    }
    contagem = {};
    ligacoes.forEach(function (l) {
      contagem[l.relatorio_id] = (contagem[l.relatorio_id] || 0) + 1;
    });
    desenhar();
    if (aberto) {
      var ainda = rels.filter(function (r) { return r.id === aberto.id; })[0];
      if (ainda) abrir(ainda); else fechar();
    }
  }

  function desenhar() {
    var dentro = rels.filter(function (r) { return r.situacao === 'ativo'; }).length;
    var fora = rels.length - dentro;
    $('conta').textContent = dentro === 1 ? 'Um relatório no portal' : dentro + ' relatórios no portal';
    $('conta-fora').textContent = fora ? '· ' + fora + (fora === 1 ? ' escondido' : ' escondidos') : '';
    $('sem-relatorios').hidden = rels.length > 0;

    /* As casas que já existem viram sugestão no campo, para o administrador
       não inventar "Shangrila" sem acento ao lado de "Shangrilá". */
    var casas = [];
    rels.forEach(function (r) { if (r.secao && casas.indexOf(r.secao) < 0) casas.push(r.secao); });
    var lista = $('casas-conhecidas');
    lista.textContent = '';
    casas.forEach(function (c) {
      var o = document.createElement('option');
      o.value = c;
      lista.appendChild(o);
    });

    var corpo = $('lista');
    corpo.textContent = '';
    rels.forEach(function (r, i) {
      var n = contagem[r.id] || 0;
      var tr = document.createElement('tr');
      tr.className = (r.situacao === 'inativo' ? 'escondido ' : '') + (aberto && aberto.id === r.id ? 'sel' : '');
      tr.innerHTML =
        '<td class="col-selo"><span class="selo-rel" aria-hidden="true" style="--marca-cor:' + escapar(r.cor) + '">' +
          escapar(iniciais(r.nome)) + '</span></td>' +
        '<td>' + escapar(r.nome) +
          (r.situacao === 'inativo' ? '<span class="fora-rotulo">escondido</span>' : '') +
          '<span class="chave-rel">' + escapar(r.chave) + '</span></td>' +
        '<td>' + escapar(r.secao) + '</td>' +
        '<td>' + (n ? n + (n === 1 ? ' pessoa' : ' pessoas') : '—') + '</td>' +
        '<td>' + (r.situacao === 'ativo'
                   ? '<span class="selo ativo">aparece</span>'
                   : '<span class="selo fora">escondido</span>') + '</td>' +
        '<td class="col-ordem">' +
          '<button type="button" class="seta" data-sobe="' + i + '" title="Subir" aria-label="Subir ' + escapar(r.nome) + '"' + (i === 0 ? ' disabled' : '') + '>↑</button> ' +
          '<button type="button" class="seta" data-desce="' + i + '" title="Descer" aria-label="Descer ' + escapar(r.nome) + '"' + (i === rels.length - 1 ? ' disabled' : '') + '>↓</button>' +
        '</td>';
      tr.addEventListener('click', function (ev) {
        if (ev.target.closest('.seta')) return;   /* a seta não abre a linha */
        abrir(r);
        /* O quadro fica embaixo da lista: sem rolar até ele, parecia que o
           clique não fazia nada (29/12/2026). */
        $('quadro').scrollIntoView({ block: 'end' });
      });
      corpo.appendChild(tr);
    });

    corpo.querySelectorAll('[data-sobe]').forEach(function (b) {
      b.addEventListener('click', function () { mover(Number(b.dataset.sobe), -1, b); });
    });
    corpo.querySelectorAll('[data-desce]').forEach(function (b) {
      b.addEventListener('click', function () { mover(Number(b.dataset.desce), 1, b); });
    });
  }

  /* ---------------------------------------------------------- a ordem */
  /* Subir e descer salva na hora: sem botão de confirmar, para ninguém ficar
     na dúvida se precisa clicar em Salvar depois.
     Depois da troca, a lista inteira é renumerada 10, 20, 30… e só as linhas
     cujo número mudou vão para o banco. Renumerar evita o empate de `ordem`
     que deixaria a lista em ordem imprevisível. */
  async function mover(i, passo, botao) {
    var j = i + passo;
    if (j < 0 || j >= rels.length) return;
    var movido = rels[i];
    var t = rels[i]; rels[i] = rels[j]; rels[j] = t;

    var mudaram = [];
    rels.forEach(function (r, k) {
      var nova = (k + 1) * 10;
      if (r.ordem !== nova) { r.ordem = nova; mudaram.push(r); }
    });
    desenhar();

    recado(''); certo('');
    botao.disabled = true;
    try {
      for (var m = 0; m < mudaram.length; m++) {
        await P.pedir('/rest/v1/relatorios?id=eq.' + mudaram[m].id, {
          method: 'PATCH', headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ ordem: mudaram[m].ordem })
        });
      }
      certo('Ordem salva. ' + movido.nome + ' agora é o ' + (j + 1) + 'º da lista.');
    } catch (e) {
      if (e.semPasse) { location.href = './'; return; }
      recado('Não deu para salvar a ordem: ' + e.message);
      await carregar();   /* volta ao que o banco realmente tem */
    }
  }

  /* -------------------------------------------------- abrir um relatório */
  function abrir(r) {
    aberto = r;
    novo = r.id ? null : r;
    var n = contagem[r.id] || 0;
    $('quadro').hidden = false;
    $('quadro-titulo').textContent = r.nome || 'Relatório novo';
    $('f-nome').value = r.nome || '';
    $('f-secao').value = r.secao || '';
    $('f-cor').value = r.cor || '#15294A';
    $('f-chave').value = r.chave || '';
    $('b-esconder').textContent = r.situacao === 'ativo' ? 'Esconder do portal' : 'Mostrar no portal';
    $('b-esconder').hidden = !r.id;
    $('b-excluir').hidden = !r.id;
    $('quem-ve').innerHTML = r.id
      ? (n ? '<b>' + n + (n === 1 ? ' pessoa vê' : ' pessoas veem') + '</b> este relatório hoje.'
           : '<b>Ninguém vê</b> este relatório hoje.')
      : 'Ele nasce <b>escondido</b>. Depois de salvar, use “Mostrar no portal” e libere as pessoas em “Quem vê o quê”.';

    /* O endereço só se escreve na hora de criar: depois ele é o nome da
       pasta que já está publicada, e mudar aqui quebraria o cartão. */
    var campo = $('campo-chave');
    $('f-chave').readOnly = !!r.id;
    campo.classList.toggle('travado', !!r.id);
    $('f-chave').placeholder = r.id ? '' : 'por exemplo: shangrila/ruptura';
    $('nota-chave').textContent = r.id
      ? 'O endereço não se troca aqui: ele é o nome da pasta do painel. Mudar sem mudar a pasta quebraria o cartão.'
      : 'O nome da pasta do painel, como está publicada. Só letras minúsculas, números e hífen, com uma barra no meio.';
    desenhar();
  }

  function fechar() { aberto = null; novo = null; $('quadro').hidden = true; desenhar(); }

  /* O botão vira "Salvando…" e volta ao que era no fim. CUIDADO: a tarefa
     pode ter mudado o rótulo de propósito (o "Esconder do portal" vira
     "Mostrar no portal" depois de esconder). Por isso só devolvemos o texto
     antigo se ninguém o trocou no caminho — senão o rótulo certo seria
     apagado e o botão ficaria mentindo. */
  async function comBotao(botao, textoOcupado, tarefa) {
    recado(''); certo('');
    var antes = botao.textContent;
    botao.disabled = true; botao.textContent = textoOcupado;
    try { await tarefa(); }
    catch (e) {
      if (e.semPasse) { location.href = './'; return; }
      recado(e.message);
    }
    finally {
      botao.disabled = false;
      if (botao.textContent === textoOcupado) botao.textContent = antes;
    }
  }

  /* ------------------------------------------------------------- salvar */
  $('b-salvar').addEventListener('click', function () {
    if (!aberto) return;
    var r = aberto;
    var nome = $('f-nome').value.trim();
    var secao = $('f-secao').value.trim();
    var cor = $('f-cor').value;
    var chave = $('f-chave').value.trim().toLowerCase();

    if (!nome) { recado('Escreva o nome que aparece no cartão.'); return; }
    if (!secao) { recado('Escreva a propriedade: Portal Beach, Shangrilá, Motéis…'); return; }
    if (!r.id) {
      if (!CHAVE_OK.test(chave)) {
        recado('O endereço da pasta não parece certo. Escreva como "shangrila/ruptura": ' +
               'só letras minúsculas, números e hífen, com uma barra no meio.');
        return;
      }
      if (rels.some(function (x) { return x.id && x.chave === chave; })) {
        recado('Já existe um relatório com esse endereço.'); return;
      }
    }

    comBotao(this, 'Salvando…', async function () {
      if (r.id) {
        await P.pedir('/rest/v1/relatorios?id=eq.' + r.id, {
          method: 'PATCH', headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ nome: nome, secao: secao, cor: cor })
        });
        await carregar();
        certo('Pronto. O cartão de ' + nome + ' foi atualizado para todo mundo.');
      } else {
        /* Nasce escondido e no fim da lista, para não aparecer sem querer
           na tela das pessoas antes de o painel estar publicado. */
        var fim = rels.reduce(function (m, x) { return Math.max(m, x.ordem || 0); }, 0) + 10;
        var criado = await P.pedir('/rest/v1/relatorios', {
          method: 'POST', headers: { Prefer: 'return=representation' },
          body: JSON.stringify({ chave: chave, nome: nome, secao: secao, cor: cor,
                                 ordem: fim, situacao: 'inativo' })
        });
        aberto = (criado && criado[0]) || null;
        await carregar();
        certo('“' + nome + '” foi criado, escondido. Confira que a pasta ' + chave +
              ' está publicada, clique em “Mostrar no portal” e libere as pessoas em “Quem vê o quê”.');
      }
    });
  });

  /* ---------------------------------------------------- esconder / mostrar */
  $('b-esconder').addEventListener('click', function () {
    if (!aberto || !aberto.id) return;
    var r = aberto, escondendo = r.situacao === 'ativo';
    comBotao(this, 'Salvando…', async function () {
      await P.pedir('/rest/v1/relatorios?id=eq.' + r.id, {
        method: 'PATCH', headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ situacao: escondendo ? 'inativo' : 'ativo' })
      });
      r.situacao = escondendo ? 'inativo' : 'ativo';
      await carregar();
      certo(escondendo
        ? r.nome + ' foi escondido. Ninguém vê mais o cartão, e quem estava liberado continua guardado.'
        : r.nome + ' voltou a aparecer para quem está liberado.');
    });
  });

  /* ------------------------------------------------------------ excluir */
  $('b-excluir').addEventListener('click', function () {
    if (!aberto || !aberto.id) return;
    var r = aberto, n = contagem[r.id] || 0;
    var texto = 'Excluir "' + r.nome + '" do portal?\n\n' +
      (n ? n + (n === 1 ? ' pessoa perde' : ' pessoas perdem') + ' o acesso a ele. ' : '') +
      'Isto não tem volta: as liberações somem junto.\n\n' +
      'Se é só para tirar da tela por enquanto, use "Esconder do portal" — ' +
      'o relatório some para todo mundo e volta com um clique.';
    if (!window.confirm(texto)) return;
    comBotao(this, 'Excluindo…', async function () {
      await P.pedir('/rest/v1/relatorios?id=eq.' + r.id, { method: 'DELETE' });
      fechar();
      await carregar();
      certo(r.nome + ' foi excluído do portal.');
    });
  });

  /* --------------------------------------------------------- acrescentar */
  $('b-novo').addEventListener('click', function () {
    abrir({ id: null, chave: '', nome: '', secao: '', cor: '#15294A', situacao: 'inativo' });
    $('f-nome').focus();
  });

  $('b-sair').addEventListener('click', function () { P.sair(); location.href = './'; });

  /* ------------------------------------------------------------ começar */
  (async function () {
    if (!P.passe()) { location.href = './'; return; }
    var eu;
    try { eu = await P.meuCadastro(); } catch (e) { location.href = './'; return; }
    if (!eu || !eu.admin || eu.situacao !== 'ativo') { location.href = './'; return; }
    $('nome-admin').textContent = eu.nome;
    P.pedir('/rest/v1/portal_sugestoes?select=id&situacao=eq.nova').then(function (l) {
      $('conta-novas').textContent = (l || []).length; $('conta-novas').hidden = !(l || []).length;
    }).catch(function () { /* o número é só um aviso */ });
    await carregar();
  }());
}(window.Soberano = window.Soberano || {}));
