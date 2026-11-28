"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity, ArrowDownLeft, ArrowUpRight, Bell, CakeSlice, CalendarDays,
  ChevronDown, ChevronLeft, ChevronRight, CircleHelp, ClipboardList,
  CreditCard, Factory, LayoutDashboard, LogOut, Menu, MessageSquare,
  Package, Search, Settings, ShoppingBag, Truck, Users, Wallet,
} from "lucide-react";

const navigation = [
  { title: "Visão geral", icon: LayoutDashboard, items: ["Painel administrativo"] },
  { title: "Operação", icon: Activity, items: ["Vendas", "Distribuição", "Fechamento diário", "Rotas e clientes"] },
  { title: "Produção e estoque", icon: Factory, items: ["Produção", "Estoque de bolos", "Ingredientes", "Receitas e custos"] },
  { title: "Cadastros", icon: ClipboardList, items: ["Produtos e sabores", "Clientes", "Motoristas e veículos", "Usuários e permissões"] },
  { title: "Financeiro", icon: Wallet, items: ["Caixas", "Contas a receber", "Despesas", "Relatórios financeiros"] },
  { title: "Comunicação", icon: MessageSquare, items: ["Mensagens aos motoristas"] },
];

const metrics = [
  { label: "Vendas de hoje", value: "R$ 0,00", note: "Nenhuma venda lançada", icon: ShoppingBag, tone: "rose" },
  { label: "Em distribuição", value: "0", note: "Motoristas em rota", icon: Truck, tone: "violet" },
  { label: "Estoque disponível", value: "0", note: "Bolos — todos os tamanhos", icon: Package, tone: "amber" },
  { label: "A receber", value: "R$ 0,00", note: "Nenhum título em aberto", icon: CreditCard, tone: "emerald" },
];

const quickActions = [
  { label: "Registrar venda", icon: ShoppingBag, section: "Vendas" },
  { label: "Nova produção", icon: CakeSlice, section: "Produção" },
  { label: "Saída de motorista", icon: Truck, section: "Distribuição" },
  { label: "Enviar mensagem", icon: MessageSquare, section: "Mensagens aos motoristas" },
];

export default function AdminDashboard() {
  const router = useRouter();
  const [active, setActive] = useState("Painel administrativo");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");

  const choose = (item: string) => {
    if (item === "Contas a receber") { router.push("/contas-a-receber"); setMobileOpen(false); return; }
    if (item === "Relatórios financeiros" || item === "Relatórios") { router.push("/relatorios"); setMobileOpen(false); return; }
    if (item === "Clientes" || item === "Produtos e sabores" || item === "Motoristas e veículos" || item === "Distribuição" || item === "Fechamento diário" || item === "Caixas" || item === "Ingredientes" || item === "Produção" || item === "Estoque de bolos" || item === "Receitas e custos") {
      router.push(item === "Clientes" ? "/clientes" : item === "Produtos e sabores" ? "/produtos" : item === "Motoristas e veículos" ? "/motoristas" : item === "Distribuição" ? "/distribuicao" : item === "Fechamento diário" ? "/fechamentos" : item === "Ingredientes" ? "/ingredientes" : item === "Produção" || item === "Estoque de bolos" ? "/producao" : item === "Receitas e custos" ? "/receitas" : "/caixas");
      setMobileOpen(false);
      return;
    }
    setActive(item);
    setMobileOpen(false);
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-[#f8f7f8] text-[#29232b]">
      <aside className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-[#eee8ed] bg-white transition-all duration-200 ${collapsed ? "w-[84px]" : "w-[260px]"} ${mobileOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0`}>
        <div className="flex h-[82px] items-center gap-3 border-b border-[#f1edf0] px-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#fbe8ef] text-[#c34e79]"><CakeSlice size={22}/></div>
          {!collapsed && <div className="min-w-0"><p className="truncate text-[15px] font-extrabold tracking-tight">Bolos da Karlinha</p><p className="text-[11px] text-[#9a8e98]">Gestão & distribuição</p></div>}
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-5">
          {!collapsed && <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.16em] text-[#b2a7b0]">Menu principal</p>}
          <nav className="space-y-2">
            {navigation.map((group) => {
              const Icon = group.icon;
              const selected = group.items.includes(active);
              return <div key={group.title}>
                <button onClick={() => choose(group.items[0])} title={collapsed ? group.title : undefined} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold transition ${selected ? "bg-[#fbeaf0] text-[#bd4d76]" : "text-[#756b75] hover:bg-[#faf5f8] hover:text-[#bd4d76]"}`}>
                  <Icon size={18} className="shrink-0"/>{!collapsed && <><span className="flex-1">{group.title}</span><ChevronDown size={14}/></>}
                </button>
                {!collapsed && <div className="ml-4 mt-1 space-y-1 border-l border-[#eee7ec] pl-4">
                  {group.items.map((item) => <button key={item} onClick={() => choose(item)} className={`block w-full rounded-lg px-3 py-2 text-left text-[12px] transition ${active === item ? "bg-[#fff3f6] font-bold text-[#bd4d76]" : "text-[#8d828c] hover:text-[#bd4d76]"}`}>{item}</button>)}
                </div>}
              </div>;
            })}
          </nav>
        </div>
        <div className="border-t border-[#f1edf0] p-3">
          <button onClick={() => choose("Configurações")} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-[13px] font-medium text-[#817681] hover:bg-[#faf5f8]"><Settings size={18}/>{!collapsed && "Configurações"}</button>
          <div className="mt-2 flex items-center gap-3 rounded-xl bg-[#faf7f9] p-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#ead9e2] text-xs font-bold text-[#8f4666]">AG</div>
            {!collapsed && <div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">Administração</p><p className="text-[10px] text-[#9c909b]">Acesso administrativo</p></div>}
            {!collapsed && <button onClick={logout} aria-label="Sair do sistema" title="Sair" className="rounded-lg p-1 text-[#a99da7] hover:bg-white hover:text-[#bd4d76]"><LogOut size={16}/></button>}
          </div>
        </div>
        <button onClick={() => setCollapsed(!collapsed)} className="absolute -right-3 top-[92px] hidden h-7 w-7 items-center justify-center rounded-full border border-[#eee8ed] bg-white text-[#897d88] shadow-sm lg:flex">{collapsed ? <ChevronRight size={15}/> : <ChevronLeft size={15}/>}</button>
      </aside>

      {mobileOpen && <button aria-label="Fechar menu" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-30 bg-black/30 lg:hidden"/>}
      <main className={`min-h-screen transition-all duration-200 ${collapsed ? "lg:ml-[84px]" : "lg:ml-[260px]"}`}>
        <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-[#eee8ed] bg-white/95 px-5 backdrop-blur md:px-8">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-[#746976] hover:bg-[#faf5f8] lg:hidden"><Menu size={20}/></button>
            <div><p className="text-[11px] font-medium text-[#a296a1]">Bolos da Karlinha / <span className="text-[#bd4d76]">{active}</span></p><h1 className="mt-0.5 text-lg font-extrabold tracking-tight">{active}</h1></div>
          </div>
          <div className="flex items-center gap-2 md:gap-4">
            <label className="hidden h-10 items-center gap-2 rounded-xl border border-[#eee8ed] bg-[#fcfafb] px-3 md:flex"><Search size={16} className="text-[#a79ba6]"/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar no sistema..." className="w-40 bg-transparent text-xs outline-none placeholder:text-[#b4aab3]"/></label>
            <button className="relative rounded-xl p-2.5 text-[#827582] hover:bg-[#faf5f8]" aria-label="Notificações"><Bell size={19}/><span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#d95f89] ring-2 ring-white"/></button>
            <div className="hidden h-8 w-px bg-[#eee8ed] sm:block"/>
            <div className="hidden text-right sm:block"><p className="text-xs font-bold">Administração</p><p className="text-[10px] text-[#a296a1]">Perfil principal</p></div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f7e3eb] text-xs font-extrabold text-[#b54c74]">BK</div>
          </div>
        </header>

        <div className="mx-auto max-w-[1500px] p-5 md:p-8">
          {active === "Painel administrativo" ? <>
            <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
              <div><p className="text-sm text-[#968a95]">Acompanhe a operação em um só lugar.</p><h2 className="mt-1 text-2xl font-extrabold tracking-tight">Bom trabalho! <span>🍰</span></h2></div>
              <div className="flex items-center gap-2 rounded-xl border border-[#eee8ed] bg-white px-3 py-2 text-xs font-semibold text-[#817681]"><CalendarDays size={15}/> Hoje <ChevronDown size={14}/></div>
            </div>
            <section className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
              {metrics.map((metric) => { const Icon = metric.icon; return <article key={metric.label} className="rounded-2xl border border-[#eee8ed] bg-white p-5 shadow-[0_3px_14px_rgba(45,25,40,.025)]"><div className="flex items-center justify-between"><span className="text-[12px] font-semibold text-[#8e828d]">{metric.label}</span><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#faf0f4] text-[#c35a81]"><Icon size={19}/></span></div><p className="mt-4 text-[27px] font-extrabold tracking-tight">{metric.value}</p><p className="mt-1 text-[11px] text-[#a69ba5]">{metric.note}</p></article>; })}
            </section>
            <section className="mt-7 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
              <article className="rounded-2xl border border-[#eee8ed] bg-white p-5 md:p-6">
                <div className="flex items-center justify-between"><div><h3 className="font-bold">Movimentação de vendas</h3><p className="mt-1 text-xs text-[#a397a2]">Acompanhamento das vendas registradas</p></div><button className="rounded-lg border border-[#eee8ed] px-3 py-2 text-[11px] font-semibold text-[#8c808b]">Esta semana <ChevronDown size={13} className="ml-1 inline"/></button></div>
                <div className="mt-7 flex h-[190px] items-center justify-center rounded-xl border border-dashed border-[#eee6ec] bg-[#fdfbfc]"><div className="text-center"><div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#f9edf2] text-[#c45b82]"><Activity size={20}/></div><p className="mt-3 text-sm font-semibold text-[#766b75]">Sem movimentações por enquanto</p><p className="mt-1 text-xs text-[#a99eaa]">Os gráficos aparecerão quando houver vendas registradas.</p></div></div>
              </article>
              <article className="rounded-2xl border border-[#eee8ed] bg-white p-5 md:p-6"><div className="flex items-center justify-between"><div><h3 className="font-bold">Acesso rápido</h3><p className="mt-1 text-xs text-[#a397a2]">Atalhos para tarefas frequentes</p></div><ArrowUpRight size={17} className="text-[#b9aeb8]"/></div><div className="mt-5 grid grid-cols-2 gap-3">{quickActions.map((action) => {const Icon=action.icon; return <button key={action.label} onClick={() => choose(action.section)} className="group rounded-xl border border-[#f0e9ee] p-4 text-left transition hover:border-[#e8b7c9] hover:bg-[#fff8fa]"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#fbedf2] text-[#c05a80] group-hover:bg-white"><Icon size={18}/></span><span className="mt-3 block text-xs font-bold">{action.label}</span><span className="mt-1 block text-[10px] text-[#a397a2]">Acessar módulo <ArrowDownLeft size={11} className="ml-1 inline"/></span></button>;})}</div></article>
            </section>
            <section className="mt-5 grid gap-5 lg:grid-cols-2">
              <article className="rounded-2xl border border-[#eee8ed] bg-white p-5"><h3 className="font-bold">Operação dos motoristas</h3><p className="mt-1 text-xs text-[#a397a2]">Status das entregas do dia</p><div className="mt-5 flex items-center gap-3 rounded-xl bg-[#fcfafb] p-4"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f4eff5] text-[#8c7191]"><Truck size={19}/></span><div className="flex-1"><p className="text-xs font-semibold">Nenhuma saída registrada</p><p className="mt-1 text-[10px] text-[#a397a2]">Os motoristas aparecerão aqui após a distribuição.</p></div><span className="rounded-full bg-[#f2f0f2] px-2.5 py-1 text-[10px] font-bold text-[#8e838e]">0 em rota</span></div></article>
              <article className="rounded-2xl border border-[#eee8ed] bg-white p-5"><h3 className="font-bold">Avisos e pendências</h3><p className="mt-1 text-xs text-[#a397a2]">Itens que precisam de atenção</p><div className="mt-5 flex items-center gap-3 rounded-xl bg-[#fcfafb] p-4"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fdf4e8] text-[#c38b3c]"><Bell size={18}/></span><div><p className="text-xs font-semibold">Tudo tranquilo por aqui</p><p className="mt-1 text-[10px] text-[#a397a2]">Alertas operacionais serão exibidos neste espaço.</p></div></div></article>
            </section>
          </> : <section className="rounded-2xl border border-[#eee8ed] bg-white p-8 md:p-12"><div className="mx-auto max-w-lg text-center"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#fbedf2] text-[#c05a80]"><ClipboardList size={25}/></div><h2 className="mt-4 text-xl font-extrabold">{active}</h2><p className="mt-2 text-sm leading-6 text-[#948995]">Área preparada na navegação do sistema. A implementação das operações e a conexão com os dados serão adicionadas preservando as regras já definidas.</p><button onClick={() => choose("Painel administrativo")} className="mt-6 rounded-xl bg-[#bd527b] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#a9436b]">Voltar ao painel</button></div></section>}
          <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-[#eee8ed] pt-5 text-[10px] text-[#b0a5af]"><span>© Bolos da Karlinha · Sistema de Gestão</span><span className="flex items-center gap-1"><CircleHelp size={12}/> Central de ajuda</span></footer>
        </div>
      </main>
    </div>
  );
}
