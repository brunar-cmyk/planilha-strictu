/**
 * Integração com a Meta Marketing API (Facebook/Instagram Ads).
 *
 * Retorna o custo mensal (spend) das campanhas filtradas por token de programa.
 * O matcher filtra campanhas cujo nome contém "_<PROGRAM_CODE>_<TOKEN>_".
 */

const META_API_VERSION = 'v21.0';

/**
 * Busca spend agrupado por mês para campanhas de um programa.
 *
 * @param {string} programToken    Ex.: 'DAD', 'MPDBSB'.
 * @param {string} inicio          YYYY-MM-DD.
 * @param {string} fim             YYYY-MM-DD.
 * @return {Object<string, number>} Mapa { 'YYYY-MM': valor } em BRL.
 */
function fetchMetaSpendByMonth(programToken, inicio, fim) {
  const token = getProp_('META_ACCESS_TOKEN');
  const accountId = getProp_('META_AD_ACCOUNT_ID');
  const programCode = CONFIG.PROGRAM_CODE;

  const filtro = '_' + programCode + '_' + programToken + '_';
  const filtering = [{
    field: 'campaign.name',
    operator: 'CONTAIN',
    value: filtro
  }];

  const params = {
    level: 'campaign',
    fields: 'campaign_id,campaign_name,spend,date_start,date_stop',
    time_increment: 'monthly',
    time_range: JSON.stringify({ since: inicio, until: fim }),
    filtering: JSON.stringify(filtering),
    limit: '500',
    access_token: token
  };

  const url = 'https://graph.facebook.com/' + META_API_VERSION
    + '/' + accountId + '/insights?' + buildQuery_(params);

  const resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (resp.getResponseCode() >= 400) {
    throw new Error('Meta API erro ' + resp.getResponseCode() + ': ' + resp.getContentText());
  }
  const body = JSON.parse(resp.getContentText());
  const rows = body.data || [];

  const porMes = {};
  rows.forEach(function(r) {
    const ym = (r.date_start || '').substring(0, 7);
    if (!ym) return;
    porMes[ym] = (porMes[ym] || 0) + parseFloat(r.spend || '0');
  });
  return porMes;
}

function buildQuery_(params) {
  return Object.keys(params).map(function(k) {
    return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]);
  }).join('&');
}
