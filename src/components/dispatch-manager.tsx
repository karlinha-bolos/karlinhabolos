"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Package, Plus, Truck } from "lucide-react";

type Driver = { id: string; name: string; plate: string | null; model: string | null };
type Dispatch = {
  id: string; driverId: string; driverName: string; dispatchDate: string;
  smallQuantity: number; largeQuantity: number; suggestedSmallQuantity: number;
  suggestedLargeQuantity: number; quantityChangeReason: string | null;
  status: string; plate: string | null;
};

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};

export default function DispatchManager() {
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [date, setDate] = useState(today);
  const [driverId, setDriverId] = useState("");
  const [small, setSmall] = useState("0");
  const [large, setLarge] = useState("0");
  const [suggestedSmall, setSuggestedSmall] = useState("0");
  const [suggestedLarge, setSuggestedLarge] = useState("0");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const [d, p] = await Promise.all([fetch("/api/drivers", { cache: "no-store" }), fetch(`/api/dispatches?date=${date}`, { cache: "no-store" })]);
      const dj = await d.json(); const pj = await p.json();
      if (!d.ok) throw new Error(dj.error || "Falha ao carregar motoristas.");
      if (!p.ok) throw new Error(pj.error || "Falha ao carregar distribuição.");
      setDrivers(dj.drivers || []); setDispatches(pj.dispatches || []);
      if (!driverId && dj.drivers?.length) setDriverId(dj.drivers[0].id);
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível carregar os dados."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, [date]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/dispatches", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          driverId, dispatchDate: date, smallQuantity: Number(small), largeQuantity: Number(large),
          suggestedSmallQuantity: Number(suggestedSmall), suggestedLargeQuantity: Number(suggestedLarge),
          quantityChangeReason: reason,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível salvar.");
      setNotice("Distribuição registrada com sucesso.");
      setSmall("0"); setLarge("0"); setSuggestedSmall("0"); setSuggestedLarge("0"); setReason("");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Erro ao salvar."); }
    finally { setSaving(false); }
  }

  const field = "mt-1 w-full rounded-xl border border-[#eadfe6] bg-white px-3 py-3 text-sm outline-none focus:border-[#c65a83]";
  return (
    <div className="mx-auto max-w-[1300px] p-5 md:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-sm text-[#968a95]">Planejamento da carga diária por motorista.</p><h2 className="mt-1 text-2xl font-extrabold">Distribuição de bolos</h2></div>
        <label className="flex items-center gap-2 rounded-xl border border-[#eee8ed] bg-white px-3 py-2 text-sm"><CalendarDays size={16}/><input aria-label="Data da distribuição" type="date" value={date} onChange={e=>setDate(e.target.value)} className="bg-transparent outline-none"/></label>
      </div>
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <form onSubmit={submit} className="rounded-2xl border border-[#eee8ed] bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fbedf2] text-[#bd527b]"><Plus size={19}/></span><div><h3 className="font-bold">Nova saída</h3><p className="text-xs text-[#a397a2]">Defina a carga do motorista</p></div></div>
          <label className="block text-xs font-semibold text-[#766b75]">Motorista<select required value={driverId} onChange={e=>setDriverId(e.target.value)} className={field}><option value="">Selecione</option>{drivers.map(d=><option key={d.id} value={d.id}>{d.name}{d.plate ? ` · ${d.plate}` : ""}</option>)}</select></label>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-[#766b75]">Pequenos<input required min="0" max="10000" type="number" value={small} onChange={e=>setSmall(e.target.value)} className={field}/></label>
            <label className="block text-xs font-semibold text-[#766b75]">Grandes<input required min="0" max="10000" type="number" value={large} onChange={e=>setLarge(e.target.value)} className={field}/></label>
          </div>
          <div className="mt-4 rounded-xl bg-[#fcf8fa] p-3"><p className="text-xs font-bold text-[#766b75]">Quantidade sugerida (opcional)</p><div className="mt-2 grid grid-cols-2 gap-3"><label className="text-[11px] text-[#8e828d]">Pequenos<input type="number" min="0" value={suggestedSmall} onChange={e=>setSuggestedSmall(e.target.value)} className={field}/></label><label className="text-[11px] text-[#8e828d]">Grandes<input type="number" min="0" value={suggestedLarge} onChange={e=>setSuggestedLarge(e.target.value)} className={field}/></label></div></div>
          <label className="mt-4 block text-xs font-semibold text-[#766b75]">Motivo se alterar a sugestão<textarea value={reason} onChange={e=>setReason(e.target.value)} rows={2} className={field} placeholder="Informe o motivo quando a carga final for diferente da sugerida."/></label>
          <button disabled={saving || !drivers.length || !driverId} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#bd527b] px-4 py-3 text-sm font-bold text-white hover:bg-[#a9436b] disabled:opacity-50">{saving ? "Salvando..." : "Registrar distribuição"}</button>
          {!drivers.length && !loading && <p className="mt-3 text-center text-xs text-[#a397a2]">Cadastre um motorista antes de registrar a saída.</p>}
        </form>
        <section className="rounded-2xl border border-[#eee8ed] bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f4eff5] text-[#8c7191]"><Truck size={19}/></span><div><h3 className="font-bold">Saídas do dia</h3><p className="text-xs text-[#a397a2]">{date}</p></div></div>
          {loading ? <p className="py-10 text-center text-sm text-[#a397a2]">Carregando...</p> : dispatches.length === 0 ? <div className="rounded-xl border border-dashed border-[#eee6ec] py-12 text-center"><Package className="mx-auto text-[#c6b9c3]" size={25}/><p className="mt-3 text-sm font-semibold text-[#766b75]">Nenhuma saída registrada</p><p className="mt-1 text-xs text-[#a99eaa]">As cargas cadastradas para esta data aparecerão aqui.</p></div> : <div className="space-y-3">{dispatches.map(d=><article key={d.id} className="rounded-xl border border-[#f0e9ee] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-bold">{d.driverName}</p><p className="mt-1 text-xs text-[#9a8e98]">{d.plate || "Veículo não vinculado"} · {d.status === "planned" ? "Planejada" : d.status}</p></div><span className="rounded-full bg-[#fbedf2] px-3 py-1 text-[10px] font-bold text-[#bd527b]">Carga registrada</span></div><div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-lg bg-[#fcf8fa] p-3"><p className="text-[10px] text-[#9a8e98]">Pequenos</p><p className="text-xl font-extrabold">{d.smallQuantity}</p></div><div className="rounded-lg bg-[#fcf8fa] p-3"><p className="text-[10px] text-[#9a8e98]">Grandes</p><p className="text-xl font-extrabold">{d.largeQuantity}</p></div></div>{d.quantityChangeReason && <p className="mt-3 text-xs text-[#8e828d]">Motivo: {d.quantityChangeReason}</p>}</article>)}</div>}
        </section>
      </div>
    </div>
  );
}
