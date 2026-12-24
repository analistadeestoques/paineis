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
    ['entrar', 'criar', 'esqueci', 'enviado', 'confirmar', 'nova-senha', 'trocar', 'espera', 'lista'].forEach(function (t) {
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

  /* Saudação pela hora do computador de quem está olhando. */
  function saudacao() {
    var h = new Date().getHours();
    if (h < 12) return 'Bom dia';
    if (h < 18) return 'Boa tarde';
    return 'Boa noite';
  }

  /* Duas letras para o selo colorido do cartão: as iniciais das duas
     primeiras palavras que contam. "Vendas do Bar da Piscina" vira VB.
     A PRIMEIRA palavra nunca é pulada, mesmo sendo miúda (consertado em
     24/12/2026): antes "À la carte" virava "LC", porque o "À" caía na lista
     das miúdas e sumia. Agora vira "AL".
     Mesma regra em relatorios.js, na tela do administrador. */
  var MIUDAS = ['de', 'da', 'do', 'das', 'dos', 'e', 'a', 'à', 'o', 'no', 'na', 'em', 'por'];
  function iniciais(nome) {
    var todas = String(nome || '').replace(/[^0-9A-Za-zÀ-ÿ ]/g, ' ').split(/\s+/).filter(Boolean);
    if (!todas.length) return '•';
    var partes = [todas[0]].concat(todas.slice(1).filter(function (p) {
      return MIUDAS.indexOf(p.toLowerCase()) < 0;
    }));
    return (partes[0].charAt(0) + (partes[1] ? partes[1].charAt(0) : '')).toUpperCase();
  }

  function cartao(r, mostrarCasa) {
    var a = document.createElement('a');
    a.className = 'cartao';
    a.href = '../' + r.chave + '/';
    a.style.setProperty('--marca-cor', r.cor);

    var selo = document.createElement('span');
    selo.className = 'cartao-selo';
    selo.setAttribute('aria-hidden', 'true');
    selo.textContent = iniciais(r.nome);

    var texto = document.createElement('span');
    var nome = document.createElement('span');
    nome.className = 'cartao-nome';
    nome.textContent = r.nome;
    texto.appendChild(nome);
    /* A casa só aparece quando a lista mistura casas; filtrada numa casa só,
       repetir o nome dela em todo cartão é ruído. */
    if (mostrarCasa) {
      var casa = document.createElement('span');
      casa.className = 'cartao-casa';
      casa.textContent = r.secao;
      texto.appendChild(casa);
    }

    a.appendChild(selo);
    a.appendChild(texto);
    return a;
  }

  function desenharLista(relatorios, nomePessoa) {
    var casas = [];
    relatorios.forEach(function (r) { if (casas.indexOf(r.secao) < 0) casas.push(r.secao); });
    var umaSo = casas.length === 1;

    var primeiro = (nomePessoa || '').trim().split(/\s+/)[0] || '';
    $('titulo-lista').textContent = primeiro ? saudacao() + ', ' + primeiro : 'Relatórios';

    var grade = $('grade');
    function desenhar(casa) {
      grade.textContent = '';
      var n = 0;
      relatorios.forEach(function (r) {
        if (casa && r.secao !== casa) return;
        grade.appendChild(cartao(r, !casa && !umaSo));
        n += 1;
      });
      /* A frase de baixo acompanha o filtro: ela diz o que está na tela. */
      var quantos = n === 1 ? 'Um relatório liberado' : n + ' relatórios liberados';
      var onde = casa || (umaSo ? casas[0] : '');
      /* Nome da casa na frente, sem artigo: serve para "Shangrilá",
         "Portal Beach" e "Motéis" sem o/a/os/as errado. */
      $('sub-lista').textContent = onde
        ? onde + ' — ' + quantos + ' para você.'
        : quantos + ' para você, em ' + casas.length + ' casas da rede.';
    }

    /* A lateral vira filtro. Com uma casa só não há o que filtrar. */
    var nav = $('casas');
    nav.textContent = '';
    if (!umaSo) {
      ['Tudo'].concat(casas).forEach(function (rotulo, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = rotulo;
        b.setAttribute('aria-current', i === 0 ? 'true' : 'false');
        b.addEventListener('click', function () {
          nav.querySelectorAll('button').forEach(function (o) {
            o.setAttribute('aria-current', String(o === b));
          });
          desenhar(i === 0 ? null : rotulo);
        });
        nav.appendChild(b);
      });
    }

    desenhar(null);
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
      desenharLista(rels, nome);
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
      recado('erro-esqueci', ''); recado('erro-trocar', '');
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

  /* Esqueci minha senha: pede o e-mail e manda o link. A tela seguinte é a
     mesma dê o e-mail certo ou errado, de propósito (ver portal-banco.js). */
  $('form-esqueci').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    recado('erro-esqueci', '');
    var botao = $('b-esqueci');
    ocupado(botao, true, 'Mandando…');
    try {
      var r = await P.pedirNovaSenha($('q-email').value);
      $('email-enviado').textContent = r.email;
      mostrar('enviado');
    } catch (e) {
      recado('erro-esqueci', e.message);
    } finally { ocupado(botao, false); }
  });

  /* Trocar a senha estando dentro. Volta para a lista com a senha nova já
     valendo — o passe foi refeito lá dentro, então ninguém é posto para fora. */
  $('form-trocar').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    recado('erro-trocar', '');
    if ($('t-senha').value !== $('t-senha2').value) { recado('erro-trocar', 'As duas senhas novas não são iguais.'); return; }
    var botao = $('b-trocar');
    ocupado(botao, true, 'Salvando…');
    try {
      await P.trocarMinhaSenha($('t-atual').value, $('t-senha').value);
      $('t-atual').value = ''; $('t-senha').value = ''; $('t-senha2').value = '';
      await abrir();
    } catch (e) {
      if (e.semPasse) { mostrar('entrar'); recado('erro-entrar', e.message); return; }
      recado('erro-trocar', e.message);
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
      recado('erro-nova', e.semPasse ? 'Esse link já venceu. Peça outro em "Esqueci minha senha", na tela de entrada.' : e.message);
    } finally { ocupado(botao, false); }
  });

  /* Quem chega pelo link do e-mail cai aqui antes de tudo. */
  var doLink = P.passeDoLink();
  if (doLink && doLink.tipo === 'recovery') mostrar('nova-senha');
  else abrir();
}(window.Soberano = window.Soberano || {}));
