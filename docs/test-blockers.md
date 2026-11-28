# Registro de riscos e bloqueios — Fase de testes

Atualizado na preparação da fase de testes. Esta lista não substitui execução/evidências.

## Defeitos/riscos encontrados na revisão de código
- **Saldo exibido no caixa pode estar incorreto:** a API carrega somente os 30 movimentos mais recentes e usa essa amostra para calcular o saldo da sessão. O cálculo deve usar o histórico completo (ou saldo acumulado confiável), mantendo apenas os 30 na lista visual.
- **Concorrência em caixa:** despesas e fechamento dependem de leituras prévias; operações simultâneas podem causar saldo incorreto ou fechamento duplicado. Exigir testes concorrentes e correção antes de usar valores reais.
- **Concorrência em contas a receber:** pagamentos calculam saldo a partir de uma leitura anterior e atualizam título sem bloqueio/condição de saldo; risco de dois pagamentos concorrentes excederem o total.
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
