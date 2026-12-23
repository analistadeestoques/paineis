/* ==========================================================================
   Portal de relatórios — as telas.
   Requer: config-portal.js, portal-banco.js (Soberano.Portal).

   Regra que vale a página inteira: nada é desenhado antes de o banco dizer
   o que esta pessoa pode ver. Lista vazia = "aguardando liberação".
   ========================================================================== */
(function (S) {
  'use strict';
  var P = S.Portal;
  var $ = function (id) { return document.getElementById(id); };

  function mostrar(nome) {
    ['entrar', 'criar', 'confirmar', 'nova-senha', 'espera', 'lista'].forEach(function (t) {
      $('tela-' + t).hidden = (t !== nome);
    });
    window.scrollTo(0, 0);
  }

  function recado(id, texto) {
    var el = $(id);
    el.textContent = texto || '';
    el.hidden = !texto;
  }

  function ocupado(botao, sim, textoOcupado) {
    botao.disabled = sim;
    if (sim) { botao.dataset.antes = botao.textContent; botao.textContent = textoOcupado; }
    else if (botao.dataset.antes) { botao.textContent = botao.dataset.antes; }
  }

  /* ------------------------------------------------------------ a lista */
  function desenharSecoes(relatorios) {
    var alvo = $('secoes');
    alvo.textContent = '';
    var secoes = [];
    relatorios.forEach(function (r) {
      var s = secoes.filter(function (x) { return x.nome === r.secao; })[0];
      if (!s) { s = { nome: r.secao, itens: [] }; secoes.push(s); }
      s.itens.push(r);
    });

    /* Uma seção só: o título já diz de quem é, e a palavra "seções" some. */
    var umaSo = secoes.length === 1;
    $('titulo-lista').textContent = umaSo ? 'Relatórios do ' + secoes[0].nome : 'Relatórios';

    secoes.forEach(function (s) {
      var bloco = document.createElement('div');
      bloco.className = 'secao';
      if (!umaSo) {
        var h2 = document.createElement('h2');
        h2.className = 'secao-titulo';
        h2.textContent = s.nome;
        bloco.appendChild(h2);
      }
      var grade = document.createElement('div');
      grade.className = 'cartoes';
      s.itens.forEach(function (r) {
        var a = document.createElement('a');
        a.className = 'cartao';
        a.href = '../' + r.chave + '/';
        a.style.setProperty('--marca-cor', r.cor);
        var nome = document.createElement('span');
        nome.className = 'cartao-nome';
        nome.textContent = r.nome;
        a.appendChild(nome);
        grade.appendChild(a);
      });
      bloco.appendChild(grade);
      alvo.appendChild(bloco);
    });
  }

  /* Decide qual tela mostrar a partir do que o banco respondeu. */
  async function entrou(cadastro) {
    var nome = (cadastro && cadastro.nome) || '';
    $('nome-espera').textContent = nome;
    $('nome-lista').textContent = nome;

    if (!cadastro || cadastro.situacao !== 'ativo') { mostrar('espera'); return; }

    mostrar('lista');
    recado('erro-lista', '');
    $('b-admin').hidden = !cadastro.admin;
    try {
      var rels = await P.meusRelatorios();
      if (!rels.length) { mostrar('espera'); return; }
      desenharSecoes(rels);
    } catch (e) {
      if (e.semPasse) { mostrar('entrar'); recado('erro-entrar', e.message); return; }
      recado('erro-lista', e.message);
    }
  }

  /* Pessoa bloqueada ou excluída depois de ter entrado: o banco não devolve
     mais o cadastro dela, então ela volta para a porta. */
  async function abrir() {
    if (!P.passe()) { mostrar('entrar'); return; }
    try {
      var c = await P.meuCadastro();
      if (!c) { P.sair(); mostrar('entrar'); recado('erro-entrar', 'A sua sessão expirou. Entre de novo.'); return; }
      await entrou(c);
    } catch (e) {
      P.sair();
      mostrar('entrar');
      recado('erro-entrar', e.semRede ? e.message : 'A sua sessão expirou. Entre de novo.');
    }
  }

  /* ----------------------------------------------------------- eventos */
  document.querySelectorAll('[data-ir]').forEach(function (b) {
    b.addEventListener('click', function () {
      recado('erro-entrar', ''); recado('erro-criar', '');
      mostrar(b.dataset.ir);
    });
  });
  document.querySelectorAll('.sair').forEach(function (b) {
    b.addEventListener('click', function () { P.sair(); mostrar('entrar'); });
  });

  $('form-entrar').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    recado('erro-entrar', '');
    var botao = $('b-entrar');
    ocupado(botao, true, 'Entrando…');
    try {
      await P.entrar($('e-login').value, $('e-senha').value);
      $('e-senha').value = '';
      await abrir();
    } catch (e) {
      recado('erro-entrar', e.message);
    } finally { ocupado(botao, false); }
  });

  $('form-criar').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    recado('erro-criar', '');
    if ($('c-senha').value !== $('c-senha2').value) { recado('erro-criar', 'As duas senhas não são iguais.'); return; }
    var botao = $('b-criar');
    ocupado(botao, true, 'Criando…');
    try {
      var r = await P.criarAcesso($('c-nome').value, $('c-email').value, $('c-senha').value);
      $('c-senha').value = ''; $('c-senha2').value = '';
      if (r.entrou) { await abrir(); return; }
      /* Confirmação ligada: a pessoa precisa clicar no link do e-mail. */
      $('email-confirmar').textContent = r.email;
      mostrar('confirmar');
    } catch (e) {
      recado('erro-criar', e.message);
    } finally { ocupado(botao, false); }
  });

  $('form-nova-senha').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    recado('erro-nova', '');
    if ($('n-senha').value !== $('n-senha2').value) { recado('erro-nova', 'As duas senhas não são iguais.'); return; }
    var botao = $('b-nova');
    ocupado(botao, true, 'Salvando…');
    try {
      await P.trocarSenha($('n-senha').value);
      $('n-senha').value = ''; $('n-senha2').value = '';
      await abrir();
    } catch (e) {
      recado('erro-nova', e.semPasse ? 'Esse link já venceu. Peça outro ao Breno, do controle de estoques.' : e.message);
    } finally { ocupado(botao, false); }
  });

  /* Quem chega pelo link do e-mail cai aqui antes de tudo. */
  var doLink = P.passeDoLink();
  if (doLink && doLink.tipo === 'recovery') mostrar('nova-senha');
  else abrir();
}(window.Soberano = window.Soberano || {}));
