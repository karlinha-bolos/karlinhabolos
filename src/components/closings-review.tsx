"use client";

import { useEffect, useState } from "react";
import { ClipboardCheck, RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";

type ReturnReview = {
  id: string; closingId: string; size: "small" | "large"; quantity: number;
  condition: string; driverNotes: string | null; disposition: string;
  driverName: string; dispatchDate: string | null; originalBatchId: string | null;
};
type Batch = { id: string; batchCode: string; size: "small" | "large"; expiresAt: string };
type Closing = {
  id: string; driverName: string; dispatchDate: string; smallQuantity: number; largeQuantity: number;
  smallExchanged: number; largeExchanged: number; smallReturned: number; largeReturned: number;
  cashReceived: string; pixReceived: string; invoicedSales: string; invoicedSaleCount: number; grossSalesTotal: string;
  fuelCashWithdrawalTotal: string; returnCondition: string | null; discrepancyReason: string | null;
  status: string; submittedAt: string | null;
};
const brl = (value: string | number) => Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const date = (value: string) => new Date(value).toLocaleDateString("pt-BR", { timeZone: "UTC" });

export default function ClosingsReview() {
  const [items, setItems] = useState<Closing[]>([]);
  const [returns, setReturns] = useState<ReturnReview[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [selectedBatches, setSelectedBatches] = useState<Record<string, string>>({});
  const [selectedConditions, setSelectedConditions] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const [response, returnsResponse] = await Promise.all([
        fetch("/api/closings/review", { cache: "no-store" }),
        fetch("/api/returns/review", { cache: "no-store" }),
      ]);
      const data = await response.json();
      const returnData = await returnsResponse.json();
      if (!response.ok) throw new Error(data.error || "Falha ao carregar fechamentos.");
      if (!returnsResponse.ok) throw new Error(returnData.error || "Falha ao carregar devoluções.");
      setItems(data.closings || []);
      setReturns(returnData.returns || []);
      setBatches(returnData.batches || []);
      setSelectedBatches(current => {
        const next = { ...current };
        for (const item of returnData.returns || []) if (item.originalBatchId) next[item.id] = item.originalBatchId;
        return next;
      });
    } catch (e) { setError(e instanceof Error ? e.message : "Falha ao carregar fechamentos."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function decide(item: Closing, status: "approved" | "needs_correction") {
    let reviewNotes = "";
    if (status === "needs_correction") {
      reviewNotes = window.prompt("Informe o que precisa ser corrigido:")?.trim() || "";
      if (!reviewNotes) return;
    } else if (!window.confirm("Confirmar a aprovação desta prestação de contas?")) return;
    setBusy(item.id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/closings/review", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, status, reviewNotes }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível salvar a análise.");
      setNotice(status === "approved" ? "Prestação de contas aprovada." : "Correção solicitada ao motorista.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Falha ao salvar análise."); }
    finally { setBusy(""); }
  }

  async function decideReturn(item: ReturnReview, disposition: "approved_for_stock" | "discarded") {
    const originalBatchId = disposition === "approved_for_stock" ? selectedBatches[item.id] || "" : "";
    if (disposition === "approved_for_stock" && !originalBatchId) {
      setError("Selecione o lote original para validar a validade antes de reintegrar.");
      return;
    }
    const reviewNotes = window.prompt(disposition === "discarded" ? "Motivo do descarte (opcional):" : "Observação da conferência (opcional):") || "";
    if (!window.confirm(disposition === "discarded" ? "Confirmar descarte desta devolução?" : "Confirmar reintegração ao estoque com a validade original do lote?")) return;
    setBusy(item.id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/returns/review", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, disposition, condition: selectedConditions[item.id] || item.condition, originalBatchId, reviewNotes }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível analisar a devolução.");
      setNotice(disposition === "discarded" ? "Devolução registrada como descarte." : "Devolução aprovada e registrada no estoque.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Falha ao analisar devolução."); }
    finally { setBusy(""); }
  }

  return <main className="min-h-screen bg-[#f8f7f8] p-5 text-[#29232b] md:p-8">
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-xs font-semibold uppercase tracking-wider text-[#a296a1]">Operação</p><h1 className="mt-1 text-2xl font-extrabold">Fechamento diário</h1><p className="mt-1 text-sm text-[#968a95]">Conferência das prestações de contas enviadas pelos motoristas.</p></div>
        <button onClick={() => void load()} className="flex items-center gap-2 rounded-xl border border-[#eee8ed] bg-white px-4 py-2.5 text-sm font-semibold text-[#766b75]"><RefreshCw size={16}/> Atualizar</button>
      </div>
      {error && <div className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}
      <section className="mb-7 rounded-2xl border border-[#eee8ed] bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="text-lg font-extrabold">Conferência de devoluções</h2><p className="mt-1 text-sm text-[#968a95]">Cada tamanho é analisado separadamente. Só bolos bons e dentro da validade original podem voltar ao estoque.</p></div><span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">{returns.filter(item => item.disposition === "pending").length} pendentes</span></div>
        {returns.length === 0 ? <p className="rounded-xl bg-[#faf8fa] p-4 text-sm text-[#968a95]">As devoluções informadas nos fechamentos aparecerão aqui.</p> :
          <div className="space-y-3">{returns.map(item => <article key={item.id} className="rounded-xl border border-[#f0eaf0] p-4">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-bold">{item.driverName} · {item.size === "small" ? "Pequenos" : "Grandes"}: {item.quantity}</p><p className="mt-1 text-xs text-[#968a95]">Condição relatada: {item.driverNotes || "Não informada"}</p></div><span className="text-xs font-bold text-[#766b75]">{item.disposition === "pending" ? "Aguardando conferência" : item.disposition === "discarded" ? "Descartado" : "Reintegrado ao estoque"}</span></div>
            {item.disposition === "pending" && <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <select value={selectedConditions[item.id] || item.condition} onChange={event => setSelectedConditions(current => ({ ...current, [item.id]: event.target.value }))} className="rounded-xl border border-[#e9dfe6] bg-white px-3 py-2.5 text-sm">
                <option value="good">Em boas condições</option><option value="damaged">Danificado</option><option value="expired">Vencido</option><option value="other">Outra condição</option>
              </select>
              <select value={selectedBatches[item.id] || ""} onChange={event => setSelectedBatches(current => ({ ...current, [item.id]: event.target.value }))} className="min-w-0 flex-1 rounded-xl border border-[#e9dfe6] bg-white px-3 py-2.5 text-sm">
                <option value="">Selecione o lote original (obrigatório para reintegrar)</option>
                {batches.filter(batch => batch.size === item.size).map(batch => <option key={batch.id} value={batch.id}>{batch.batchCode} · vence {date(batch.expiresAt)}</option>)}
              </select>
              <button disabled={busy === item.id || (selectedConditions[item.id] || item.condition) !== "good"} onClick={() => void decideReturn(item, "approved_for_stock")} className="rounded-xl bg-[#9f3f68] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40">Reintegrar</button>
              <button disabled={busy === item.id} onClick={() => void decideReturn(item, "discarded")} className="rounded-xl border border-amber-200 px-4 py-2.5 text-sm font-bold text-amber-800 disabled:opacity-40">Descartar</button>
            </div>}
            {(selectedConditions[item.id] || item.condition) !== "good" && item.disposition === "pending" && <p className="mt-2 text-xs text-amber-700">Reintegração bloqueada até a administração classificar como em boas condições.</p>}
          </article>)}</div>}
      </section>
      {loading ? <p className="rounded-2xl bg-white p-10 text-center text-sm text-[#968a95]">Carregando fechamentos...</p> :
        items.length === 0 ? <div className="rounded-2xl border border-dashed border-[#e9dfe6] bg-white p-12 text-center"><ClipboardCheck size={30} className="mx-auto text-[#b8aab4]"/><p className="mt-3 font-bold">Nenhuma prestação de contas enviada</p><p className="mt-1 text-sm text-[#968a95]">Quando os motoristas encerrarem suas rotas, os registros aparecerão aqui.</p></div> :
        <div className="space-y-4">{items.map(item => <article key={item.id} className="rounded-2xl border border-[#eee8ed] bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="font-bold">{item.driverName}</h2><p className="mt-1 text-xs text-[#968a95]">Distribuição de {date(item.dispatchDate)} · Carga: {item.smallQuantity} pequenos / {item.largeQuantity} grandes</p></div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${item.status === "approved" ? "bg-emerald-50 text-emerald-700" : item.status === "needs_correction" ? "bg-amber-50 text-amber-700" : "bg-[#fbedf2] text-[#a8446d]"}`}>{item.status === "approved" ? "Aprovado" : item.status === "needs_correction" ? "Aguardando correção" : "Aguardando análise"}</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-[#faf8fa] p-3"><p className="text-[11px] text-[#968a95]">Total vendido</p><p className="mt-1 font-extrabold">{brl(item.grossSalesTotal)}</p></div>
            <div className="rounded-xl bg-[#faf8fa] p-3"><p className="text-[11px] text-[#968a95]">Dinheiro</p><p className="mt-1 font-extrabold">{brl(item.cashReceived)}</p></div>
            <div className="rounded-xl bg-[#faf8fa] p-3"><p className="text-[11px] text-[#968a95]">Pix</p><p className="mt-1 font-extrabold">{brl(item.pixReceived)}</p></div>
            <div className="rounded-xl bg-[#faf8fa] p-3"><p className="text-[11px] text-[#968a95]">Faturado</p><p className="mt-1 font-extrabold">{brl(item.invoicedSales)}</p><p className="mt-1 text-[11px] text-[#968a95]">{item.invoicedSaleCount} nota(s)</p></div>
          </div>
          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div><p className="font-semibold">Trocas</p><p className="text-[#766b75]">{item.smallExchanged} pequenos · {item.largeExchanged} grandes <span className="text-xs text-[#a296a1]">(perdas)</span></p></div>
            <div><p className="font-semibold">Retornos</p><p className="text-[#766b75]">{item.smallReturned} pequenos · {item.largeReturned} grandes <span className="text-xs text-[#a296a1]">(aguardam conferência)</span></p></div>
          </div>
          {item.returnCondition && <div className="mt-3 rounded-xl bg-[#faf8fa] p-3 text-sm"><p className="font-semibold">Condição informada pelo motorista</p><p className="mt-1 whitespace-pre-wrap text-[#766b75]">{item.returnCondition}</p></div>}
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-[#766b75]"><span>Combustível retirado do caixa da rota: <strong>{brl(item.fuelCashWithdrawalTotal)}</strong></span>{item.discrepancyReason && <span>Justificativa: {item.discrepancyReason}</span>}</div>
          {item.status !== "approved" && <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-[#f1edf0] pt-4">
            <button disabled={busy === item.id} onClick={() => void decide(item, "needs_correction")} className="flex items-center gap-2 rounded-xl border border-amber-200 px-4 py-2.5 text-sm font-bold text-amber-800 disabled:opacity-50"><AlertCircle size={16}/> Solicitar correção</button>
            <button disabled={busy === item.id} onClick={() => void decide(item, "approved")} className="flex items-center gap-2 rounded-xl bg-[#9f3f68] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><CheckCircle2 size={16}/> Aprovar fechamento</button>
          </div>}
        </article>)}</div>}
    </div>
  </main>;
}
