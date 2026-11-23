"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Package, Truck, RefreshCw } from "lucide-react";

type Dispatch = {
  id: string;
  driverName: string;
  dispatchDate: string;
  smallQuantity: number;
  largeQuantity: number;
  status: string;
  plate: string | null;
  model?: string | null;
};

const formatDate = (value: string) => new Date(value).toLocaleDateString("pt-BR", { timeZone: "UTC" });

export default function DriverHome({ name }: { name: string }) {
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/dispatches", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível carregar sua carga.");
      setDispatches(data.dispatches || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao carregar os dados.");
    } finally { setLoading(false); }
  }

  useEffect(() => { void load(); }, []);
  const current = dispatches[0];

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
            error ? <div className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</div> :
            !current ? <div className="mt-5 rounded-2xl border border-dashed border-[#eadfe6] px-4 py-10 text-center"><Package className="mx-auto text-[#c3b3bd]" size={28}/><p className="mt-3 font-semibold">Nenhuma carga atribuída</p><p className="mt-1 text-sm text-[#9b8e98]">Quando a administração registrar sua distribuição, ela aparecerá aqui.</p></div> :
            <div className="mt-5">
              <div className="flex items-center gap-2 text-xs text-[#948792]"><CalendarDays size={14}/>{formatDate(current.dispatchDate)}<span className="ml-auto rounded-full bg-[#fbedf2] px-3 py-1 font-semibold text-[#a8446d]">{current.status === "planned" ? "Planejada" : current.status}</span></div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#fcf7f9] p-5"><p className="text-xs font-medium text-[#948792]">Bolos pequenos</p><p className="mt-2 text-3xl font-extrabold">{current.smallQuantity}</p></div>
                <div className="rounded-2xl bg-[#fcf7f9] p-5"><p className="text-xs font-medium text-[#948792]">Bolos grandes</p><p className="mt-2 text-3xl font-extrabold">{current.largeQuantity}</p></div>
              </div>
              <div className="mt-4 rounded-xl bg-[#faf8fa] p-3 text-sm text-[#766b75]"><p className="font-semibold">{current.plate || "Veículo não informado"}</p>{current.model && <p className="mt-1 text-xs">{current.model}</p>}</div>
            </div>
          }
        </section>
        <p className="mt-5 text-center text-xs text-[#a99da7]">Os dados exibidos são da sua própria distribuição.</p>
      </div>
    </main>
  );
}
