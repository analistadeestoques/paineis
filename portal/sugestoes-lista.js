/* Tela do administrador: as sugestões que chegaram pelo portal (29/12/2026).
   Um botão responde e muda a situação; a frase é opcional. Só o administrador
   passa daqui, e é o banco quem garante (48-sugestoes-do-portal.sql). */
(function (S) {
  'use strict';
  var P = S.Portal, $ = function (id) { return document.getElementById(id); };
  var ABAS = [['nova', 'Novas'], ['vou', 'Vou fazer'], ['feito', 'Feitas'], ['nao', 'Não dá']];
  var NOME = { nova: 'Nova', vou: 'Vou fazer', feito: 'Feito', nao: 'Não dá' };
  var CORES = ['#5B4B8A', '#1F6F8B', '#8E2C48', '#A8480E', '#0F5B3D', '#7C1A4C'];
  var lista = [], aba = 'nova', mudando = null;

  function el(tag, classe, texto) { var e = document.createElement(tag); if (classe) e.className = classe; if (texto != null) e.textContent = texto; return e; }
  function recado(t) { $('erro').textContent = t || ''; $('erro').hidden = !t; }
  function iniciais(n) { var p = String(n || '?').trim().split(/\s+/); return (p[0].charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '')).toUpperCase(); }
  function quando(iso) {
    var d = new Date(iso), h = new Date(), dias = Math.round((new Date(h.getFullYear(), h.getMonth(), h.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    return dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + (d.getFullYear() === h.getFullYear() ? '' : '/' + d.getFullYear());
  }

  function desenhar() {
    var novas = lista.filter(function (s) { return s.situacao === 'nova'; }).length;
    $('conta-novas').textContent = novas || ''; $('conta-novas').hidden = !novas;
    var abas = $('abas'); abas.textContent = '';
    ABAS.forEach(function (a) {
      var n = lista.filter(function (s) { return s.situacao === a[0]; }).length;
      var b = el('button', '', a[1] + (n ? ' (' + n + ')' : ''));
      b.type = 'button'; b.setAttribute('aria-pressed', String(a[0] === aba));
      b.addEventListener('click', function () { aba = a[0]; mudando = null; desenhar(); });
      abas.appendChild(b);
    });
    var alvo = $('lista'), l = lista.filter(function (s) { return s.situacao === aba; });
    alvo.textContent = '';
    if (!l.length) alvo.appendChild(el('p', 'vazio', aba === 'nova' ? 'Nenhuma sugestão nova.' : 'Nada aqui ainda.'));
    l.forEach(function (s) {
      var nome = (s.usuarios && s.usuarios.nome) || 'Pessoa sem cadastro';
      var c = el('article', 'sug-cartao'), selo = el('i', 'sug-pessoa', iniciais(nome)), corpo = el('div'), cab = el('header');
      selo.setAttribute('aria-hidden', 'true');
      selo.style.background = CORES[s.usuario_id % CORES.length];
      cab.appendChild(el('b', '', nome));
      cab.appendChild(el('small', '', s.onde + ', ' + quando(s.criado_em)));
      cab.appendChild(el('span', 'sug-selo ' + s.situacao, NOME[s.situacao]));
      corpo.appendChild(cab);
      corpo.appendChild(el('p', '', s.texto));
      if (s.situacao === 'nova' || mudando === s.id) corpo.appendChild(responder(s));
      else {
        var r = el('div', 'sug-respondida', s.resposta ? 'Você respondeu: ' + s.resposta + ' ' : 'Sem frase na resposta. ');
        var m = el('button', '', 'mudar'); m.type = 'button';
        m.addEventListener('click', function () { mudando = s.id; desenhar(); });
        r.appendChild(m); corpo.appendChild(r);
      }
      c.appendChild(selo); c.appendChild(corpo); alvo.appendChild(c);
    });
  }

  function responder(s) {
    var f = el('div', 'sug-acoes'), campo = el('input');
    campo.type = 'text'; campo.maxLength = 500; campo.placeholder = 'Resposta (opcional)'; campo.value = s.resposta || '';
    campo.setAttribute('aria-label', 'Resposta para ' + ((s.usuarios && s.usuarios.nome) || 'a pessoa'));
    f.appendChild(campo);
    ['vou', 'feito', 'nao'].forEach(function (x) {
      var b = el('button', '', NOME[x]); b.type = 'button';
      b.addEventListener('click', async function () {
        recado('');
        f.querySelectorAll('button').forEach(function (o) { o.disabled = true; });
        try {
          await P.pedir('/rest/v1/portal_sugestoes?id=eq.' + s.id, {
            method: 'PATCH', headers: { Prefer: 'return=minimal' },
            body: JSON.stringify({ situacao: x, resposta: campo.value.trim() || null, respondido_em: new Date().toISOString() })
          });
          mudando = null;
          await carregar();
          $('ok').textContent = 'Resposta enviada. Está em “' + ABAS.filter(function (a) { return a[0] === x; })[0][1] + '”.';
          $('ok').hidden = false;
          setTimeout(function () { $('ok').hidden = true; }, 6000);
        } catch (e) {
          if (e.semPasse) { location.href = './'; return; }
          recado('Não deu para responder: ' + e.message);
          f.querySelectorAll('button').forEach(function (o) { o.disabled = false; });
        }
      });
      f.appendChild(b);
    });
    return f;
  }

  async function carregar() {
    lista = await P.pedir('/rest/v1/portal_sugestoes?select=id,usuario_id,onde,texto,situacao,resposta,criado_em,usuarios(nome)&order=criado_em.desc') || [];
    desenhar();
  }

  $('b-sair').addEventListener('click', function () { P.sair(); location.href = './'; });
  (async function () {
    if (!P.passe()) { location.href = './'; return; }
    var eu;
    try { eu = await P.meuCadastro(); } catch (e) { location.href = './'; return; }
    if (!eu || !eu.admin || eu.situacao !== 'ativo') { location.href = './'; return; }
    $('nome-admin').textContent = eu.nome;
    try { await carregar(); } catch (e) { recado('Não deu para ler as sugestões: ' + e.message); }
  }());
})(window.Soberano = window.Soberano || {});
