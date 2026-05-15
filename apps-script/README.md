# Automação de Custos – IDP Stricto

Scripts para o Google Apps Script que automatizam a planilha **Controle Orçamentário 2026**:

- Puxam o **custo realizado** das campanhas do **Meta Ads** (Facebook/Instagram) e do **Google Ads**.
- Atualizam as colunas **Google Realizado** e **Meta Realizado** das abas **DAD**, **MAD**, **MPD BSB** e **MPD SP**.
- Removem as colunas **Google Planejado** e **Meta Planejado** dessas abas.
- Podem rodar automaticamente todos os dias via trigger.

A automação assume que as campanhas seguem o padrão de nomenclatura já usado na coluna **Observações** da planilha, por exemplo:

```
_20262_DAD_fundo_Atribuição-Padrão_
_20262_MAD_fundo_Principal_
_20262_MPDBSB_fundo_LP2_
_20262_MPDSP_fundo_Atribuição-Padrão_
```

O matcher procura por `_<PROGRAM_CODE>_<TOKEN>_` (ex.: `_20262_DAD_`) no nome da campanha.

## Arquivos

| Arquivo            | Função |
|--------------------|--------|
| `appsscript.json`  | Manifesto do projeto Apps Script (timezone + escopos OAuth). |
| `Config.gs`        | Mapeamento aba → token de programa, período e ler Script Properties. |
| `Codigo.gs`        | Orquestração: detecta layout, atualiza Realizado, remove Planejado, cria trigger. |
| `MetaAds.gs`       | Cliente da Meta Marketing API. |
| `GoogleAds.gs`     | Cliente da Google Ads API (OAuth2 + GAQL). |

## Como instalar

1. Abra a planilha no Google Sheets.
2. **Extensões → Apps Script**.
3. Copie cada arquivo deste diretório para o editor (mantendo os nomes). Substitua o `Code.gs` inicial pelo `Codigo.gs`.
4. **Configurações do projeto → Propriedades do script**, e cadastre:

   | Propriedade | Descrição |
   |---|---|
   | `META_ACCESS_TOKEN` | Token de longa duração da Graph API (permissão `ads_read`). |
   | `META_AD_ACCOUNT_ID` | Conta de anúncios Meta, formato `act_1234567890`. |
   | `GOOGLE_ADS_DEVELOPER_TOKEN` | Developer token aprovado no Google Ads. |
   | `GOOGLE_ADS_CUSTOMER_ID` | ID do cliente Google Ads, **sem hifens**. |
   | `GOOGLE_ADS_LOGIN_CUSTOMER_ID` | (opcional) ID do MCC, sem hifens. |
   | `GOOGLE_ADS_CLIENT_ID` | OAuth client_id. |
   | `GOOGLE_ADS_CLIENT_SECRET` | OAuth client_secret. |
   | `GOOGLE_ADS_REFRESH_TOKEN` | Refresh token gerado para o usuário com acesso à conta. |

5. **Salvar** e **Executar** uma vez `updateRealizado` para aceitar os escopos OAuth (`spreadsheets` + `script.external_request`).
6. Volte para a planilha, recarregue, e use o menu **Custos**:
   - **Atualizar Realizado (Meta + Google)** — roda sob demanda.
   - **Remover colunas "Planejado"** — execute uma única vez (é idempotente).
   - **Agendar atualização diária** — cria um trigger diário às 06:00 BRT.

## Ajustes comuns

- **Mudou o semestre?** Atualize `CONFIG.PROGRAM_CODE` em `Config.gs` (ex.: `'20271'`).
- **Período do programa diferente por aba?** Edite `CONFIG.TABS[<aba>].periodo`.
- **Quer testar sem escrever na planilha?** Defina `CONFIG.DRY_RUN = true`. O script imprime os totais em **Visualizar → Logs**.
- **Tokens de campanha diferentes?** Em `Config.gs`, `CONFIG.TABS` mapeia o nome da aba para o token usado no nome da campanha. `MPD BSB` → `MPDBSB` e `MPD SP` → `MPDSP` (sem espaço).

## Boas práticas

- Tokens **nunca** são gravados no código — só em Script Properties.
- O script preserva fórmulas das colunas **Saldo** e **/Dia**, escrevendo somente nas células de **Realizado**.
- `removerPlanejado()` apaga colunas pelo **título do cabeçalho**, então continua funcionando mesmo se a posição mudar.
- Se uma aba não existir ou não tiver cabeçalho esperado, ela é silenciosamente pulada (sem quebrar as outras).
