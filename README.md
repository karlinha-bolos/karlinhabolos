# Bolos da Karlinha

Sistema web de gestão, PDV, produção, estoque, distribuição, entregas e financeiro para uma fábrica de bolos.

## Stack
- Next.js + React + TypeScript
- Tailwind CSS
- TiDB Cloud (MySQL) + Drizzle ORM
- Deploy na Vercel

## Desenvolvimento

```bash
npm install
cp .env.example .env.local
npm run dev
```

Configure `DATABASE_URL` com a conexão TLS do TiDB Cloud antes de habilitar os módulos persistidos.

## Regras operacionais já definidas
- Somente bolos vendidos geram receita.
- Bolos vencidos retirados em trocas são registrados como perdas, sem receita.
- Bolos bons que retornam voltam ao estoque disponível, sem receita nem perda, podendo ser redistribuídos após conferência de validade e qualidade.
- O controle operacional de quantidade é por tamanho (pequeno/grande); sabor permanece identificado nos registros de produto, venda e produção.
- Clientes podem pagar à vista ou faturado.
- Há caixa da fábrica e caixa individual por motorista.
- Fechamento do motorista ocorre no fim do expediente.
- Funcionalidades aprovadas como “PERFEITO” não devem sofrer alterações comportamentais sem autorização.

## Segurança
Nunca commitar `.env.local`, credenciais, tokens ou senhas.
