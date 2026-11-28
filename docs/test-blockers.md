# Registro de riscos e bloqueios — Fase de testes

Atualizado após a integração da fundação à branch main. Esta lista não substitui execução/evidências.

## Defeitos/riscos encontrados na revisão de código
- **Saldo exibido no caixa (correção integrada e CI aprovado):** a API calcula usando todos os movimentos da sessão e limita a 30 apenas a lista visual. Ainda revalidar com histórico superior a 30 lançamentos.
- **Concorrência em caixa:** despesas e fechamento dependem de leituras prévias; operações simultâneas podem causar saldo incorreto ou fechamento duplicado. Exigir testes concorrentes e correção antes de usar valores reais.
- **Concorrência em contas a receber (proteção integrada e CI aprovado):** o recebimento agora bloqueia o título dentro da transação, recalcula o saldo atualizado e rejeita pagamentos acima do restante. Validar com duas tentativas simultâneas.
- **Distribuição concorrente:** verificação de estoque e movimentos precisa de proteção contra dois envios simultâneos que consumam o mesmo estoque.
- **Segurança de login:** código ainda não apresenta rate limiting; incluir proteção antes de teste público.
- **RBAC:** validar a separação entre Administrador Geral e Gerente; as APIs administrativas atualmente tratam em geral qualquer usuário não motorista como gerente. Permissões configuráveis parecem não estar aplicadas de forma consistente nos endpoints.
- **Infraestrutura de teste:** banco isolado e preview ainda não foram configurados/comprovados. Foi adicionado o comando `npm run db:test:check`, que só abre conexão quando `APP_ENV=test`, `SESSION_SECRET` é forte e o banco informado se chama exatamente `karlinhabolos_test`; o comando não altera dados. As migrações ainda precisam ser geradas/revisadas e aplicadas somente nesse banco.

## Prioridade
P0 (bloqueia teste com dados reais): isolamento do banco, permissões/segurança, saldo financeiro, concorrência em caixa/recebíveis/estoque.
P1: fluxos funcionais, reconciliação e UX.
P2: exportação, aprimoramentos e conveniência.

## Evidência e saída
Cada cenário deverá registrar: versão/commit, ambiente, dados fictícios, passos, resultado esperado, resultado observado, evidência, gravidade, responsável e reteste.
