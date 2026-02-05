# Poloniex Scanner ≤ $0,01 (layout moderno + filtro de listagem recente)

## Por que precisa de servidor?
Abrir HTML direto (file://) pode falhar por CORS. Aqui usamos um proxy local (Node/Express).

## Como rodar
1) Instale Node.js (LTS)
2) No terminal dentro da pasta:
   npm install
   npm start
3) Abra:
   http://localhost:5173

## Botões "Novas 7 dias / 30 dias"
O filtro usa o campo `tradableStartTime` retornado pelo endpoint público `/markets` (Reference Data).
Docs: https://api-docs.poloniex.com/spot/api/public/reference-data
