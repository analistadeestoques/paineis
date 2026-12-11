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

    dados.arquivos.forEach(function (a) {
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
    ler: ler,
    linhasParaObjetos: linhasParaObjetos,
    get configurada() { return !!(cfg.url && cfg.chave); }
  };
})(window.Soberano = window.Soberano || {});
