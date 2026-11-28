"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Package, Truck, RefreshCw, ClipboardCheck, Send } from "lucide-react";

type Dispatch = {
  id: string;
  driverName: string;
  dispatchDate: string;
  smallQuantity: number;
  largeQuantity: number;
  status: string;
  fuelWithdrawalLimit?: string | number;
  plate: string | null;
  model?: string | null;
  closingId?: string | null; closingStatus?: string | null; closingReviewNote?: string | null;
  closingSmallExchanged?: number | null; closingLargeExchanged?: number | null;
  closingSmallReturned?: number | null; closingLargeReturned?: number | null;
  closingCashReceived?: string | number | null; closingPixReceived?: string | number | null;
  closingInvoicedSales?: string | number | null; closingInvoicedSaleCount?: number | null;
  closingGrossSalesTotal?: string | number | null; closingFuelCashWithdrawalTotal?: string | number | null;
  closingReturnCondition?: string | null;
};

type FormState = {
  grossSalesTotal: string;
  cashReceived: string;
  pixReceived: string;
  invoicedSales: string;
  invoicedSaleCount: string;
  fuelCashWithdrawalTotal: string;
  smallExchanged: string;
  largeExchanged: string;
  smallReturned: string;
  largeReturned: string;
  discrepancyReason: string;
  returnCondition: string;
};

const initialForm: FormState = {
  grossSalesTotal: "", cashReceived: "", pixReceived: "", invoicedSales: "", invoicedSaleCount: "0",
  fuelCashWithdrawalTotal: "0", smallExchanged: "0", largeExchanged: "0",
  smallReturned: "0", largeReturned: "0", discrepancyReason: "", returnCondition: "",
};
const formatDate = (value: string) => new Date(value).toLocaleDateString("pt-BR", { timeZone: "UTC" });
const money = (value: string) => Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function Field({ label, value, onChange, type = "number", step = "0.01", disabled = false }: {
  label: string; value: string; onChange: (value: string) => void; type?: string; step?: string; disabled?: boolean;
}) {
  return <label className="block">
    <span className="mb-1.5 block text-xs font-semibold text-[#776b76]">{label}</span>
    <input type={type} min="0" step={step} value={value} disabled={disabled} onChange={e => onChange(e.target.value)}
      className="h-12 w-full rounded-xl border border-[#eadfe6] bg-white px-3 text-base font-semibold text-[#332832] outline-none focus:border-[#b54c74] focus:ring-2 focus:ring-[#f7e3eb]" />
  </label>;
}

export default function DriverHome({ name }: { name: string }) {
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState<FormState>(initialForm);
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/dispatches", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível carregar sua carga.");
      const items = data.dispatches || [];
      setDispatches(items);
      const correction = items.find((item: Dispatch) => item.closingStatus === "needs_correction");
      if (correction) setForm({
        grossSalesTotal: String(correction.closingGrossSalesTotal ?? "0"), cashReceived: String(correction.closingCashReceived ?? "0"),
        pixReceived: String(correction.closingPixReceived ?? "0"), invoicedSales: String(correction.closingInvoicedSales ?? "0"),
        invoicedSaleCount: String(correction.closingInvoicedSaleCount ?? 0), fuelCashWithdrawalTotal: String(correction.closingFuelCashWithdrawalTotal ?? "0"),
        smallExchanged: String(correction.closingSmallExchanged ?? 0), largeExchanged: String(correction.closingLargeExchanged ?? 0),
        smallReturned: String(correction.closingSmallReturned ?? 0), largeReturned: String(correction.closingLargeReturned ?? 0),
        discrepancyReason: "", returnCondition: correction.closingReturnCondition ?? "",
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao carregar os dados.");
    } finally { setLoading(false); }
  }

  useEffect(() => { void load(); }, []);
  const current = dispatches.find(item => item.closingStatus === "needs_correction") ?? dispatches.find(item => item.status !== "returned" && item.status !== "closed") ?? dispatches[0];
  const correcting = current?.closingStatus === "needs_correction";
  const update = (key: keyof FormState, value: string) => setForm(old => ({ ...old, [key]: value }));
  const limit = Number(current?.fuelWithdrawalLimit ?? 100);
  const received = Number(form.cashReceived || 0) + Number(form.pixReceived || 0) + Number(form.invoicedSales || 0);
  const difference = Math.abs(Number(form.grossSalesTotal || 0) - received) > 0.009;
  const hasReturns = Number(form.smallReturned) + Number(form.largeReturned) > 0;

  async function submitClosing(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!current) return;
    setSending(true); setError(""); setSuccess("");
    try {
      const response = await fetch("/api/closings", {
        method: correcting ? "PATCH" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, dispatchId: current.id, closingId: current.closingId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível enviar a prestação de contas.");
      setSuccess("Prestação de contas enviada novamente para conferência da administração.");
      setForm(initialForm);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao enviar a prestação de contas.");
    } finally { setSending(false); }
  }

  return (
    <main className="min-h-screen bg-[#f8f5f7] px-4 py-6 text-[#332832] sm:px-6">
      <div className="mx-auto max-w-xl">
        <header className="mb-6 rounded-3xl bg-[#9f3f68] p-6 text-white shadow-sm">
          <p className="text-sm text-white/75">Bolos da Karlinha</p>
          <h1 className="mt-2 text-2xl font-extrabold">Olá, {name.split(" ")[0]}!</h1>
          <p className="mt-1 text-sm text-white/80">Sua área de trabalho e distribuição.</p>
        </header>

        <section className="rounded-3xl border border-[#eee5eb] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#fbedf2] text-[#a8446d]"><Truck size={22}/></span>
              <div><h2 className="font-bold">Minha carga</h2><p className="text-xs text-[#9b8e98]">Distribuição atribuída pela administração</p></div>
            </div>
            <button onClick={() => void load()} aria-label="Atualizar carga" className="rounded-xl p-2 text-[#9b7185] hover:bg-[#fcf5f8]"><RefreshCw size={18}/></button>
          </div>

          {loading ? <p className="py-12 text-center text-sm text-[#9b8e98]">Carregando sua distribuição...</p> :
            error && !current ? <div className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</div> :
            !current ? <div className="mt-5 rounded-2xl border border-dashed border-[#eadfe6] px-4 py-10 text-center"><Package className="mx-auto text-[#c3b3bd]" size={28}/><p className="mt-3 font-semibold">Nenhuma carga atribuída</p><p className="mt-1 text-sm text-[#9b8e98]">Quando a administração registrar sua distribuição, ela aparecerá aqui.</p></div> :
            <div className="mt-5">
              <div className="flex items-center gap-2 text-xs text-[#948792]"><CalendarDays size={14}/>{formatDate(current.dispatchDate)}<span className="ml-auto rounded-full bg-[#fbedf2] px-3 py-1 font-semibold text-[#a8446d]">{correcting ? "Correção solicitada" : current.status === "planned" ? "Planejada" : current.status === "returned" ? "Retornada" : current.status}</span></div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#fcf7f9] p-5"><p className="text-xs font-medium text-[#948792]">Bolos pequenos</p><p className="mt-2 text-3xl font-extrabold">{current.smallQuantity}</p></div>
                <div className="rounded-2xl bg-[#fcf7f9] p-5"><p className="text-xs font-medium text-[#948792]">Bolos grandes</p><p className="mt-2 text-3xl font-extrabold">{current.largeQuantity}</p></div>
              </div>
              <div className="mt-4 rounded-xl bg-[#faf8fa] p-3 text-sm text-[#766b75]"><p className="font-semibold">{current.plate || "Veículo não informado"}</p>{current.model && <p className="mt-1 text-xs">{current.model}</p>}</div>
            </div>
          }
        </section>

        {current && (correcting || (current.status !== "returned" && current.status !== "closed")) && (
          <form onSubmit={submitClosing} className="mt-5 space-y-5 rounded-3xl border border-[#eee5eb] bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#fbedf2] text-[#a8446d]"><ClipboardCheck size={22}/></span><div><h2 className="font-bold">{correcting ? "Corrigir prestação de contas" : "Prestação de contas"}</h2><p className="text-xs text-[#9b8e98]">Informe os totais do dia, sem detalhar cada venda.</p></div></div>
            {correcting && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><strong>A administração solicitou uma correção.</strong><p className="mt-1 whitespace-pre-wrap">{current.closingReviewNote || "Revise os dados e envie novamente."}</p><p className="mt-2 text-xs">Dinheiro recebido e combustível permanecem bloqueados porque já foram lançados no caixa.</p></div>}

            <section>
              <h3 className="mb-3 text-sm font-bold">Vendas e recebimentos</h3>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Total vendido (R$)" value={form.grossSalesTotal} onChange={v => update("grossSalesTotal", v)} />
                <Field label="Dinheiro recebido (R$)" value={form.cashReceived} onChange={v => update("cashReceived", v)} disabled={correcting} />
                <Field label="Pix recebido (R$)" value={form.pixReceived} onChange={v => update("pixReceived", v)} />
                <Field label="Vendas faturadas (R$)" value={form.invoicedSales} onChange={v => update("invoicedSales", v)} />
                <Field label="Quantidade de notas faturadas" value={form.invoicedSaleCount} step="1" onChange={v => update("invoicedSaleCount", v)} />
              </div>
              <div className="mt-3 rounded-xl bg-[#faf8fa] p-3 text-sm"><div className="flex justify-between"><span className="text-[#817681]">Dinheiro + Pix + faturado</span><strong>{money(String(received))}</strong></div>{difference && <p className="mt-2 text-xs text-amber-700">A soma dos recebimentos é diferente do total vendido. Informe o motivo abaixo.</p>}</div>
            </section>

            <section>
              <h3 className="mb-3 text-sm font-bold">Trocas e retornos</h3>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Pequenos trocados" value={form.smallExchanged} step="1" onChange={v => update("smallExchanged", v)} />
                <Field label="Grandes trocados" value={form.largeExchanged} step="1" onChange={v => update("largeExchanged", v)} />
                <Field label="Pequenos que voltaram" value={form.smallReturned} step="1" onChange={v => update("smallReturned", v)} />
                <Field label="Grandes que voltaram" value={form.largeReturned} step="1" onChange={v => update("largeReturned", v)} />
              </div>
              {hasReturns && <label className="mt-3 block"><span className="mb-1.5 block text-xs font-semibold text-[#776b76]">Condição dos bolos que voltaram</span><textarea required value={form.returnCondition} onChange={e => update("returnCondition", e.target.value)} rows={3} placeholder="Descreva a condição dos bolos..." className="w-full rounded-xl border border-[#eadfe6] p-3 text-sm outline-none focus:border-[#b54c74]"/></label>}
            </section>

            <section>
              <h3 className="mb-3 text-sm font-bold">Combustível</h3>
              <Field label={`Valor retirado do caixa da rota (limite: ${money(String(limit))})`} value={form.fuelCashWithdrawalTotal} onChange={v => update("fuelCashWithdrawalTotal", v)} disabled={correcting} />
              <p className="mt-2 text-xs text-[#9b8e98]">Informe somente o valor abastecido. Esse valor sai do dinheiro da própria rota, não é adiantamento da empresa.</p>
            </section>

            {difference && <label className="block"><span className="mb-1.5 block text-xs font-semibold text-[#776b76]">Motivo da diferença</span><textarea required value={form.discrepancyReason} onChange={e => update("discrepancyReason", e.target.value)} rows={2} className="w-full rounded-xl border border-[#eadfe6] p-3 text-sm outline-none focus:border-[#b54c74]"/></label>}
            {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}
            {success && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{success}</div>}
            <button type="submit" disabled={sending} className="flex h-13 w-full items-center justify-center gap-2 rounded-xl bg-[#9f3f68] px-4 py-3 font-bold text-white shadow-sm transition hover:bg-[#873456] disabled:opacity-60"><Send size={17}/>{sending ? "Enviando..." : correcting ? "Reenviar correção" : "Enviar prestação de contas"}</button>
          </form>
        )}
        <p className="mt-5 text-center text-xs text-[#a99da7]">Os dados exibidos são da sua própria distribuição.</p>
      </div>
    </main>
  );
}
