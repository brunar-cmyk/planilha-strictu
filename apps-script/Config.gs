/**
 * Configurações da automação de custos de campanhas.
 *
 * IMPORTANTE: NÃO comite tokens reais. Use Script Properties:
 *   Extensões → Apps Script → Projeto → Configurações do projeto → Propriedades do script
 *
 * Propriedades esperadas:
 *   META_ACCESS_TOKEN       - token de longa duração da Graph API (Marketing)
 *   META_AD_ACCOUNT_ID      - id da conta de anúncios Meta (formato: act_1234567890)
 *   GOOGLE_ADS_DEVELOPER_TOKEN
 *   GOOGLE_ADS_CUSTOMER_ID  - id do cliente Google Ads (sem hifens)
 *   GOOGLE_ADS_LOGIN_CUSTOMER_ID - opcional, MCC id (sem hifens)
 *   GOOGLE_ADS_CLIENT_ID
 *   GOOGLE_ADS_CLIENT_SECRET
 *   GOOGLE_ADS_REFRESH_TOKEN
 */

const CONFIG = {
  // Ano/semestre do prefixo das campanhas: _20262_DAD_fundo_...
  // Altere quando virar 2027 etc.
  PROGRAM_CODE: '20262',

  // Mapeia o nome da aba para o token do programa usado no nome da campanha.
  // O matcher procura por "_<PROGRAM_CODE>_<TOKEN>_" no nome da campanha.
  TABS: {
    'DAD':     { token: 'DAD',     periodo: { inicio: '2026-03-11', fim: '2026-07-10' } },
    'MAD':     { token: 'MAD',     periodo: { inicio: '2026-03-11', fim: '2026-07-10' } },
    'MPD BSB': { token: 'MPDBSB',  periodo: { inicio: '2026-03-11', fim: '2026-07-10' } },
    'MPD SP':  { token: 'MPDSP',   periodo: { inicio: '2026-03-11', fim: '2026-07-10' } }
  },

  // Linha do cabeçalho dentro de cada aba (1-indexada).
  HEADER_ROW: 4,

  // Coluna A é o mês. Buscamos a linha pelo nome do mês em inglês (Ex.: "March/2026").
  // A varredura começa em HEADER_ROW + 1 e para na primeira linha vazia ou
  // ao encontrar "TOTAL"/"Planejado"/"Realizado"/"Saldo".
  STOP_LABELS: ['TOTAL', 'Planejado', 'Realizado', 'Saldo'],

  // Locale para formatar mês em inglês (compatível com "March/2026" usado na planilha).
  MONTH_LOCALE: 'en-US',

  // Quando true, o updateRealizado() loga as somas mas não escreve nas células.
  DRY_RUN: false
};

function getProp_(key, opcional) {
  const v = PropertiesService.getScriptProperties().getProperty(key);
  if (!v && !opcional) {
    throw new Error('Propriedade obrigatória ausente: ' + key + '. Configure em Configurações do projeto → Propriedades do script.');
  }
  return v;
}
