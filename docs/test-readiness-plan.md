# Plano de preparação e execução de testes — Bolos da Karlinha

## Status
- Código-base integrado em `main`; branch de trabalho atual: `test-environment/guardrails`. Ambiente de teste ainda não configurado; sem autorização para produção.
- CI de typecheck e build passou no commit integrado à `main`; isso não substitui testes funcionais.
- Não usar dados reais de clientes, motoristas ou finanças durante o teste.
- Não aplicar migrations ao TiDB de produção, não fazer deploy público e não mesclar PR sem autorização.

## Pré-condições para iniciar
1. Criar banco TiDB separado com nome `karlinhabolos_test` (nunca apontar para o banco real). O script `npm run db:test:check` valida o nome do banco, `APP_ENV=test`, o segredo de sessão e a conexão sem escrever dados.
2. Configurar secrets exclusivos de teste (`DATABASE_URL`, `SESSION_SECRET`, HTTPS/preview).
3. Confirmar que preview/deploy está protegido e não indexado publicamente.
4. Gerar/revisar as migrations Drizzle que ainda não estão versionadas e aplicá-las apenas no banco de testes; conferir schema.
5. Criar usuário administrador fictício e usuários de gerente/motoristas de teste.
6. Criar caixa da fábrica, caixas de motorista, clientes, sabores, receitas, ingredientes e estoque fictícios.
7. Garantir reset/limpeza de dados de teste e backup do banco de teste.
8. Registrar versão/commit testado e resultado de cada cenário.

## Roteiro funcional

### A. Login e permissões
- [ ] Login com CPF e senha válidos.
- [ ] CPF inválido, senha incorreta, usuário inativo: negar acesso.
- [ ] Logout invalida sessão.
- [ ] Sessão expirada/inválida: negar acesso.
- [ ] Motorista não acessa endpoints ou dados administrativos/de outro motorista.
- [ ] Gerente não executa funções reservadas ao administrador geral (validar RBAC).
- [ ] Requisições inválidas, JSON malformado e tentativas repetidas são tratadas com segurança.

### B. Cadastro e gestão
- [ ] CRUD de clientes, produtos/tamanhos, sabores, motoristas, veículos.
- [ ] CPF único e validação de dados.
- [ ] Preço geral e preço específico de cliente.
- [ ] Metas de estoque por cliente/tamanho.
- [ ] Registro de alterações no audit log.

### C. Ingredientes, receitas e produção
- [ ] Entrada de compra e cálculo de estoque/unidade.
- [ ] Ajuste, perda e consumo registram movimentação.
- [ ] Limite mínimo e alertas.
- [ ] Receita por sabor/tamanho, rendimento e custo.
- [ ] Produção usa receita ativa e consumo proporcional.
- [ ] Produção bloqueia falta de ingredientes.
- [ ] Lote, validade e estoque de bolos por tamanho.
- [ ] Conferir cálculos e consistência em operações simultâneas.

### D. Distribuição e motorista
- [ ] Planejar carga pequena/grande por motorista e data.
- [ ] Estoque insuficiente bloqueia distribuição.
- [ ] Distribuição duplica? Deve ser bloqueada para mesma data/motorista.
- [ ] Carga altera estoque e audit log.
- [ ] Motorista visualiza somente sua carga e dados pertinentes.
- [ ] Fluxo mobile: telas, botões, leitura e envio de dados.
- [ ] Mensagens: exibição e confirmação de leitura.
- [ ] Verificar comportamento offline e reconciliação (se funcionalidade estiver habilitada).

### E. Fechamento, vendas, trocas e retornos
- [ ] Informar venda consolidada total, sem detalhamento por sabor/cliente/tamanho.
- [ ] Recebimentos cash/Pix/faturado conciliam com total, com justificativa para diferença.
- [ ] Trocas são perdas e não receita.
- [ ] Retornos não geram receita nem perda; retorno reutilizável depende de conferência/aprovação e validade original.
- [ ] Retorno impróprio/vencido não volta ao estoque.
- [ ] Combinações e quantidades inválidas são rejeitadas.
- [ ] Fechamento, revisão, solicitação de correção e reenvio.
- [ ] Não duplicar movimentos de caixa/estoque ao corrigir ou reprocessar.

### F. Caixa e contas a receber
- [ ] Abrir sessão, entradas, despesas e fechar sessão.
- [ ] Saldo insuficiente impede despesa.
- [ ] Caixa de motorista e caixa da fábrica separados.
- [ ] Abastecimento/retirada respeita teto de R$100 e desconta dinheiro físico.
- [ ] Faturado gera título; não aparece como dinheiro físico.
- [ ] Nota/título: cliente, descrição, valor, vencimento.
- [ ] Recebimento parcial e total; cash e Pix; saldo/status correto.
- [ ] Recebimento em cash exige caixa aberto e lança movimento.
- [ ] Impedir pagamento acima do saldo, duplicidade e concorrência/race condition.
- [ ] Auditoria de todas as movimentações.

### G. Relatórios e reconciliação
- [ ] Filtros por período.
- [ ] Venda total, cash, Pix, faturado, despesas/combustível, trocas, retornos.
- [ ] Estoque conciliado com movimentos.
- [ ] Contas em aberto, parcialmente pagas, pagas e vencidas.
- [ ] Totais reconciliados com fechamentos aprovados e lançamentos.
- [ ] Conferir período, timezone e datas de vencimento.
- [ ] Exportação PDF/Excel (se disponível) e qualidade dos arquivos.

### H. Segurança, estabilidade e usabilidade
- [ ] Revisão de rate limit no login e endpoints sensíveis.
- [ ] Proteção contra CSRF, abuso e concorrência em saldos/estoque.
- [ ] Cookie de sessão, segredo, HTTPS e cabeçalhos.
- [ ] Inputs validados no servidor; mensagens sem expor detalhes/segredos.
- [ ] Audit trail consistente.
- [ ] Navegação desktop e mobile, estados de erro, loading e vazio.
- [ ] Backup e restauração testados em ambiente de teste.

## Critérios de aprovação
- Nenhum defeito crítico/alto aberto em segurança, estoque, caixa, faturamento ou isolamento entre motoristas.
- Todos os cenários prioritários executados com evidências e valores conciliados.
- CI verde no commit candidato.
- Testes de banco isolado e restauração concluídos.
- Usuário valida protótipo/testes antes de qualquer autorização de produção.

## Pendências identificadas antes de testes completos
- Construir suíte de testes automatizados (unitários/integrados e smoke test).
- Criar e fornecer credenciais de um banco TiDB exclusivo chamado `karlinhabolos_test`; ainda não há credenciais de teste disponíveis no repositório.
- Configurar secrets exclusivos no ambiente Preview da Vercel e confirmar proteção de acesso; ainda não foi comprovado acesso à configuração Vercel.
- Revisar RBAC, rate limit, CSRF e isolamento de dados.
- Revisar concorrência em movimentos de estoque, caixa e contas a receber.
- Confirmar ambiente de preview protegido e banco isolado.
- Confirmar migrations e plano de rollback.
