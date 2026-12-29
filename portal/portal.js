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

  /* --------------------------- favoritos e o último aberto (24/12/2026) ---
     Ficam no navegador de quem olha, nunca no banco: são preferência de uma
     pessoa, não dado da rede. Se o navegador recusar o localStorage (janela
     anônima, aparelho restrito), tudo continua funcionando — a pessoa só
     não guarda favorito, e a lista fica como era antes. */
  var KFAV = 'portal-soberano-favoritos', KULT = 'portal-soberano-ultimo';
  /* Posto pela desenharLista; a estrela chama para a tela se refazer. */
  var redesenhar = null;

  function guardado(chave, padrao) {
    try { var v = localStorage.getItem(chave); return v === null ? padrao : JSON.parse(v); }
    catch (e) { return padrao; }
  }
  function guardar(chave, valor) {
    try { localStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* sem drama */ }
  }
  function favoritos() {
    var f = guardado(KFAV, []);
    return Array.isArray(f) ? f : [];
  }
  function ehFavorito(chave) { return favoritos().indexOf(chave) >= 0; }

  function cartao(r, mostrarCasa, comEstrela, ultimo) {
    var a = document.createElement('a');
    a.className = 'cartao' + (r.chave === ultimo ? ' ultimo' : '');
    a.href = '../' + r.chave + '/';
    a.style.setProperty('--marca-cor', r.cor);
    /* Abrir um relatório é o que grava o "você estava em". Gravado antes de
       a página sair, para o valor não se perder na troca. */
    a.addEventListener('click', function () { guardar(KULT, r.chave); });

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

    /* A estrela não vai no cartão de "você estava em": lá ele aparece
       sozinho, fora da grade, e favoritar dali o faria pular de lugar
       debaixo do dedo de quem clicou. */
    if (comEstrela) {
      var fav = ehFavorito(r.chave);
      var e = document.createElement('button');
      e.type = 'button';
      e.className = 'cartao-estrela';
      e.setAttribute('aria-pressed', String(fav));
      e.setAttribute('aria-label', (fav ? 'Tirar ' : 'Pôr ') + r.nome + ' nos favoritos');
      e.title = fav ? 'Tirar dos favoritos' : 'Pôr nos favoritos';
      e.textContent = fav ? '★' : '☆';
      e.addEventListener('click', function (ev) {
        /* O cartão inteiro é um link: sem segurar o clique aqui, favoritar
           abriria o relatório junto. */
        ev.preventDefault();
        ev.stopPropagation();
        var lista = favoritos(), i = lista.indexOf(r.chave);
        if (i >= 0) lista.splice(i, 1); else lista.push(r.chave);
        guardar(KFAV, lista);
        if (redesenhar) redesenhar();
      });
      a.appendChild(e);
    }
    return a;
  }

  function desenharLista(relatorios, nomePessoa) {
    var casas = [];
    relatorios.forEach(function (r) { if (casas.indexOf(r.secao) < 0) casas.push(r.secao); });
    var umaSo = casas.length === 1;

    var primeiro = (nomePessoa || '').trim().split(/\s+/)[0] || '';
    $('titulo-lista').textContent = primeiro ? saudacao() + ', ' + primeiro : 'Relatórios';

    var grade = $('grade'), gradeFav = $('grade-favoritos');
    var casaAgora = null;

    function desenhar(casa) {
      casaAgora = casa;
      var mostrarCasa = !casa && !umaSo;
      var visiveis = relatorios.filter(function (r) { return !casa || r.secao === casa; });
      var n = visiveis.length;

      var favs = visiveis.filter(function (r) { return ehFavorito(r.chave); });

      /* "Você estava em": só se houver um último, ele estiver na lista
         filtrada e não for favorito — senão apareceria duas vezes na tela. */
      var ult = guardado(KULT, null);
      var oUltimo = visiveis.filter(function (r) {
        return r.chave === ult && !ehFavorito(r.chave);
      })[0];

      /* O que subiu para cima sai da grade de baixo: nenhum relatório
         aparece duas vezes na mesma tela. */
      var resto = visiveis.filter(function (r) {
        return !ehFavorito(r.chave) && (!oUltimo || r.chave !== oUltimo.chave);
      });

      $('retomar').hidden = !oUltimo;
      $('retomar-cartao').textContent = '';
      if (oUltimo) $('retomar-cartao').appendChild(cartao(oUltimo, mostrarCasa, false, ult));

      /* Sem nenhum favorito, os dois títulos somem e a tela fica exatamente
         como era antes de 24/12/2026. */
      $('titulo-favoritos').hidden = !favs.length;
      $('titulo-resto').hidden = !favs.length;

      gradeFav.textContent = '';
      favs.forEach(function (r) { gradeFav.appendChild(cartao(r, mostrarCasa, true, ult)); });
      grade.textContent = '';
      resto.forEach(function (r) { grade.appendChild(cartao(r, mostrarCasa, true, ult)); });

      /* A frase de baixo acompanha o filtro: ela diz o que está na tela. */
      var quantos = n === 1 ? 'Um relatório liberado' : n + ' relatórios liberados';
      var onde = casa || (umaSo ? casas[0] : '');
      /* Nome da casa na frente, sem artigo: serve para "Shangrilá",
         "Portal Beach" e "Motéis" sem o/a/os/as errado. */
      $('sub-lista').textContent = onde
        ? onde + ' — ' + quantos + ' para você.'
        : quantos + ' para você, em ' + casas.length + ' propriedades.';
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

    /* A estrela chama isto para a tela se refazer, mantendo o filtro de casa
       que estiver escolhido. */
    redesenhar = function () { desenhar(casaAgora); };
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
  else if (doLink && doLink.tipo === 'vencido') {
    mostrar('entrar');
    recado('erro-entrar', 'Esse link já venceu ou foi trocado por um mais novo. Abra o último e-mail que chegou ou peça outro em "Esqueci minha senha".');
  } else abrir();
}(window.Soberano = window.Soberano || {}));
