/* ==========================================================================
   Soberano.sugestoes: o botão Sugerir do portal (29/12/2026).
   A pessoa escreve o que gostaria de ver, o portal anota o relatório aberto, e
   na mesma janela ficam as que ela já mandou, com a resposta do administrador.
   Quem protege é o banco (48-sugestoes-do-portal.sql): cada um só lê as
   próprias. Desenho aprovado: simulacao-sugestoes-*.jpg.
   Requer: portal-banco.js. O portal.js diz o relatório aberto em `aberto`.
   ========================================================================== */
(function (S) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var KVISTO = 'portal-soberano-sugestoes-visto';
  var minhas = [], dono = '';

  var SITUACAO = { nova: 'Recebida', vou: 'Vou fazer', feito: 'Feito', nao: 'Não dá' };
  function dia(iso) { var d = new Date(iso); return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2); }
  function el(tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto != null) e.textContent = texto;
    return e;
  }

  /* Respostas que a pessoa ainda não viu: o número ao lado de "Sugerir".
     O "já vi" mora no navegador dela, por pessoa. */
  function visto() { try { return (JSON.parse(localStorage.getItem(KVISTO)) || {})[dono] || ''; } catch (e) { return ''; } }
  function marcarVisto() {
    var ultima = minhas.reduce(function (m, s) { return s.respondido_em && s.respondido_em > m ? s.respondido_em : m; }, visto());
    try { var v = JSON.parse(localStorage.getItem(KVISTO)) || {}; v[dono] = ultima; localStorage.setItem(KVISTO, JSON.stringify(v)); } catch (e) { /* sem drama */ }
    contar($('sug-novas'), 0);
  }
  function contar(onde, n, oque) {
    onde.textContent = n || '';
    onde.hidden = !n;
    if (n) onde.setAttribute('aria-label', n + ' ' + oque); else onde.removeAttribute('aria-label');
  }

  function desenharMinhas() {
    var alvo = $('sug-minhas'), lista = $('sug-lista');
    alvo.hidden = !minhas.length;
    lista.textContent = '';
    minhas.forEach(function (s) {
      var c = el('li', 'sug-item');
      c.appendChild(el('b', '', s.texto));
      c.appendChild(el('small', '', s.onde + ', ' + dia(s.criado_em)));
      var r = el('div', 'sug-resposta');
      r.appendChild(el('span', 'sug-selo ' + s.situacao, SITUACAO[s.situacao]));
      if (s.resposta) r.appendChild(document.createTextNode(' ' + s.resposta));
      c.appendChild(r);
      lista.appendChild(c);
    });
  }

  async function carregar() {
    minhas = await S.Portal.pedir('/rest/v1/portal_sugestoes?select=id,onde,texto,situacao,resposta,criado_em,respondido_em' +
      '&usuario_id=eq.' + dono + '&order=criado_em.desc&limit=30') || [];
    var v = visto();
    contar($('sug-novas'), minhas.filter(function (s) { return s.respondido_em && s.respondido_em > v; }).length, 'respostas novas');
    desenharMinhas();
  }

  function aviso(texto, certo) {
    var a = $('sug-aviso');
    a.textContent = texto || '';
    a.hidden = !texto;
    a.className = 'sug-aviso' + (certo ? ' certo' : '');
  }

  function abrir() {
    var r = api.aberto, onde = $('sug-onde');
    onde.textContent = '';
    if (r && r.imagem) { var i = new Image(); i.alt = ''; i.src = r.imagem; onde.appendChild(i); }
    onde.appendChild(document.createTextNode(r ? r.nome + ', ' + r.secao : 'Geral: um relatório novo ou o portal'));
    $('sug-titulo').textContent = r ? 'O que você gostaria de ver aqui?' : 'O que você gostaria de ver no portal?';
    aviso('');
    $('sug-janela').showModal();
    $('sug-texto').focus();
    marcarVisto();
  }

  /* cadastro: a linha da pessoa. Chamado a cada entrada. */
  function iniciar(cadastro) {
    dono = String(cadastro.id); minhas = [];
    contar($('sug-novas'), 0); contar($('adm-novas'), 0);
    $('sug-texto').value = '';
    carregar().catch(function (e) { console.warn('Sugestões: ' + e.message); });
    if (cadastro.admin) S.Portal.pedir('/rest/v1/portal_sugestoes?select=id&situacao=eq.nova').then(function (l) {
      contar($('adm-novas'), (l || []).length, 'sugestões novas');
    }).catch(function (e) { console.warn('Sugestões: ' + e.message); });
  }

  $('b-sugerir').addEventListener('click', abrir);
  $('sug-fechar').addEventListener('click', function () { $('sug-janela').close(); });
  /* Clicar fora fecha, mas não quando há texto escrito: ele se perderia de vista. */
  $('sug-janela').addEventListener('click', function (e) { if (e.target === this && !$('sug-texto').value.trim()) this.close(); });

  $('sug-form').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var t = $('sug-texto').value.trim(), b = $('sug-enviar'), r = api.aberto;
    if (t.length < 3) { aviso('Escreva o que você gostaria de ver.'); $('sug-texto').focus(); return; }
    b.disabled = true; b.textContent = 'Enviando…'; aviso('');
    try {
      await S.Portal.pedir('/rest/v1/portal_sugestoes', {
        method: 'POST', headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ relatorio_id: r ? r.id : null, onde: (r ? r.nome + ', ' + r.secao : 'Geral').slice(0, 120), texto: t })
      });
      $('sug-texto').value = '';
      aviso('Sugestão enviada. A resposta aparece aqui embaixo.', true);
      await carregar();
    } catch (e) {
      aviso(e.semPasse ? 'A sua sessão expirou. Entre de novo para enviar.' : 'Não deu para enviar: ' + e.message);
    } finally { b.disabled = false; b.textContent = 'Enviar sugestão'; }
  });

  var api = S.sugestoes = { iniciar: iniciar, aberto: null };
})(window.Soberano = window.Soberano || {});
