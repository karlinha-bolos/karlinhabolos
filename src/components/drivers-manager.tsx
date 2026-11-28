"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Truck, UserRound } from "lucide-react";

type Driver = { id: string; userId: string; name: string; cpf: string; active: boolean; fuelWithdrawalLimit: string; plate: string | null; model: string | null };
export default function DriversManager() {
  const router = useRouter();
  const [items, setItems] = useState<Driver[]>([]);
  const [form, setForm] = useState({ name: "", cpf: "", password: "", plate: "", model: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/drivers", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível carregar motoristas.");
      setItems(data.drivers);
    } catch (err) { setError(err instanceof Error ? err.message : "Erro ao carregar motoristas."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError("");
    try {
      const response = await fetch("/api/drivers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível cadastrar.");
      setForm({ name: "", cpf: "", password: "", plate: "", model: "" });
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Erro ao cadastrar motorista."); }
    finally { setSaving(false); }
  }

  return (
    <main className="min-h-screen bg-[#f8f7f8] text-[#29232b]">
      <header className="flex h-[72px] items-center gap-3 border-b border-[#eee8ed] bg-white px-5 md:px-8"><button onClick={() => router.push("/")} className="rounded-lg p-2 text-[#817681] hover:bg-[#faf5f8]"><ArrowLeft size={19}/></button><div><p className="text-[11px] text-[#a296a1]">Bolos da Karlinha / Cadastros</p><h1 className="font-extrabold">Motoristas e veículos</h1></div></header>
      <div className="mx-auto grid max-w-6xl gap-5 p-5 md:p-8 lg:grid-cols-[.9fr_1.1fr]">
        <section className="rounded-2xl border border-[#eee8ed] bg-white p-5">
          <div className="mb-5 flex items-center gap-2"><Plus size={18} className="text-[#bd527b]"/><h2 className="text-sm font-extrabold">Novo motorista</h2></div>
          <form onSubmit={submit} className="space-y-3">
            <label className="block"><span className="mb-1.5 block text-xs font-bold">Nome completo *</span><input required maxLength={140} value={form.name} onChange={e => setForm({...form,name:e.target.value})} className="h-11 w-full rounded-xl border border-[#eee5eb] px-3 text-sm outline-none focus:border-[#d98aa7]"/></label>
            <label className="block"><span className="mb-1.5 block text-xs font-bold">CPF *</span><input required inputMode="numeric" maxLength={14} value={form.cpf} onChange={e => setForm({...form,cpf:e.target.value})} placeholder="Somente números ou com pontuação" className="h-11 w-full rounded-xl border border-[#eee5eb] px-3 text-sm outline-none focus:border-[#d98aa7]"/></label>
            <label className="block"><span className="mb-1.5 block text-xs font-bold">Senha inicial *</span><input required minLength={12} type="password" autoComplete="new-password" value={form.password} onChange={e => setForm({...form,password:e.target.value})} placeholder="Mínimo de 12 caracteres" className="h-11 w-full rounded-xl border border-[#eee5eb] px-3 text-sm outline-none focus:border-[#d98aa7]"/></label>
            <div className="border-t border-[#f1edf0] pt-3"><p className="mb-3 flex items-center gap-2 text-xs font-bold text-[#6f626f]"><Truck size={15}/> Veículo (opcional)</p><div className="grid grid-cols-2 gap-3"><label className="block"><span className="mb-1.5 block text-[11px] font-semibold">Placa</span><input maxLength={10} value={form.plate} onChange={e => setForm({...form,plate:e.target.value.toUpperCase()})} className="h-10 w-full rounded-xl border border-[#eee5eb] px-3 text-sm"/></label><label className="block"><span className="mb-1.5 block text-[11px] font-semibold">Modelo</span><input maxLength={120} value={form.model} onChange={e => setForm({...form,model:e.target.value})} className="h-10 w-full rounded-xl border border-[#eee5eb] px-3 text-sm"/></label></div></div>
            {error && <p role="alert" className="rounded-xl bg-[#fff0f1] p-3 text-xs text-[#b13d54]">{error}</p>}
            <button disabled={saving} className="w-full rounded-xl bg-[#bd527b] py-3 text-xs font-bold text-white disabled:opacity-60">{saving ? "Salvando..." : "Cadastrar motorista"}</button>
            <p className="text-[10px] leading-5 text-[#a69ba5]">A senha inicial é protegida e não ficará visível após o cadastro. O limite padrão de retirada para combustível é R$ 100,00 do caixa da própria rota.</p>
          </form>
        </section>
        <section className="overflow-hidden rounded-2xl border border-[#eee8ed] bg-white">
          <div className="flex items-center gap-2 border-b border-[#f1edf0] px-5 py-4"><UserRound size={17} className="text-[#bd527b]"/><h2 className="text-sm font-extrabold">Equipe de motoristas</h2><span className="ml-auto text-xs text-[#9a8e98]">{items.length} cadastrados</span></div>
          {loading ? <p className="p-8 text-center text-xs text-[#9a8e98]">Carregando...</p> : items.length === 0 ? <p className="p-8 text-center text-xs text-[#9a8e98]">Nenhum motorista cadastrado.</p> : <div className="divide-y divide-[#f3eef2]">{items.map(driver => <article key={driver.id} className="flex items-center gap-3 px-5 py-4"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fbf0f4] text-[#bd527b]"><Truck size={18}/></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{driver.name}</p><p className="mt-1 text-[11px] text-[#9a8e98]">{driver.plate ? `${driver.plate} · ${driver.model}` : "Veículo não vinculado"}</p></div><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${driver.active ? "bg-[#edf7f0] text-[#4d8a62]" : "bg-[#f3f0f2] text-[#9a8e98]"}`}>{driver.active ? "Ativo" : "Inativo"}</span></article>)}</div>}
        </section>
      </div>
    </main>
  );
}
