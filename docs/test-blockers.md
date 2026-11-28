# Registro de riscos e bloqueios — Fase de testes

Atualizado na preparação da fase de testes. Esta lista não substitui execução/evidências.

## Defeitos/riscos encontrados na revisão de código
- **Saldo exibido no caixa (correção submetida, CI pendente):** a API agora calcula usando todos os movimentos da sessão e limita a 30 apenas a lista visual. Revalidar com histórico superior a 30 lançamentos.
- **Concorrência em caixa:** despesas e fechamento dependem de leituras prévias; operações simultâneas podem causar saldo incorreto ou fechamento duplicado. Exigir testes concorrentes e correção antes de usar valores reais.
- **Concorrência em contas a receber (proteção submetida, CI pendente):** o recebimento agora bloqueia o título dentro da transação, recalcula o saldo atualizado e rejeita pagamentos acima do restante. Validar com duas tentativas simultâneas.
- **Distribuição concorrente:** verificação de estoque e movimentos precisa de proteção contra dois envios simultâneos que consumam o mesmo estoque.
- **Segurança de login:** código ainda não apresenta rate limiting; incluir proteção antes de teste público.
- **RBAC:** validar a separação entre Administrador Geral e Gerente; as APIs administrativas atualmente tratam em geral qualquer usuário não motorista como gerente. Permissões configuráveis parecem não estar aplicadas de forma consistente nos endpoints.
- **Infraestrutura de teste:** preview e banco isolado ainda precisam ser comprovados. Não apontar teste para banco real.

## Prioridade
P0 (bloqueia teste com dados reais): isolamento do banco, permissões/segurança, saldo financeiro, concorrência em caixa/recebíveis/estoque.
P1: fluxos funcionais, reconciliação e UX.
P2: exportação, aprimoramentos e conveniência.

## Evidência e saída
Cada cenário deverá registrar: versão/commit, ambiente, dados fictícios, passos, resultado esperado, resultado observado, evidência, gravidade, responsável e reteste.
