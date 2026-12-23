/* ==========================================================================
   Endereço e chave pública do banco do portal.
   Ficam à vista no código da página, de propósito: a chave pública sozinha
   não abre nada. Toda tabela tem regra de acesso e, sem login, não devolve
   uma linha. A proteção está dentro do Supabase, não neste arquivo.
   ========================================================================== */
window.PORTAL_BANCO = {
  url: 'https://fbywbfnyqpxutbplueza.supabase.co',
  chave: 'sb_publishable_XLVtKvdreFjG66BEeUsXNQ_JJCwPbwZ'
};
