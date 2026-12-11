/* ==========================================================================
   Soberano.filtroTopo: linha de filtros (listas de seleção) no topo do painel.
   Cada painel só monta os filtros que foram pedidos para ele.

   Uso:
     const filtro = Soberano.filtroTopo({
       filtros: [
         { id: 'mes', rotulo: 'Mês', opcoes: [{ valor: '2026-11', rotulo: 'Nov/2026' }, ...], valor: '2026-11' },
         { id: 'setor', rotulo: 'Setor', opcoes: ['Bar da Piscina', 'Cozinha'] }
       ],
       onChange: (valores) => desenhar(valores)   // { mes: '2026-11', setor: 'Cozinha' }
     });
     filtro.valores();                 // lê os valores atuais
     filtro.definirOpcoes('mes', [...]) // troca as opções (ex.: depois de Atualizar)
   ========================================================================== */
(function (S) {
  'use strict';

  function normaliza(op) {
    return typeof op === 'object' && op !== null ? op : { valor: String(op), rotulo: String(op) };
  }

  function preencher(select, opcoes, valorAtual) {
    select.innerHTML = '';
    (opcoes || []).map(normaliza).forEach(function (op) {
      var o = document.createElement('option');
      o.value = op.valor;
      o.textContent = op.rotulo;
      select.appendChild(o);
    });
    if (valorAtual !== undefined && valorAtual !== null) {
      var existe = Array.prototype.some.call(select.options, function (o) { return o.value === String(valorAtual); });
      if (existe) select.value = String(valorAtual);
    }
  }

  function filtroTopo(cfg) {
    var c = cfg || {};
    var box = document.createElement('div');
    box.className = 'sb-filtro';
    var selects = {};

    function valores() {
      var v = {};
      Object.keys(selects).forEach(function (id) { v[id] = selects[id].value; });
      return v;
    }

    (c.filtros || []).forEach(function (f) {
      var label = document.createElement('label');
      var span = document.createElement('span');
      span.textContent = f.rotulo;
      var select = document.createElement('select');
      select.name = f.id;
      preencher(select, f.opcoes, f.valor);
      select.addEventListener('change', function () {
        if (typeof c.onChange === 'function') c.onChange(valores());
      });
      selects[f.id] = select;
      label.appendChild(span);
      label.appendChild(select);
      box.appendChild(label);
    });

    box.valores = valores;
    box.definirOpcoes = function (id, opcoes) {
      var s = selects[id];
      if (s) preencher(s, opcoes, s.value);
    };
    return box;
  }

  S.filtroTopo = filtroTopo;
})(window.Soberano = window.Soberano || {});
