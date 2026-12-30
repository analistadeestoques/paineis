/* ==========================================================================
   Tela do administrador do portal: liberar, bloquear, excluir, nova senha.
   Requer: config-portal.js, portal-banco.js.

   Nada aqui é proteção: quem protege é o banco (23-portal.sql). Se esta
   página fosse burlada, as regras continuariam recusando. Isto é só a tela.
   ========================================================================== */
(function (S) {
  'use strict';
  var P = S.Portal;
  var $ = function (id) { return document.getElementById(id); };

  var pessoas = [], relatorios = [], aberta = null;

  function recado(texto) { var e = $('erro'); e.textContent = texto || ''; e.hidden = !texto; }
  function certo(texto) {
    var e = $('ok'); e.textContent = texto || ''; e.hidden = !texto;
    if (texto) setTimeout(function () { e.hidden = true; }, 6000);
  }
  function data(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    var z = function (n) { return (n < 10 ? '0' : '') + n; };
    return z(d.getDate()) + '/' + z(d.getMonth() + 1) + '/' + d.getFullYear();
  }

  function selo(p) {
    if (p.origem === 'app') return '<span class="selo equipe">equipe do app</span>';
    if (p.situacao === 'ativo') return '<span class="selo ativo">liberado</span>';
    if (p.situacao === 'aguardando') return '<span class="selo espera">aguardando</span>';
    return '<span class="selo bloq">bloqueado</span>';
  }

  /* ------------------------------------------------------- carregar tudo */
  async function carregar() {
    recado('');
    try {
      pessoas = await P.pedir('/rest/v1/usuarios?select=id,login,nome,admin,situacao,origem,criado_em&order=criado_em.desc');
      relatorios = await P.pedir('/rest/v1/relatorios?select=id,chave,nome,secao,ordem&order=ordem.asc');
    } catch (e) {
      if (e.semPasse) { location.href = './'; return; }
      recado(e.message); return;
    }
    desenharLista();
    if (aberta) {
      var ainda = pessoas.filter(function (p) { return p.id === aberta.id; })[0];
      if (ainda) abrirPessoa(ainda); else fecharPessoa();
    }
  }

  function desenharLista() {
    var espera = pessoas.filter(function (p) { return p.situacao === 'aguardando'; }).length;
    $('faixa').hidden = !espera;
    $('faixa-texto').textContent = espera === 1 ? '1 pessoa aguardando liberação.'
      : espera + ' pessoas aguardando liberação.';

    var corpo = $('lista-pessoas');
    corpo.textContent = '';
    $('sem-pessoas').hidden = pessoas.length > 0;
    pessoas.forEach(function (p) {
      var tr = document.createElement('tr');
      if (aberta && aberta.id === p.id) tr.className = 'sel';
      tr.innerHTML = '<td>' + escapar(p.nome) + '<span class="login-pessoa">' + escapar(p.login) + '</span></td>' +
                     '<td>' + data(p.criado_em) + '</td><td>' + selo(p) + '</td>';
      tr.addEventListener('click', function () { abrirPessoa(p); });
      corpo.appendChild(tr);
    });
  }

  function escapar(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* ---------------------------------------------------- abrir uma pessoa */
  async function abrirPessoa(p) {
    aberta = p;
    desenharLista();
    $('painel-pessoa').hidden = false;
    $('titulo-pessoa').textContent = p.nome + ' — o que vê';
    $('b-situacao').textContent = p.situacao === 'ativo' ? 'Bloquear' : 'Liberar';
    $('grupos').textContent = 'Carregando…';
    /* O administrador sempre vê tudo: a marca dele fica presa. */
    $('c-equipe').checked = p.admin; $('c-equipe').disabled = true;

    var meus = [];
    try {
      meus = (await P.pedir('/rest/v1/usuario_relatorios?select=relatorio_id&usuario_id=eq.' + p.id) || [])
        .map(function (x) { return x.relatorio_id; });
      var eq = await P.pedir('/rest/v1/portal_equipe?select=usuario_id&usuario_id=eq.' + p.id) || [];
      if (aberta !== p) return;               // clicou em outra pessoa enquanto carregava
      $('c-equipe').checked = p.admin || eq.length > 0;
      $('c-equipe').disabled = p.admin;
    } catch (e) { recado(e.message); }

    var alvo = $('grupos');
    alvo.textContent = '';
    var secoes = [];
    relatorios.forEach(function (r) {
      var s = secoes.filter(function (x) { return x.nome === r.secao; })[0];
      if (!s) { s = { nome: r.secao, itens: [] }; secoes.push(s); }
      s.itens.push(r);
    });

    secoes.forEach(function (s) {
      var g = document.createElement('div');
      g.className = 'grupo';
      var cab = document.createElement('div');
      cab.className = 'grupo-titulo';
      var lmae = document.createElement('label');
      lmae.className = 'marcar';
      var mae = document.createElement('input');
      mae.type = 'checkbox';
      lmae.appendChild(mae);
      lmae.appendChild(document.createTextNode(' ' + s.nome));
      cab.appendChild(lmae);
      g.appendChild(cab);

      var filhos = document.createElement('div');
      filhos.className = 'filhos';
      var caixas = [];
      s.itens.forEach(function (r) {
        var l = document.createElement('label');
        l.className = 'marcar';
        var c = document.createElement('input');
        c.type = 'checkbox';
        c.value = r.id;
        c.checked = meus.indexOf(r.id) >= 0;
        c.dataset.relatorio = '1';
        caixas.push(c);
        l.appendChild(c);
        l.appendChild(document.createTextNode(' ' + r.nome));
        filhos.appendChild(l);
      });
      g.appendChild(filhos);
      alvo.appendChild(g);

      function ajustarMae() {
        var n = caixas.filter(function (c) { return c.checked; }).length;
        mae.checked = n === caixas.length;
        mae.indeterminate = n > 0 && n < caixas.length;
      }
      mae.addEventListener('change', function () {
        caixas.forEach(function (c) { c.checked = mae.checked; });
      });
      caixas.forEach(function (c) { c.addEventListener('change', ajustarMae); });
      ajustarMae();
    });
  }

  function fecharPessoa() { aberta = null; $('painel-pessoa').hidden = true; desenharLista(); }

  function marcados() {
    return Array.prototype.slice.call(document.querySelectorAll('[data-relatorio]'))
      .filter(function (c) { return c.checked; })
      .map(function (c) { return Number(c.value); });
  }

  /* ------------------------------------------------------------- ações */
  async function comBotao(botao, textoOcupado, tarefa) {
    recado(''); certo('');
    var antes = botao.textContent;
    botao.disabled = true; botao.textContent = textoOcupado;
    try { await tarefa(); }
    catch (e) {
      if (e.semPasse) { location.href = './'; return; }
      recado(e.message);
    }
    /* Só devolve o texto antigo se ninguém o trocou no caminho: depois de
       bloquear, a tarefa já escreveu "Liberar" no botão, e devolver o
       "Bloquear" faria o botão mentir. Consertado em 24/12/2026. */
    finally {
      botao.disabled = false;
      if (botao.textContent === textoOcupado) botao.textContent = antes;
    }
  }

  $('b-salvar').addEventListener('click', function () {
    if (!aberta) return;
    var p = aberta, quer = marcados(), corrige = $('c-equipe').checked;
    comBotao(this, 'Salvando…', async function () {
      /* Apaga o que ela tinha e grava o que ficou marcado. Duas chamadas,
         simples de entender e de conferir no banco. */
      await P.pedir('/rest/v1/usuario_relatorios?usuario_id=eq.' + p.id, { method: 'DELETE' });
      if (quer.length) {
        await P.pedir('/rest/v1/usuario_relatorios', {
          method: 'POST', headers: { Prefer: 'return=minimal' },
          body: JSON.stringify(quer.map(function (id) { return { usuario_id: p.id, relatorio_id: id }; }))
        });
      }
      if (!p.admin && !$('c-equipe').disabled) {
        if (corrige) await P.pedir('/rest/v1/portal_equipe', {
          method: 'POST', headers: { Prefer: 'return=minimal,resolution=ignore-duplicates' }, body: JSON.stringify({ usuario_id: p.id })
        });
        else await P.pedir('/rest/v1/portal_equipe?usuario_id=eq.' + p.id, { method: 'DELETE' });
      }
      /* Liberar relatório para quem está aguardando já libera a pessoa:
         sem isso ela continuaria vendo a tela de espera. */
      if (quer.length && p.situacao === 'aguardando') {
        await P.pedir('/rest/v1/usuarios?id=eq.' + p.id, {
          method: 'PATCH', headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ situacao: 'ativo' })
        });
      }
      await carregar();
      certo(quer.length ? 'Pronto. ' + p.nome + ' vê ' + quer.length + ' relatório' + (quer.length > 1 ? 's' : '') + (p.admin || corrige ? ', com a parte de corrigir.' : ', só leitura.')
                        : 'Pronto. ' + p.nome + ' não vê nenhum relatório.');
    });
  });

  $('b-situacao').addEventListener('click', function () {
    if (!aberta) return;
    var p = aberta, nova = p.situacao === 'ativo' ? 'inativo' : 'ativo';
    comBotao(this, 'Salvando…', async function () {
      await P.pedir('/rest/v1/usuarios?id=eq.' + p.id, {
        method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ situacao: nova })
      });
      await carregar();
      certo(nova === 'ativo' ? p.nome + ' foi liberado.' : p.nome + ' foi bloqueado e não entra mais.');
    });
  });

  $('b-excluir').addEventListener('click', function () {
    if (!aberta) return;
    var p = aberta;
    if (!window.confirm('Excluir o cadastro de ' + p.nome + '? Os relatórios liberados para ' +
        'ela somem junto. A conta de e-mail dela continua existindo, então ela consegue se ' +
        'cadastrar de novo — e voltaria como "aguardando", sem ver nada. Para impedir de vez, ' +
        'use Bloquear.')) return;
    comBotao(this, 'Excluindo…', async function () {
      await P.pedir('/rest/v1/usuarios?id=eq.' + p.id, { method: 'DELETE' });
      fecharPessoa();
      await carregar();
      certo('Cadastro de ' + p.nome + ' excluído.');
    });
  });

  $('b-senha').addEventListener('click', function () {
    if (!aberta) return;
    var p = aberta;
    if (p.origem !== 'portal') { recado('Esta pessoa é da equipe do app: a senha dela se troca no app, não aqui.'); return; }
    if (!window.confirm('Mandar para ' + p.login + ' um e-mail com link para criar uma senha nova?')) return;
    comBotao(this, 'Mandando…', async function () {
      await P.pedir('/auth/v1/recover', { method: 'POST', body: JSON.stringify({ email: p.login }) });
      certo('E-mail enviado para ' + p.login + '. O link vale uma hora.');
    });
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
