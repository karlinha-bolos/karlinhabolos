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


## Primeiro acesso administrativo

1. Configure `DATABASE_URL` com a conexão TLS do TiDB Cloud.
2. Configure `SESSION_SECRET` com um valor aleatório forte de pelo menos 32 bytes. Não use o texto de exemplo.
3. Gere e revise a migração Drizzle antes de aplicar qualquer alteração ao banco.
4. Depois que a tabela `users` existir, defina `ADMIN_CPF`, `ADMIN_NAME` e `ADMIN_PASSWORD` (mínimo de 12 caracteres), junto com `DATABASE_URL`.
5. Execute `npm run admin:create` uma única vez. O script não altera um CPF já cadastrado.
6. Remova `ADMIN_PASSWORD` do ambiente após a execução.

A senha é armazenada com scrypt e o cookie de sessão é HttpOnly, assinado e com validade de 8 horas. Não coloque segredos no Git.

## Ambiente isolado de testes

**Não use a URL do banco de produção.** Crie no TiDB Cloud um banco separado chamado `karlinhabolos_test` e gere credenciais exclusivas para ele. No ambiente local/Preview, configure:

- `APP_ENV=test`
- `DATABASE_URL`: URL TLS do banco `karlinhabolos_test`
- `SESSION_SECRET`: segredo aleatório exclusivo de pelo menos 32 bytes

Antes de qualquer migração, execute:

```bash
npm run db:test:check
```

O comando valida o marcador de ambiente, o segredo, o nome do banco configurado e o banco efetivamente selecionado pelo servidor. Ele apenas abre e encerra uma conexão; não cria tabelas nem altera dados. Se qualquer validação falhar, o processo é bloqueado.

Somente depois de gerar e revisar os arquivos de migração, e após a conferência do banco isolado, use:

```bash
npm run db:test:migrate
```

Esse comando repete a verificação de segurança antes de chamar o Drizzle. Não configure o ambiente Preview com credenciais de produção. Não execute migrações até que o banco separado esteja criado e confirmado.
