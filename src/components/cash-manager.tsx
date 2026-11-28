"use client";

import { useEffect, useState } from "react";
import { Wallet, RefreshCw, LockKeyhole, PlusCircle, MinusCircle, CheckCircle2 } from "lucide-react";

type Account = {
  id: string; name: string; accountType: "factory" | "driver"; driverName: string | null;
  active: boolean; currentBalance: number;
  session: { id: string; openedAt: string; openingBalance: string } | null;
  recentMovements: { id: string; movementType: string; amount: string; description: string; createdAt: string }[];
};
const brl = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function CashManager() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selected, setSelected] = useState("");
  const [opening, setOpening] = useState("0");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [kind, setKind] = useState<"entry" | "expense">("entry");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/cash", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível carregar os caixas.");
      setAccounts(data.accounts || []);
      setSelected(current => data.accounts?.some((item: Account) => item.id === current) ? current : data.accounts?.[0]?.id || "");
    } catch (e) { setError(e instanceof Error ? e.message : "Falha ao carregar caixas."); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const current = accounts.find(item => item.id === selected);

  async function act(payload: Record<string, string>) {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/cash", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível concluir a operação.");
      setNotice("Operação registrada com sucesso.");
      setAmount(""); setDescription("");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Falha na operação."); }
    finally { setBusy(false); }
  }

  return <main className="min-h-screen bg-[#f8f7f8] p-5 text-[#29232b] md:p-8">
    <div className="mx-auto max-w-5xl">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-xs font-semibold uppercase tracking-wider text-[#a296a1]">Financeiro</p><h1 className="mt-1 text-2xl font-extrabold">Caixas</h1><p className="mt-1 text-sm text-[#968a95]">Abertura, movimentações e fechamento dos caixas da fábrica e dos motoristas.</p></div>
        <div className="flex flex-wrap gap-2"><button disabled={busy} onClick={() => void act({ action: "ensure_accounts" })} className="rounded-xl border border-[#eee8ed] bg-white px-4 py-2.5 text-sm font-semibold disabled:opacity-50">Regularizar caixas</button><button onClick={() => void load()} className="flex items-center gap-2 rounded-xl border border-[#eee8ed] bg-white px-4 py-2.5 text-sm font-semibold"><RefreshCw size={16}/> Atualizar</button></div>
      </header>
      {error && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      {loading ? <div className="rounded-2xl bg-white p-12 text-center text-sm text-[#968a95]">Carregando caixas...</div> : <>
        <section className="mb-5 grid gap-3 sm:grid-cols-2">
          {accounts.map(account => <button key={account.id} onClick={() => setSelected(account.id)} className={`rounded-2xl border bg-white p-4 text-left transition ${selected === account.id ? "border-[#bd527b] ring-2 ring-[#f5dce6]" : "border-[#eee8ed]"}`}>
            <div className="flex items-center justify-between gap-2"><span className="text-sm font-bold">{account.name}</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${account.session ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{account.session ? "Aberto" : "Fechado"}</span></div>
            <p className="mt-3 text-2xl font-extrabold">{brl(account.currentBalance)}</p><p className="mt-1 text-xs text-[#968a95]">{account.accountType === "factory" ? "Caixa da fábrica" : account.driverName || "Caixa do motorista"}</p>
          </button>)}
          {accounts.length === 0 && <div className="rounded-2xl border border-dashed border-[#e9dfe6] bg-white p-8 text-sm text-[#968a95]">Nenhum caixa cadastrado.</div>}
        </section>
        {current && <section className="rounded-2xl border border-[#eee8ed] bg-white p-5 md:p-6">
          <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#fbedf2] text-[#a8446d]"><Wallet size={21}/></span><div><h2 className="font-extrabold">{current.name}</h2><p className="text-xs text-[#968a95]">{current.session ? "Sessão de caixa em andamento" : "Nenhuma sessão aberta"}</p></div></div>
          {!current.session ? <div className="mt-5 max-w-md">
            <label className="block text-xs font-semibold text-[#776b76]">Saldo inicial em dinheiro (R$)</label>
            <input type="number" min="0" step="0.01" value={opening} onChange={e => setOpening(e.target.value)} className="mt-2 h-12 w-full rounded-xl border border-[#eadfe6] px-3"/>
            <button disabled={busy} onClick={() => void act({ action: "open_session", accountId: current.id, openingBalance: opening })} className="mt-3 flex items-center gap-2 rounded-xl bg-[#9f3f68] px-5 py-3 text-sm font-bold text-white disabled:opacity-50"><LockKeyhole size={16}/> Abrir caixa</button>
          </div> : <>
            <div className="mt-5 rounded-xl bg-[#faf7f9] p-4"><p className="text-xs text-[#968a95]">Saldo calculado da sessão</p><p className="mt-1 text-3xl font-extrabold">{brl(current.currentBalance)}</p><p className="mt-1 text-xs text-[#968a95]">A retirada de combustível do motorista é debitada automaticamente aqui ao enviar a prestação de contas.</p></div>
            <div className="mt-5 grid gap-3 md:grid-cols-[160px_1fr_180px_auto]">
              <select value={kind} onChange={e => setKind(e.target.value as "entry" | "expense")} className="h-12 rounded-xl border border-[#eadfe6] bg-white px-3 text-sm"><option value="entry">Entrada</option><option value="expense">Despesa</option></select>
              <input value={description} onChange={e => setDescription(e.target.value)} placeholder="Descrição do lançamento" className="h-12 rounded-xl border border-[#eadfe6] px-3 text-sm"/>
              <input type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} placeholder="Valor (R$)" className="h-12 rounded-xl border border-[#eadfe6] px-3 text-sm"/>
              <button disabled={busy || !amount || !description.trim()} onClick={() => void act({ action: "movement", sessionId: current.session!.id, movementType: kind, amount, description })} className="flex items-center justify-center gap-2 rounded-xl bg-[#9f3f68] px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{kind === "entry" ? <PlusCircle size={16}/> : <MinusCircle size={16}/>} Lançar</button>
            </div>
            <button disabled={busy} onClick={() => { if (window.confirm("Fechar esta sessão de caixa?")) void act({ action: "close_session", sessionId: current.session!.id }); }} className="mt-5 flex items-center gap-2 rounded-xl border border-[#eadfe6] px-4 py-3 text-sm font-bold text-[#766b75] disabled:opacity-50"><CheckCircle2 size={16}/> Fechar sessão</button>
            <div className="mt-6 border-t border-[#f0eaf0] pt-5"><h3 className="mb-3 text-sm font-extrabold">Movimentações recentes</h3>
              {current.recentMovements.length === 0 ? <p className="rounded-xl bg-[#faf8fa] p-4 text-sm text-[#968a95]">Nenhuma movimentação nesta sessão.</p> :
                <div className="space-y-2">{current.recentMovements.map(item => {
                  const negative = item.movementType === "expense" || item.movementType === "fuel_withdrawal";
                  const label = item.movementType === "fuel_withdrawal" ? "Combustível" : item.movementType === "expense" ? "Despesa" : item.movementType === "entry" ? "Entrada" : item.movementType;
                  return <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#faf8fa] px-4 py-3"><div><p className="text-sm font-semibold">{item.description}</p><p className="mt-1 text-[11px] text-[#968a95]">{label} · {new Date(item.createdAt).toLocaleString("pt-BR")}</p></div><strong className={negative ? "text-rose-700" : "text-emerald-700"}>{negative ? "−" : "+"}{brl(Number(item.amount))}</strong></div>;
                })}</div>}
            </div>
          </>}
        </section>}
      </>}
    </div>
  </main>;
}
