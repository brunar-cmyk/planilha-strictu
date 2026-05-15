/**
 * Automação de Controle Orçamentário – IDP Stricto.
 *
 * Funções expostas (executar pelo menu da planilha ou diretamente):
 *   onOpen()              - cria o menu "Custos" ao abrir a planilha.
 *   updateRealizado()     - atualiza colunas "Google Realizado" e "Meta Realizado"
 *                            de DAD, MAD, MPD BSB e MPD SP.
 *   removerPlanejado()    - apaga as colunas "Google Planejado" e "Meta Planejado".
 *   instalarTriggerDiario() - agenda updateRealizado() para rodar diariamente.
 *
 * Estrutura esperada das abas (após removerPlanejado):
 *   A: Mês (ex.: "March/2026")
 *   B: Google Realizado
 *   C: Google Saldo
 *   D: Google/Dia
 *   E: Meta Realizado
 *   F: Meta Saldo
 *   G: Meta/Dia
 *   H: Observações
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Custos')
    .addItem('Atualizar Realizado (Meta + Google)', 'updateRealizado')
    .addSeparator()
    .addItem('Remover colunas "Planejado"', 'removerPlanejado')
    .addItem('Agendar atualização diária', 'instalarTriggerDiario')
    .addToUi();
}

/**
 * Lê custos do Meta e do Google Ads e escreve nas células "Realizado"
 * das abas configuradas em CONFIG.TABS.
 */
function updateRealizado() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const logs = [];

  Object.keys(CONFIG.TABS).forEach(function(tabName) {
    const cfg = CONFIG.TABS[tabName];
    const sheet = ss.getSheetByName(tabName);
    if (!sheet) {
      logs.push('[' + tabName + '] aba não encontrada, pulando.');
      return;
    }
    const layout = detectLayout_(sheet);
    if (!layout.googleRealizadoCol || !layout.metaRealizadoCol) {
      logs.push('[' + tabName + '] cabeçalho "Realizado" não encontrado, pulando.');
      return;
    }
    const linhasPorMes = mapearLinhasPorMes_(sheet, layout);

    const metaPorMes = fetchMetaSpendByMonth(cfg.token, cfg.periodo.inicio, cfg.periodo.fim);
    const googlePorMes = fetchGoogleSpendByMonth(cfg.token, cfg.periodo.inicio, cfg.periodo.fim);

    Object.keys(linhasPorMes).forEach(function(ym) {
      const linha = linhasPorMes[ym];
      const meta = metaPorMes[ym] || 0;
      const google = googlePorMes[ym] || 0;
      logs.push('[' + tabName + '] ' + ym + ' linha ' + linha
        + ' → Google R$ ' + google.toFixed(2)
        + ' | Meta R$ ' + meta.toFixed(2));
      if (CONFIG.DRY_RUN) return;
      sheet.getRange(linha, layout.googleRealizadoCol).setValue(google);
      sheet.getRange(linha, layout.metaRealizadoCol).setValue(meta);
    });
  });

  const msg = logs.join('\n') || 'Nada a atualizar.';
  Logger.log(msg);
  if (!CONFIG.DRY_RUN) {
    try { SpreadsheetApp.getActive().toast('Realizado atualizado. Veja Logs (Ctrl+Enter).', 'Custos', 5); } catch (e) {}
  }
}

/**
 * Apaga as colunas "Google Planejado" e "Meta Planejado" das abas configuradas.
 * É idempotente: se não encontrar a coluna, ignora.
 */
function removerPlanejado() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(CONFIG.TABS).forEach(function(tabName) {
    const sheet = ss.getSheetByName(tabName);
    if (!sheet) return;
    // Apagar em ordem decrescente para não deslocar índices das colunas restantes.
    const cabecalhos = sheet.getRange(CONFIG.HEADER_ROW, 1, 1, sheet.getLastColumn()).getValues()[0];
    const alvos = [];
    cabecalhos.forEach(function(h, i) {
      const txt = String(h || '').trim().toLowerCase();
      if (txt === 'google planejado' || txt === 'meta planejado') alvos.push(i + 1);
    });
    alvos.sort(function(a, b) { return b - a; }).forEach(function(col) {
      sheet.deleteColumn(col);
    });
  });
  try { SpreadsheetApp.getActive().toast('Colunas "Planejado" removidas.', 'Custos', 5); } catch (e) {}
}

/**
 * Cria um trigger diário (06:00 BRT) para updateRealizado().
 * Remove triggers anteriores da mesma função para evitar duplicidade.
 */
function instalarTriggerDiario() {
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === 'updateRealizado') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('updateRealizado')
    .timeBased()
    .atHour(6)
    .everyDays(1)
    .inTimezone('America/Sao_Paulo')
    .create();
  try { SpreadsheetApp.getActive().toast('Trigger diário 06:00 BRT criado.', 'Custos', 5); } catch (e) {}
}

/* ------------ Helpers de layout ------------ */

/**
 * Detecta dinamicamente as colunas a partir do cabeçalho na linha CONFIG.HEADER_ROW.
 * Funciona tanto antes quanto depois de remover as colunas "Planejado".
 */
function detectLayout_(sheet) {
  const lastCol = Math.max(1, sheet.getLastColumn());
  const header = sheet.getRange(CONFIG.HEADER_ROW, 1, 1, lastCol).getValues()[0];
  const layout = { mesCol: 1 };
  header.forEach(function(h, i) {
    const t = String(h || '').trim().toLowerCase();
    if (t === 'mês' || t === 'mes') layout.mesCol = i + 1;
    if (t === 'google realizado') layout.googleRealizadoCol = i + 1;
    if (t === 'meta realizado') layout.metaRealizadoCol = i + 1;
  });
  return layout;
}

/**
 * Lê a coluna de mês e devolve { 'YYYY-MM': numeroDaLinha }.
 * Para na primeira linha vazia ou em rótulos como TOTAL/Planejado/Realizado/Saldo.
 */
function mapearLinhasPorMes_(sheet, layout) {
  const start = CONFIG.HEADER_ROW + 1;
  const lastRow = sheet.getLastRow();
  const valores = sheet.getRange(start, layout.mesCol, Math.max(1, lastRow - start + 1), 1).getValues();
  const mapa = {};
  for (var i = 0; i < valores.length; i++) {
    const cell = valores[i][0];
    if (cell === '' || cell === null) break;
    const txt = String(cell).trim();
    if (CONFIG.STOP_LABELS.indexOf(txt) !== -1) break;
    const ym = parseMesParaYYYYMM_(cell);
    if (ym) mapa[ym] = start + i;
  }
  return mapa;
}

/**
 * Converte "March/2026" ou um Date para "YYYY-MM".
 */
function parseMesParaYYYYMM_(valor) {
  if (valor instanceof Date) {
    return Utilities.formatDate(valor, 'America/Sao_Paulo', 'yyyy-MM');
  }
  const m = String(valor).trim().match(/^([A-Za-zçÇãÃéÉ]+)[\/\s-](\d{4})$/);
  if (!m) return null;
  const mesNome = m[1];
  const ano = m[2];
  const MESES_EN = ['january','february','march','april','may','june','july','august','september','october','november','december'];
  const MESES_PT = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  const lower = mesNome.toLowerCase();
  var idx = MESES_EN.indexOf(lower);
  if (idx === -1) idx = MESES_PT.indexOf(lower);
  if (idx === -1) return null;
  return ano + '-' + (idx + 1 < 10 ? '0' : '') + (idx + 1);
}
