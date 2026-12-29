/* ==========================================================================
   Soberano.planilha: ponto ÚNICO de leitura das planilhas do Drive.
   Fonte de dados: endpoint do Apps Script (_shared/apps-script/Codigo.gs),
   configurado em _shared/lib/config-dados.js.

   Uso nos painéis:
     // tudo de uma fonte (ex.: botão Atualizar do Faltas PDVs Portal Beach)
     const r = await Soberano.planilha.lerFonte('faltas-pdvs', { contem: 'PORTAL_BEACH' });
     r.arquivos → [{ id, nome, modificado, abas: { 'Aba': [[...linhas...]] } }]

     // uma aba como lista de objetos { Coluna: valor }
     const linhas = await Soberano.planilha.ler({ fonte: 'a-la-carte', aba: 'PRODUCAO' });

   Arquivos .xlsx (ex.: 3 Corações) chegam como base64 e são abertos com a
   biblioteca SheetJS (window.XLSX), que o painel precisa carregar. Datas de
   planilhas Google chegam como "aaaa-mm-dd": use Soberano.formato.data() para exibir.
   ========================================================================== */
(function (S) {
  'use strict';

  var cfg = { url: '', chave: '' };

  function configurar(opcoes) {
    cfg.url = (opcoes && opcoes.url) || '';
    cfg.chave = (opcoes && opcoes.chave) || '';
  }

  /* ---------------------------------------------------------------------
     A COPIA DO BANCO (23/12/2026).
     O PortalCopia.gs guarda de madrugada, em relatorio_dados, exatamente a
     resposta que este arquivo buscava no endpoint. O painel que chamar
     `doPortal('<chave do relatorio>')` passa a ler de la: abre em menos de
     1 s, contra os 11 a 12 s de ler as planilhas na hora.
     O botao Atualizar do cabecalho chama `aoVivoUmaVez()` antes de recarregar,
     e so aquela leitura vai ao Google. Ver ROTEIRO_PAINEIS_NO_BANCO.md.
     --------------------------------------------------------------------- */
  var portal = { chave: '', quando: '', umaAoVivo: false };
  function doPortal(chaveRelatorio) { portal.chave = String(chaveRelatorio || ''); }
  function aoVivoUmaVez() { portal.umaAoVivo = true; }
  function quandoDoPortal() { return portal.quando; }
  /** "Atualizado em 29/12 às 05:00": de quando sao os dados que estao na tela. */
  function carimbo() {
    var d = portal.quando ? new Date(portal.quando) : new Date(), p = function (n) { return ('0' + n).slice(-2); };
    return 'Atualizado em ' + p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' às ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  /* Avisa quem mostra o carimbo na tela (header-painel.js) de quando e o que
     acabou de ser lido. '' quer dizer "lido agora, ao vivo". */
  function avisarQuando(quando) {
    portal.quando = quando || '';
    try { window.dispatchEvent(new CustomEvent('soberano:lido', { detail: { quando: portal.quando } })); } catch (e) { /* navegador antigo */ }
  }

  function erro(codigo, mensagem) {
    var e = new Error(mensagem);
    e.codigo = codigo;
    return e;
  }

  /** Abre um .xlsx (base64) e devolve { 'Aba': [[...]] }. */
  function abasDoXlsx(base64) {
    if (!window.XLSX) throw erro('sem_xlsx', 'Este painel precisa carregar a biblioteca SheetJS para ler arquivos .xlsx.');
    var wb = window.XLSX.read(base64, { type: 'base64', cellDates: true });
    var abas = {};
    wb.SheetNames.forEach(function (nome) {
      var m = window.XLSX.utils.sheet_to_json(wb.Sheets[nome], { header: 1, raw: true, defval: '' });
      abas[nome] = m.map(function (linha) {
        return linha.map(function (v) {
          if (v instanceof Date) {
            return v.getFullYear() + '-' + String(v.getMonth() + 1).padStart(2, '0') + '-' + String(v.getDate()).padStart(2, '0');
          }
          return v;
        });
      });
    });
    return abas;
  }

  /**
   * Lê uma fonte inteira do endpoint.
   * opcoes: { contem, arquivo, acao: 'listar' }
   */
  async function lerFonte(fonte, opcoes) {
    if (portal.chave && !portal.umaAoVivo && window.Soberano && window.Soberano.Portal) {
      var d = await window.Soberano.Portal.abrirRelatorio(portal.chave);
      /* Sem passe, o abrirRelatorio ja mandou a pessoa para a porta do portal
         e esta pagina esta saindo. Devolver uma promessa que nunca termina
         deixa a tela no "carregando" ate a troca, em vez de piscar um erro. */
      if (!d) return new Promise(function () {});
      avisarQuando(d.atualizadoEm || '');
      return abrirXlsx(d.conteudo);
    }
    portal.umaAoVivo = false;
    if (!cfg.url || !cfg.chave) {
      throw erro('sem_config', 'Fonte de dados não configurada: preencha _shared/lib/config-dados.js.');
    }
    var o = opcoes || {};
    var params = new URLSearchParams({ chave: cfg.chave, fonte: fonte });
    if (o.contem) params.set('contem', o.contem);
    if (o.arquivo) params.set('arquivo', o.arquivo);
    if (o.acao) params.set('acao', o.acao);

    var resp;
    try {
      resp = await fetch(cfg.url + '?' + params.toString(), { method: 'GET' });
    } catch (e) {
      throw erro('rede', 'Não foi possível falar com o Google. Confira a internet e tente de novo.');
    }
    if (!resp.ok) throw erro('http', 'O Google respondeu com erro ' + resp.status + '.');

    var dados;
    try { dados = await resp.json(); } catch (e) {
      throw erro('resposta', 'A resposta do Google veio num formato inesperado. A implantação do Apps Script pode estar com o acesso errado.');
    }
    if (!dados.ok) throw erro('endpoint', dados.erro || 'O Apps Script recusou a leitura.');

    avisarQuando('');
    return abrirXlsx(dados);
  }

  /**
   * Abre os .xlsx de uma resposta já lida e devolve a mesma resposta, com as
   * abas no lugar do base64. O `lerFonte` chama isto sozinho; quem lê a MESMA
   * resposta de outro lugar — a cópia guardada no banco do portal, por
   * exemplo — precisa chamar, senão o .xlsx chega e não é lido.
   */
  function abrirXlsx(dados) {
    (dados && dados.arquivos || []).forEach(function (a) {
      if (a.tipo === 'xlsx' && a.base64) {
        a.abas = abasDoXlsx(a.base64);
        delete a.base64;
      }
    });
    return dados;
  }

  /**
   * Converte matriz [[cabeçalho], [linha], ...] em lista de objetos.
   * Ignora linhas totalmente vazias. Cabeçalhos são aparados (trim).
   */
  function linhasParaObjetos(matriz, linhaCabecalho) {
    var idx = linhaCabecalho || 0;
    if (!matriz || matriz.length <= idx) return [];
    var cab = matriz[idx].map(function (c) { return String(c == null ? '' : c).trim(); });
    var saida = [];
    for (var i = idx + 1; i < matriz.length; i++) {
      var linha = matriz[i] || [];
      var temValor = linha.some(function (v) { return v !== null && v !== undefined && String(v).trim() !== ''; });
      if (!temValor) continue;
      var obj = {};
      for (var j = 0; j < cab.length; j++) {
        if (cab[j]) obj[cab[j]] = linha[j] === undefined ? null : linha[j];
      }
      saida.push(obj);
    }
    return saida;
  }

  /**
   * Lê uma aba como lista de objetos.
   * origem: { fonte, aba, arquivo?, contem?, linhaCabecalho? }
   * Sem "arquivo", usa o primeiro arquivo da fonte que tiver a aba pedida.
   */
  async function ler(origem) {
    var o = origem || {};
    var r = await lerFonte(o.fonte, { arquivo: o.arquivo, contem: o.contem });
    var alvo = r.arquivos.find(function (a) { return a.abas && Object.prototype.hasOwnProperty.call(a.abas, o.aba); });
    if (!alvo) throw erro('sem_aba', 'Aba "' + o.aba + '" não encontrada na fonte ' + o.fonte + '.');
    return linhasParaObjetos(alvo.abas[o.aba], o.linhaCabecalho);
  }

  S.planilha = {
    configurar: configurar,
    lerFonte: lerFonte,
    abrirXlsx: abrirXlsx,
    doPortal: doPortal,
    aoVivoUmaVez: aoVivoUmaVez,
    quandoDoPortal: quandoDoPortal,
    carimbo: carimbo,
    ler: ler,
    linhasParaObjetos: linhasParaObjetos,
    get configurada() { return !!(cfg.url && cfg.chave); }
  };
})(window.Soberano = window.Soberano || {});
