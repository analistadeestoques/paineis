/* ==========================================================================
   Soberano.formato: formatação padrão de todos os painéis.
   Valores sempre em R$ e datas sempre em dd/mm/aaaa.
   ========================================================================== */
(function (S) {
  'use strict';

  var TRACO = '—'; // exibido quando não há valor

  var fmtMoeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  var cacheNumero = {};
  function fmtNumero(casas) {
    if (!cacheNumero[casas]) {
      cacheNumero[casas] = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
    }
    return cacheNumero[casas];
  }
  function vazio(v) { return v === null || v === undefined || v === '' || (typeof v === 'number' && isNaN(v)); }
  // Intl usa espaço não separável; troca por espaço comum para copiar/colar sem surpresa.
  function limpa(txt) { return txt.replace(/ | /g, ' '); }

  /** 1234.5 → "R$ 1.234,50" */
  function moeda(v) {
    if (vazio(v)) return TRACO;
    return limpa(fmtMoeda.format(Number(v)));
  }

  /** 1234.5 → "1.235" (casas = 0) ou "1.234,50" (casas = 2) */
  function numero(v, casas) {
    if (vazio(v)) return TRACO;
    return limpa(fmtNumero(casas || 0).format(Number(v)));
  }

  /** fração → percentual: 0.123 → "12,3%" */
  function percentual(v, casas) {
    if (vazio(v)) return TRACO;
    return numero(Number(v) * 100, casas === undefined ? 1 : casas) + '%';
  }

  function dois(n) { return (n < 10 ? '0' : '') + n; }

  /** Date | "aaaa-mm-dd" | "dd/mm/aaaa" → "dd/mm/aaaa" */
  function data(d) {
    var dt = d instanceof Date ? d : lerDataBR(d);
    if (!dt || isNaN(dt.getTime())) return TRACO;
    return dois(dt.getDate()) + '/' + dois(dt.getMonth() + 1) + '/' + dt.getFullYear();
  }

  /**
   * Lê número vindo de planilha. Aceita número, "R$ 1.234,56", "1.234,56",
   * "1234,56", "1.234" (milhar BR) e "1234.56" (formato de exportação).
   * Devolve null se não for número.
   */
  function lerNumeroBR(txt) {
    if (typeof txt === 'number') return isNaN(txt) ? null : txt;
    if (vazio(txt)) return null;
    var s = String(txt).replace(/R\$/i, '').replace(/[\s  ]/g, '');
    var negativo = /^\(.*\)$/.test(s); // (123,45) = negativo
    if (negativo) s = s.slice(1, -1);
    if (s.indexOf(',') >= 0) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) {
      s = s.replace(/\./g, ''); // "1.234" = mil duzentos e trinta e quatro
    }
    var n = Number(s);
    if (isNaN(n)) return null;
    return negativo ? -n : n;
  }

  /** Lê data "dd/mm/aaaa" (ou "aaaa-mm-dd") como data local. Devolve null se inválida. */
  function lerDataBR(txt) {
    if (txt instanceof Date) return txt;
    if (vazio(txt)) return null;
    var s = String(txt).trim(), m, dt;
    if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) {
      dt = new Date(+m[3], +m[2] - 1, +m[1]);
      if (dt.getMonth() !== +m[2] - 1) return null; // ex.: 31/02
      return dt;
    }
    if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) {
      return new Date(+m[1], +m[2] - 1, +m[3]);
    }
    return null;
  }

  S.formato = {
    moeda: moeda,
    numero: numero,
    percentual: percentual,
    data: data,
    lerNumeroBR: lerNumeroBR,
    lerDataBR: lerDataBR
  };
})(window.Soberano = window.Soberano || {});
