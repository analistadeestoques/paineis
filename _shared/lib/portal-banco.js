/* ==========================================================================
   Soberano.Portal: a conversa do portal com o Supabase.
   Irmão de conferencia-estoque/app/supabase.js — mesma ideia, só o que o
   portal usa (guardar o passe, renovar, pedir com o passe).

   Requer: config-portal.js (window.PORTAL_BANCO) antes deste arquivo.

   DIFERENÇA IMPORTANTE para o app: aqui a pessoa entra com o E-MAIL dela,
   não com nome.sobrenome. Decidido em 22/12/2026 (PLANO_PORTAL.md, decisão
   11): quem lê relatório tem e-mail, ao contrário da equipe do depósito.
   Com isso a confirmação por e-mail do Supabase continua LIGADA — ninguém
   cria acesso sem ter a caixa de e-mail na mão.

   O cadastro acontece em dois tempos:
     1. "Criar acesso" cria a senha no cofre e guarda o nome junto; o
        Supabase manda o e-mail de confirmação. Ainda não existe linha de
        cadastro no banco.
     2. Na PRIMEIRA entrada, já confirmada, a linha é criada aqui, sempre
        'aguardando' e sem relatório nenhum (a regra do banco obriga isso,
        em 23-portal.sql).
   ========================================================================== */
(function (S) {
  'use strict';

  var KPASSE = 'portal-soberano-passe';
  var PRAZO = 20000;

  function cfg() { return window.PORTAL_BANCO || {}; }

  function ler() { try { return JSON.parse(localStorage.getItem(KPASSE)); } catch (e) { return null; } }
  function grava(v) {
    try { v ? localStorage.setItem(KPASSE, JSON.stringify(v)) : localStorage.removeItem(KPASSE); }
    catch (e) { /* aparelho sem espaço */ }
  }

  function guardarPasse(r) {
    if (!r || !r.access_token) return null;
    var u = r.user || {};
    var p = {
      access_token: r.access_token,
      refresh_token: r.refresh_token,
      vence: Date.now() + (Number(r.expires_in) || 3600) * 1000,
      uid: u.id || '',
      email: u.email || '',
      nome: (u.user_metadata && u.user_metadata.nome) || ''
    };
    grava(p);
    return p;
  }

  var limparEmail = function (e) { return String(e || '').trim().toLowerCase(); };
  var emailValido = function (e) { return /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(e); };

  async function pedirCru(caminho, opc) {
    var c = cfg();
    if (!c.url || !c.chave) throw new Error('O portal não está configurado.');
    var corta = new AbortController(), t = setTimeout(function () { corta.abort(); }, PRAZO), res;
    try {
      res = await fetch(c.url.replace(/\/+$/, '') + caminho, Object.assign({ signal: corta.signal }, opc, {
        headers: Object.assign({ apikey: c.chave, 'Content-Type': 'application/json' }, (opc && opc.headers) || {})
      }));
    } catch (e) {
      throw Object.assign(new Error('Não foi possível falar com o servidor. Veja a sua internet.'), { semRede: true });
    } finally { clearTimeout(t); }
    var texto = await res.text(), corpo = null;
    try { corpo = texto ? JSON.parse(texto) : null; } catch (e) { corpo = null; }
    if (!res.ok) {
      var msg = (corpo && (corpo.error_description || corpo.msg || corpo.message || corpo.error)) || ('Erro ' + res.status);
      throw Object.assign(new Error(msg), {
        status: res.status, codigo: (corpo && (corpo.error_code || corpo.code)) || '', semRede: res.status >= 500
      });
    }
    return corpo;
  }

  var passe = ler;

  async function renovar() {
    var p = passe();
    if (!p || !p.refresh_token) return null;
    try {
      return guardarPasse(await pedirCru('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST', body: JSON.stringify({ refresh_token: p.refresh_token })
      }));
    } catch (e) {
      if (!e.semRede && e.status && e.status < 500) grava(null);
      return null;
    }
  }

  /* O passe de agora; renova sozinho quando falta pouco (5 minutos). */
  async function token() {
    var p = passe();
    if (!p) return '';
    if (p.vence - Date.now() > 300000) return p.access_token;
    var novo = await renovar();
    return (novo && novo.access_token) || (p.vence > Date.now() ? p.access_token : '');
  }

  /* Pedido já com o passe. Passe recusado (pessoa bloqueada ou excluída)
     volta marcado com semPasse, para a tela mandar entrar de novo. */
  async function pedir(caminho, opc) {
    var t = await token();
    if (!t) throw Object.assign(new Error('A sua sessão expirou. Entre de novo.'), { semPasse: true });
    try {
      return await pedirCru(caminho, Object.assign({}, opc, {
        headers: Object.assign({ Authorization: 'Bearer ' + t }, (opc && opc.headers) || {})
      }));
    } catch (e) {
      if (e.status === 401 || e.status === 403) { grava(null); e.semPasse = true; }
      throw e;
    }
  }

  /* ------------------------------------------------------------- entrar */
  async function entrar(email, senha) {
    var e = limparEmail(email);
    /* Quem tem acesso do app de conferência digita só nome.sobrenome (é o que o
       navegador preenche sozinho); o resto do endereço entra aqui, como no app. */
    if (e && e.indexOf('@') < 0) e += '@conferencia.soberano';
    var r;
    try {
      r = await pedirCru('/auth/v1/token?grant_type=password', {
        method: 'POST', body: JSON.stringify({ email: e, password: senha })
      });
    } catch (err) {
      if (err.codigo === 'email_not_confirmed') {
        throw Object.assign(new Error('Você ainda não confirmou o seu e-mail. Procure a mensagem de confirmação na sua caixa de entrada (veja também o lixo eletrônico).'), { naoConfirmado: true });
      }
      if (err.status === 400) throw new Error('E-mail ou senha não conferem.');
      throw err;
    }
    var p = guardarPasse(r);
    /* Primeira entrada: a linha de cadastro ainda não existe. */
    var c = await meuCadastro();
    if (!c) c = await criarCadastro(p);
    return c;
  }

  /* ------------------------------------------------------- criar acesso */
  async function criarAcesso(nome, email, senha) {
    var e = limparEmail(email);
    var n = String(nome || '').trim().replace(/\s+/g, ' ');
    if (n.length < 3 || n.indexOf(' ') < 0) throw new Error('Escreva o seu nome e o seu sobrenome.');
    if (!emailValido(e)) throw new Error('Esse e-mail não parece certo. Confira antes de continuar.');
    if (String(senha || '').length < 6) throw new Error('A senha precisa ter 6 caracteres ou mais.');

    var r;
    try {
      r = await pedirCru('/auth/v1/signup', {
        method: 'POST', body: JSON.stringify({ email: e, password: senha, data: { nome: n } })
      });
    } catch (err) {
      if (err.codigo === 'user_already_exists' || /already|registered/i.test(err.message || '')) {
        throw new Error('Já existe um acesso com esse e-mail. Se for você, entre com a sua senha; se não lembrar, use "Esqueci minha senha" na tela de entrada.');
      }
      if (err.codigo === 'email_address_invalid') throw new Error('O servidor não aceitou esse e-mail. Confira se está escrito certo.');
      if (err.status === 429) throw new Error('Muitos cadastros em pouco tempo. Espere alguns minutos e tente de novo.');
      throw err;
    }
    /* Com a confirmação ligada, o cadastro NÃO entra direto: o Supabase não
       devolve passe nenhum, e a pessoa tem de clicar no link do e-mail. */
    if (r && r.access_token) { guardarPasse(r); return { entrou: true }; }
    return { entrou: false, email: e };
  }

  /* ------------------------------------------------- esqueci minha senha */
  /* Manda o e-mail com o link de "nova senha". O link volta para o endereço
     que está no Site URL do Supabase (a porta do portal), e quem chega por
     ele cai na tela de nova senha, pelo passeDoLink().

     De propósito NÃO dizemos se o e-mail existe ou não: o Supabase responde
     igual nos dois casos, e repetir isso aqui seria entregar a estranhos
     quais endereços têm acesso aos relatórios. */
  async function pedirNovaSenha(email) {
    var e = limparEmail(email);
    if (!emailValido(e)) throw new Error('Esse e-mail não parece certo. Confira antes de continuar.');
    try {
      await pedirCru('/auth/v1/recover', { method: 'POST', body: JSON.stringify({ email: e }) });
    } catch (err) {
      if (err.status === 429) throw new Error('Já pedimos um e-mail há pouco. Espere alguns minutos e tente de novo.');
      throw err;
    }
    return { email: e };
  }

  /* ------------------------------------------------ trocar a própria senha */
  /* Para quem já está dentro e lembra da senha de agora. Pedimos a senha
     atual de propósito: sem isso, quem pegasse o computador destravado de um
     diretor trocaria a senha dele e tomaria a conta. A conferência é feita
     entrando de novo — é o cofre que diz se a senha confere, não este
     arquivo — e o passe que volta de lá substitui o antigo. */
  async function trocarMinhaSenha(senhaDeAgora, nova) {
    var p = passe();
    if (!p) throw Object.assign(new Error('A sua sessão expirou. Entre de novo.'), { semPasse: true });
    if (String(nova || '').length < 6) throw new Error('A senha nova precisa ter 6 caracteres ou mais.');
    if (nova === senhaDeAgora) throw new Error('A senha nova é igual à de agora. Escolha outra.');

    var email = p.email;
    if (!email) {
      var eu = await pedir('/auth/v1/user');
      email = (eu && eu.email) || '';
    }
    if (!email) throw Object.assign(new Error('A sua sessão expirou. Entre de novo.'), { semPasse: true });

    try {
      guardarPasse(await pedirCru('/auth/v1/token?grant_type=password', {
        method: 'POST', body: JSON.stringify({ email: email, password: senhaDeAgora })
      }));
    } catch (err) {
      if (err.status === 400) throw new Error('A senha de agora não confere.');
      if (err.status === 429) throw new Error('Muitas tentativas em pouco tempo. Espere alguns minutos.');
      throw err;
    }
    await pedir('/auth/v1/user', { method: 'PUT', body: JSON.stringify({ password: nova }) });
    return true;
  }

  /* A linha de cadastro desta pessoa, criada na primeira entrada. */
  async function criarCadastro(p) {
    var q = p || passe();
    if (!q || !q.uid) return null;
    await pedir('/rest/v1/usuarios', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        login: q.email,
        nome: q.nome || q.email,
        situacao: 'aguardando', admin: false, origem: 'portal', auth_uid: q.uid
      })
    });
    return await meuCadastro();
  }

  function sair() { grava(null); verComoLeitura(false); }

  /* A pessoa chegou pelo link do e-mail (confirmação ou nova senha). O
     Supabase devolve o passe depois do # do endereço, que nunca é enviado
     ao servidor. Guardamos e limpamos a barra de endereços, para o link não
     ficar no histórico nem numa aba esquecida. */
  var codigoDoLink = '';
  function passeDoLink() {
    /* Link de nova senha no formato novo: ?nova-senha=<código>. O código só é
       gasto quando a pessoa salva a senha (trocarSenha); no formato antigo, o
       Gmail abria o link para conferir e podia gastá-lo antes da pessoa. */
    var cod = new URLSearchParams(location.search).get('nova-senha');
    if (cod) {
      codigoDoLink = cod;
      history.replaceState(null, '', location.pathname);
      return { tipo: 'recovery', passe: null };
    }
    var h = (location.hash || '').replace(/^#/, '');
    if (!h) return null;
    var q = {};
    h.split('&').forEach(function (par) {
      var i = par.indexOf('=');
      if (i > 0) q[decodeURIComponent(par.slice(0, i))] = decodeURIComponent(par.slice(i + 1));
    });
    if (q.error || q.error_code) {
      history.replaceState(null, '', location.pathname + location.search);
      return { tipo: 'vencido', passe: null };
    }
    if (!q.access_token) return null;
    var p = guardarPasse({
      access_token: q.access_token, refresh_token: q.refresh_token,
      expires_in: q.expires_in, user: {}
    });
    history.replaceState(null, '', location.pathname + location.search);
    /* 'recovery' = veio do "nova senha"; qualquer outro = confirmação. */
    return { tipo: q.type || '', passe: p };
  }

  /* Trocar a própria senha, com o passe que veio do link. */
  async function trocarSenha(nova) {
    if (String(nova || '').length < 6) throw new Error('A senha precisa ter 6 caracteres ou mais.');
    if (codigoDoLink) {
      try {
        guardarPasse(await pedirCru('/auth/v1/verify', {
          method: 'POST', body: JSON.stringify({ type: 'recovery', token_hash: codigoDoLink })
        }));
      } catch (e) {
        if (e.status && e.status < 500 && e.status !== 429) e.semPasse = true;
        throw e;
      }
      codigoDoLink = '';
    }
    var r = await pedir('/auth/v1/user', { method: 'PUT', body: JSON.stringify({ password: nova }) });
    /* O passe do link não traz o nome nem o e-mail; o /user traz. */
    var p = passe();
    if (p && r) { p.uid = r.id || p.uid; p.email = r.email || p.email;
      p.nome = (r.user_metadata && r.user_metadata.nome) || p.nome; grava(p); }
    return true;
  }

  async function meuCadastro() {
    var p = passe();
    if (!p || !p.uid) return null;
    var r = await pedir('/rest/v1/usuarios?select=id,login,nome,admin,situacao,origem&auth_uid=eq.' +
      encodeURIComponent(p.uid) + '&limit=1');
    return (r && r[0]) || null;
  }

  /* Os relatórios que esta pessoa pode ver. É a regra do banco que filtra;
     quem não tem nada liberado recebe lista vazia. */
  async function meusRelatorios() {
    return await pedir('/rest/v1/relatorios?select=id,chave,nome,secao,cor,ordem&order=ordem.asc') || [];
  }

  /* Os números de um relatório, pela chave dele (ex.: 'portal-beach/cancelamentos').
     Devolve null quando esta pessoa não pode ver — é o banco que decide, não
     esta função: sem acesso, a consulta volta vazia. */
  async function dadosDoRelatorio(chave) {
    var r = await pedir('/rest/v1/relatorios?select=nome,relatorio_dados(conteudo,atualizado_em)&chave=eq.' +
      encodeURIComponent(chave) + '&limit=1');
    if (!r || !r.length) return null;
    var d = r[0].relatorio_dados;
    if (Array.isArray(d)) d = d[0];
    return d ? { nome: r[0].nome, conteudo: d.conteudo, atualizadoEm: d.atualizado_em } : null;
  }

  /* As duas visões dos relatórios (29/12/2026). EQUIPE (o administrador e quem
     ele marcar em "Quem vê o quê") vê também o que é para corrigir: lançamento
     fora do normal, item sem preço, planilha em branco. LEITURA (diretoria e
     gerentes) vê só o resultado. Na dúvida, ou se o banco não responder, é
     leitura. No painel: classe `so-equipe` no bloco, ou `Soberano.Portal.equipe`.
     É separação de TELA: os dados do relatório chegam inteiros aos dois. */
  async function souDaEquipe() {
    var p = passe();
    if (!p || !p.uid) return false;
    try {
      var r = await pedir('/rest/v1/usuarios?select=admin,portal_equipe(usuario_id)&auth_uid=eq.' + encodeURIComponent(p.uid) + '&limit=1');
      var u = r && r[0], m = u && u.portal_equipe;
      return !!u && (u.admin === true || (Array.isArray(m) ? m.length > 0 : !!m));
    } catch (e) {
      if (e.semPasse) throw e;
      console.warn('Visão de leitura: ' + e.message);
      return false;
    }
  }

  /* "Ver como leitura", do menu do administrador. Só TIRA a parte de corrigir,
     nunca dá. Mora na aba (sessionStorage): fechou a aba, voltou ao normal. */
  var KLEITURA = 'portal-soberano-ver-como-leitura';
  function verComoLeitura(ligar) {
    try {
      if (ligar === true) sessionStorage.setItem(KLEITURA, '1');
      if (ligar === false) sessionStorage.removeItem(KLEITURA);
      return sessionStorage.getItem(KLEITURA) === '1';
    } catch (e) { return false; }
  }

  /* Abre um painel: ou devolve os dados, ou manda a pessoa para a porta do
     portal (sem passe), ou avisa que ela não tem acesso àquele relatório. */
  async function abrirRelatorio(chave, caminhoDoPortal) {
    var porta = caminhoDoPortal || '../../portal/';
    if (!passe()) { location.href = porta; return null; }
    var d;
    try {
      var dois = await Promise.all([dadosDoRelatorio(chave), souDaEquipe()]);
      d = dois[0];
      S.Portal.equipe = dois[1] && !verComoLeitura();
      document.documentElement.classList.toggle('leitura', !S.Portal.equipe);
    } catch (e) {
      if (e.semPasse) { location.href = porta; return null; }
      throw e;
    }
    if (!d) throw Object.assign(new Error('Você não tem acesso a este relatório. Fale com o Breno, do controle de estoques.'), { semAcesso: true });
    voltarSolto(porta);
    return d;
  }

  /* Painel aberto direto pelo endereço, fora do portal, e sem o cabeçalho
     comum (os copiados do artefato): sem isto não haveria como voltar. */
  function voltarSolto(porta) {
    if (window.self !== window.top || document.querySelector('.sb-voltar')) return;
    var a = document.createElement('a');
    a.className = 'sb-voltar'; a.href = porta; a.textContent = '← Relatórios';
    a.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:50;padding:9px 16px;border-radius:99px;background:#15294A;color:#fff;font:600 14px system-ui,sans-serif;text-decoration:none;box-shadow:0 4px 14px rgba(14,29,55,.3)';
    document.body.appendChild(a);
  }

  document.documentElement.classList.add('leitura');   // até o banco dizer o contrário

  S.Portal = {
    equipe: false, verComoLeitura: verComoLeitura,
    entrar: entrar, criarAcesso: criarAcesso, sair: sair, renovar: renovar,
    dadosDoRelatorio: dadosDoRelatorio, abrirRelatorio: abrirRelatorio,
    passeDoLink: passeDoLink, trocarSenha: trocarSenha, pedirNovaSenha: pedirNovaSenha,
    trocarMinhaSenha: trocarMinhaSenha,
    meuCadastro: meuCadastro, criarCadastro: criarCadastro, meusRelatorios: meusRelatorios,
    pedir: pedir, token: token, passe: passe,
    limparEmail: limparEmail, emailValido: emailValido
  };
}(window.Soberano = window.Soberano || {}));
