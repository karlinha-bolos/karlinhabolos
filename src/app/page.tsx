const metrics = [
  { label: "Vendas do dia", value: "R$ 0,00", detail: "Aguardando movimentações", icon: "🧁" },
  { label: "Pedidos em aberto", value: "0", detail: "Nenhum pedido registrado", icon: "📋" },
  { label: "Motoristas em rota", value: "0", detail: "Nenhuma saída registrada", icon: "🚚" },
  { label: "Contas a receber", value: "R$ 0,00", detail: "Sem lançamentos", icon: "💗" },
];

export default function Home() {
  return (
    <main className="min-h-screen p-5 md:p-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-rose-100 bg-white p-6 shadow-sm">
          <div><p className="text-sm font-semibold tracking-wide text-rose-500">GESTÃO • PRODUÇÃO • DISTRIBUIÇÃO</p><h1 className="mt-1 text-3xl font-bold">Bolos da Karlinha <span aria-hidden>🧁</span></h1><p className="mt-2 text-sm text-stone-500">Seu negócio organizado, do forno até a entrega.</p></div>
          <span className="rounded-full bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700">Painel administrativo</span>
        </header>
        <section aria-labelledby="overview-title"><div className="mb-4"><h2 id="overview-title" className="text-xl font-bold">Visão geral</h2><p className="text-sm text-stone-500">Resumo operacional — os indicadores serão conectados aos dados reais nas próximas etapas.</p></div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{metrics.map((item) => <article key={item.label} className="rounded-2xl border border-rose-100 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm text-stone-500">{item.label}</p><span className="text-2xl">{item.icon}</span></div><p className="mt-4 text-2xl font-bold">{item.value}</p><p className="mt-1 text-xs text-stone-400">{item.detail}</p></article>)}</div>
        </section>
        <section className="mt-8 rounded-3xl border border-dashed border-rose-200 bg-white/70 p-8 text-center"><div className="text-4xl">🍰</div><h2 className="mt-3 text-lg font-semibold">Vamos construir com segurança</h2><p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-stone-500">Esta é a fundação visual do sistema. Os módulos serão ativados por etapas, com banco de dados, permissões e testes antes de cada aprovação.</p></section>
        <footer className="mt-8 text-center text-xs text-stone-400">Bolos da Karlinha · Sistema de Gestão</footer>
      </div>
    </main>
  );
}
