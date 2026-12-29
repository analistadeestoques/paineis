/* ==========================================================================
   Portal de relatórios — as telas.
   Requer: config-portal.js, portal-banco.js (Soberano.Portal).

   Regra que vale a página inteira: nada é desenhado antes de o banco dizer
   o que esta pessoa pode ver. Lista vazia = "aguardando liberação".
   ========================================================================== */
(function (S) {
  'use strict';
  /* Um painel aberto dentro do portal que perde o passe manda para esta
     página, dentro do quadro. Aqui ela toma a janela inteira de volta. */
  if (window.self !== window.top) { window.top.location.href = location.href; return; }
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

  /* As iniciais da pessoa, para o círculo do menu. */
  function iniciais(nome) {
    var p = String(nome || '').trim().split(/\s+/).filter(Boolean);
    return p.length ? (p[0].charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '')).toUpperCase() : '•';
  }

  /* --------------------------- favoritos (24/12/2026) ---------------------
     Ficam no navegador de quem olha, nunca no banco: são preferência de uma
     pessoa, não dado da rede. Se o navegador recusar o localStorage (janela
     anônima, aparelho restrito), tudo continua funcionando — a pessoa só
     não guarda favorito, e a lista fica como era antes. */
  var KFAV = 'portal-soberano-favoritos';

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

  /* ------------------------------------------- menu, Início e relatório ---
     Desenho de 29/12/2026 (simulacao-moderno.html, opções B e C juntas):
     menu fixo à esquerda, cartões com prévia no Início e o relatório aberto
     ao lado, num quadro. O endereço guarda onde a pessoa está
     (#/casa/painel): atualizar a página e a seta de voltar funcionam. */
  var ICONES = {
    inicio: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4v-9Z"/>',
    barras: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
    balanca: '<path d="M12 3v18M4 8l8-5 8 5M5 8l-3 7a3.5 3.5 0 0 0 6 0L5 8ZM19 8l-3 7a3.5 3.5 0 0 0 6 0L19 8Z"/>',
    prato: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/>',
    picole: '<path d="M8 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM12 16v5M10 7v5M14 7v5"/>',
    cancelar: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3ZM9.5 8l5 5M14.5 8l-5 5"/>',
    taca: '<path d="M5 4h14l-7 8-7-8ZM12 12v8M8 20h8"/>'
  };
  /* Ícone e ilustração de cada relatório. São desenhos, para reconhecer de
     longe: não mostram dado nenhum. Relatório fora da lista usa barras. */
  var CARA = {
    'portal-beach/consumo-por-setor': ['barras', 'colunas'],
    'portal-beach/faltas-pdvs': ['balanca', 'calor'],
    'portal-beach/a-la-carte': ['prato', 'linha'],
    'portal-beach/vendas-di-pietra-paletitas': ['picole', 'pares'],
    'portal-beach/cancelamentos': ['cancelar', 'deitadas'],
    'portal-ab/vendas-bar-piscina': ['taca', 'colunas'],
    'shangrila/faltas-pdvs': ['balanca', 'calor'],
    'shangrila/vendas-consumos': ['barras', 'linha'],
    'moteis/faltas-pdv': ['balanca', 'roscas']
  };
  function cara(r) { return CARA[r.chave] || ['barras', 'colunas']; }
  function icone(nome) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + ICONES[nome] + '</svg>'; }

  function ilustracao(tipo) {
    var o = '';
    function r(x, y, w, h, op) { o += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3" fill="currentColor" opacity="' + op + '"/>'; }
    if (tipo === 'colunas') [44, 58, 50, 72, 64, 80, 60, 86].forEach(function (h, i) { r(i * 25 + 2, 90 - h, 17, h, i === 7 ? 1 : .38); });
    if (tipo === 'pares') [[60, 28], [58, 74], [28, 62], [40, 68]].forEach(function (p, i) { r(i * 50 + 4, 90 - p[0], 18, p[0], 1); r(i * 50 + 25, 90 - p[1], 18, p[1], .38); });
    if (tipo === 'calor') for (var y = 0; y < 5; y++) for (var x = 0; x < 13; x++) { var v = (x * 7 + y * 11 + x * y) % 10; r(x * 15.4, y * 18, 13, 15, v < 3 ? .1 : v / 11 + .12); }
    if (tipo === 'deitadas') [180, 128, 104, 70, 42].forEach(function (w, i) { r(0, i * 18, w, 11, i ? .45 : 1); });
    if (tipo === 'linha') o = '<path d="M2 66 30 52 58 60 86 34 114 42 142 24 170 30 198 10V92H2Z" fill="currentColor" opacity=".16"/><path d="M2 66 30 52 58 60 86 34 114 42 142 24 170 30 198 10" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>';
    if (tipo === 'roscas') [[50, 140], [150, 96]].forEach(function (c) {
      var arco = '<circle cx="' + c[0] + '" cy="45" r="32" fill="none" stroke="currentColor" stroke-width="13" ';
      o += arco + 'opacity=".22"/>' + arco + 'stroke-dasharray="' + c[1] + ' 300" transform="rotate(-90 ' + c[0] + ' 45)"/>';
    });
    return '<svg viewBox="0 0 200 90" preserveAspectRatio="' + (tipo === 'roscas' ? 'xMidYMid meet' : 'none') + '" aria-hidden="true">' + o + '</svg>';
  }

  function el(tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto != null) e.textContent = texto;
    return e;
  }

  var RELS = [], RESUMO = {};

  function estrela(r) {
    var fav = ehFavorito(r.chave), e = el('button', 'estrela', fav ? '★' : '☆');
    e.type = 'button';
    e.setAttribute('aria-pressed', String(fav));
    e.setAttribute('aria-label', (fav ? 'Tirar ' : 'Pôr ') + r.nome + ' nos favoritos');
    e.title = fav ? 'Tirar dos favoritos' : 'Pôr nos favoritos (aparece primeiro)';
    e.addEventListener('click', function () {
      var lista = favoritos(), i = lista.indexOf(r.chave);
      if (i >= 0) lista.splice(i, 1); else lista.push(r.chave);
      guardar(KFAV, lista);
      desenharCartoes();
      var nova = document.querySelector('[data-estrela="' + r.chave + '"]');
      if (nova) nova.focus();
    });
    e.dataset.estrela = r.chave;
    return e;
  }

  function porNumero(caixa, v) {
    caixa.textContent = '';
    caixa.classList.toggle('esperando', v === undefined);
    if (!v) return;
    caixa.appendChild(el('b', '', v[0]));
    caixa.appendChild(el('span', '', v[1]));
  }

  /* Os favoritos vêm primeiro; dentro de cada parte, a ordem do banco. */
  function desenharCartoes() {
    var grade = $('grade');
    grade.textContent = '';
    RELS.filter(function (r) { return ehFavorito(r.chave); })
      .concat(RELS.filter(function (r) { return !ehFavorito(r.chave); }))
      .forEach(function (r) {
        var caixa = el('div', 'cx'), a = el('a', 'cx-elo');
        caixa.style.setProperty('--cor', r.cor || '#15294A');
        a.href = '#/' + r.chave;
        var previa = el('span', 'cx-previa'), texto = el('span', 'cx-texto'), num = el('span', 'cx-numero');
        previa.innerHTML = ilustracao(cara(r)[1]);
        num.dataset.numero = r.chave;
        porNumero(num, RESUMO[r.chave]);
        texto.appendChild(el('span', 'cx-nome', r.nome));
        texto.appendChild(el('span', 'cx-casa', r.secao));
        texto.appendChild(num);
        a.appendChild(previa); a.appendChild(texto);
        caixa.appendChild(a); caixa.appendChild(estrela(r));
        grade.appendChild(caixa);
      });
  }

  function desenharMenu() {
    var nav = $('menu-lista'), casas = [];
    nav.textContent = '';
    function item(destino, nomeIcone, texto, cor) {
      var a = el('a');
      a.href = destino;
      if (cor) a.style.setProperty('--cor', cor);
      a.innerHTML = icone(nomeIcone);
      a.appendChild(el('span', '', texto));
      return a;
    }
    nav.appendChild(item('#/', 'inicio', 'Início'));
    RELS.forEach(function (r) { if (casas.indexOf(r.secao) < 0) casas.push(r.secao); });
    casas.forEach(function (c) {
      nav.appendChild(el('h2', '', c));
      RELS.filter(function (r) { return r.secao === c; }).forEach(function (r) {
        nav.appendChild(item('#/' + r.chave, cara(r)[0], r.nome, r.cor));
      });
    });
  }

  function menuAberto(sim) {
    $('casca').classList.toggle('menu-aberto', sim);
    $('b-menu').setAttribute('aria-expanded', String(sim));
    $('b-menu').setAttribute('aria-label', sim ? 'Fechar o menu' : 'Abrir o menu');
  }

  /* Mostra o que o endereço pede: o Início ou um relatório. */
  function irPara() {
    if ($('tela-lista').hidden || !RELS.length) return;
    var chave = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    var r = RELS.filter(function (x) { return x.chave === chave; })[0];
    var quadro = $('quadro'), agora = quadro.querySelector('iframe');
    $('inicio').hidden = !!r;
    quadro.hidden = !r;
    $('menu-lista').querySelectorAll('a').forEach(function (a) {
      if (a.getAttribute('href') === '#/' + (r ? r.chave : '')) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    $('barra-titulo').textContent = r ? r.nome : 'Relatórios';
    document.title = r ? r.nome + ', ' + r.secao : 'Relatórios';
    menuAberto(false);
    if (r && agora && agora.dataset.chave === r.chave) return;
    /* Um quadro novo a cada relatório: trocar o endereço do mesmo quadro
       encheria a seta de voltar de passos repetidos. */
    quadro.textContent = '';
    if (!r) { window.scrollTo(0, 0); return; }
    var q = el('iframe');
    q.dataset.chave = r.chave;
    q.title = r.nome + ', ' + r.secao;
    q.src = '../' + r.chave + '/';
    quadro.classList.add('abrindo');
    q.addEventListener('load', function () { quadro.classList.remove('abrindo'); });
    quadro.appendChild(q);
  }

  function desenharLista(relatorios, nomePessoa) {
    RELS = relatorios;
    var primeiro = (nomePessoa || '').trim().split(/\s+/)[0] || '';
    $('titulo-lista').textContent = primeiro ? saudacao() + ', ' + primeiro : 'Relatórios';
    document.querySelectorAll('.eu-selo').forEach(function (e) { e.textContent = iniciais(nomePessoa); });
    desenharMenu();
    desenharCartoes();
    irPara();
    S.resumos.carregar(relatorios, function (chave, v) {
      RESUMO[chave] = v;
      var n = document.querySelector('[data-numero="' + chave + '"]');
      if (n) porNumero(n, v);
    }).catch(function (e) {
      console.warn('Resumos: ' + e.message);
      document.querySelectorAll('.cx-numero.esperando').forEach(function (n) { n.classList.remove('esperando'); });
    });
  }

  /* No portal, relatório sem acesso é só um cartão sem número: aqui não se
     manda ninguém para a porta, porque já se está nela. */
  P.abrirRelatorio = async function (chave) {
    var d = await P.dadosDoRelatorio(chave);
    if (!d) throw new Error('sem acesso a ' + chave);
    return d;
  };

  window.addEventListener('hashchange', irPara);
  $('b-menu').addEventListener('click', function () { menuAberto(!$('casca').classList.contains('menu-aberto')); });
  $('veu').addEventListener('click', function () { menuAberto(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') menuAberto(false); });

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
    b.addEventListener('click', function () {
      P.sair();
      S.resumos.esquecer();
      RELS = []; RESUMO = {};
      $('quadro').textContent = ''; $('grade').textContent = ''; $('menu-lista').textContent = '';
      history.replaceState(null, '', location.pathname);
      document.title = 'Relatórios';
      mostrar('entrar');
    });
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
