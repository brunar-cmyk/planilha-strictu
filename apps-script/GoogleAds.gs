/**
 * Integração com a Google Ads API.
 *
 * Usa OAuth2 com refresh_token + GAQL para somar custo de campanhas
 * filtradas pelo padrão de nome "_<PROGRAM_CODE>_<TOKEN>_".
 */

const GOOGLE_ADS_API_VERSION = 'v18';

/**
 * Busca custo agrupado por mês para campanhas de um programa no Google Ads.
 *
 * @param {string} programToken Ex.: 'DAD'.
 * @param {string} inicio       YYYY-MM-DD.
 * @param {string} fim          YYYY-MM-DD.
 * @return {Object<string, number>} { 'YYYY-MM': valor } em BRL.
 */
function fetchGoogleSpendByMonth(programToken, inicio, fim) {
  const accessToken = getGoogleAdsAccessToken_();
  const developerToken = getProp_('GOOGLE_ADS_DEVELOPER_TOKEN');
  const customerId = getProp_('GOOGLE_ADS_CUSTOMER_ID');
  const loginCustomerId = getProp_('GOOGLE_ADS_LOGIN_CUSTOMER_ID', true);
  const programCode = CONFIG.PROGRAM_CODE;
  const filtro = '_' + programCode + '_' + programToken + '_';

  const query =
    "SELECT campaign.id, campaign.name, segments.month, metrics.cost_micros " +
    "FROM campaign " +
    "WHERE segments.date BETWEEN '" + inicio + "' AND '" + fim + "' " +
    "AND campaign.name LIKE '%" + filtro + "%'";

  const url = 'https://googleads.googleapis.com/' + GOOGLE_ADS_API_VERSION
    + '/customers/' + customerId + '/googleAds:searchStream';

  const headers = {
    'Authorization': 'Bearer ' + accessToken,
    'developer-token': developerToken,
    'Content-Type': 'application/json'
  };
  if (loginCustomerId) headers['login-customer-id'] = loginCustomerId;

  const resp = UrlFetchApp.fetch(url, {
    method: 'post',
    headers: headers,
    payload: JSON.stringify({ query: query }),
    muteHttpExceptions: true
  });
  if (resp.getResponseCode() >= 400) {
    throw new Error('Google Ads API erro ' + resp.getResponseCode() + ': ' + resp.getContentText());
  }
  const body = JSON.parse(resp.getContentText());

  // searchStream retorna um array de chunks, cada um com results[].
  const porMes = {};
  const chunks = Array.isArray(body) ? body : [body];
  chunks.forEach(function(chunk) {
    (chunk.results || []).forEach(function(r) {
      // segments.month vem como 'YYYY-MM-01'.
      const mesIso = (r.segments && r.segments.month) || '';
      const ym = mesIso.substring(0, 7);
      const micros = parseInt((r.metrics && r.metrics.costMicros) || '0', 10);
      if (!ym) return;
      porMes[ym] = (porMes[ym] || 0) + (micros / 1e6);
    });
  });
  return porMes;
}

/**
 * Troca o refresh_token por um access_token de curta duração.
 */
function getGoogleAdsAccessToken_() {
  const clientId = getProp_('GOOGLE_ADS_CLIENT_ID');
  const clientSecret = getProp_('GOOGLE_ADS_CLIENT_SECRET');
  const refreshToken = getProp_('GOOGLE_ADS_REFRESH_TOKEN');

  const resp = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', {
    method: 'post',
    payload: {
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token'
    },
    muteHttpExceptions: true
  });
  if (resp.getResponseCode() >= 400) {
    throw new Error('Erro ao obter access_token Google: ' + resp.getContentText());
  }
  return JSON.parse(resp.getContentText()).access_token;
}
