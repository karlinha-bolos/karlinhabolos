"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Pencil, Plus, Search, Users, X } from "lucide-react";

type Customer = {
  id: string; name: string; contactName: string | null; phone: string | null;
  address: string | null; paymentMode: "immediate" | "invoiced" | "both";
  creditLimit: string | null; active: boolean;
};
const paymentLabels = { immediate: "À vista", invoiced: "Faturado", both: "Ambos" };

export default function CustomersManager() {
  const router = useRouter();
  const [items, setItems] = useState<Customer[]>([]);
  const [term, setTerm] = useState("");
  const [editing, setEditing] = useState<Customer | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", contactName: "", phone: "", address: "", paymentMode: "immediate", creditLimit: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/customers?q=${encodeURIComponent(term)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Falha ao carregar.");
      setItems(data.customers);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao carregar clientes.");
    } finally { setLoading(false); }
  }, [term]);

  useEffect(() => { void load(); }, [load]);

  function startNew() {
    setEditing(null);
    setForm({ name: "", contactName: "", phone: "", address: "", paymentMode: "immediate", creditLimit: "" });
    setError("");
    setShowForm(true);
  }

  function startEdit(customer: Customer) {
    setEditing(customer);
    setForm({
      name: customer.name, contactName: customer.contactName || "", phone: customer.phone || "",
      address: customer.address || "", paymentMode: customer.paymentMode, creditLimit: customer.creditLimit || "",
    });
    setError("");
    setShowForm(true);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true); setError("");
    try {
      const response = await fetch(editing ? `/api/customers/${editing.id}` : "/api/customers", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível salvar.");
      setShowForm(false); setEditing(null); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Erro ao salvar."); }
    finally { setSaving(false); }
  }

  async function deactivate(customer: Customer) {
    if (!window.confirm(`Desativar o cadastro de ${customer.name}? O histórico será preservado.`)) return;
    try {
      const response = await fetch(`/api/customers/${customer.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível desativar.");
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Erro ao desativar."); }
  }

  return (
    <main className="min-h-screen bg-[#f8f7f8] text-[#29232b]">
      <header className="flex h-[72px] items-center justify-between border-b border-[#eee8ed] bg-white px-5 md:px-8">
        <div className="flex items-center gap-3"><button onClick={() => router.push("/")} className="rounded-lg p-2 text-[#817681] hover:bg-[#faf5f8]"><ArrowLeft size={19}/></button><div><p className="text-[11px] text-[#a296a1]">Bolos da Karlinha / Cadastros</p><h1 className="font-extrabold">Clientes</h1></div></div>
        <button onClick={startNew} className="flex items-center gap-2 rounded-xl bg-[#bd527b] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#a9436b]"><Plus size={16}/> Novo cliente</button>
      </header>
      <div className="mx-auto max-w-6xl p-5 md:p-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-extrabold">Cadastro de clientes</h2><p className="mt-1 text-xs text-[#9a8e98]">Gerencie contatos e condições comerciais.</p></div><div className="flex h-10 w-full max-w-sm items-center gap-2 rounded-xl border border-[#eee8ed] bg-white px-3"><Search size={16} className="text-[#a79ba6]"/><input value={term} onChange={e => setTerm(e.target.value)} placeholder="Buscar por nome ou telefone" className="w-full bg-transparent text-xs outline-none"/></div></div>
        {error && !showForm && <p role="alert" className="mb-4 rounded-xl bg-[#fff0f1] p-3 text-xs text-[#b13d54]">{error}</p>}
        <section className="overflow-hidden rounded-2xl border border-[#eee8ed] bg-white">
          <div className="flex items-center gap-2 border-b border-[#f1edf0] px-5 py-4"><Users size={17} className="text-[#bd527b]"/><span className="text-sm font-bold">Clientes cadastrados</span><span className="ml-auto text-xs text-[#9a8e98]">{items.length} registros</span></div>
          {loading ? <p className="p-8 text-center text-sm text-[#9a8e98]">Carregando clientes...</p> : items.length === 0 ? <div className="p-10 text-center"><Users size={28} className="mx-auto text-[#c9bdc7]"/><p className="mt-3 text-sm font-semibold">Nenhum cliente encontrado</p><p className="mt-1 text-xs text-[#a69ba5]">Cadastre o primeiro cliente ou ajuste a busca.</p></div> :
            <div className="divide-y divide-[#f3eef2]">{items.map(customer => <article key={customer.id} className="flex flex-wrap items-center gap-3 px-5 py-4"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fbedf2] text-sm font-extrabold text-[#bd527b]">{customer.name.slice(0,1).toUpperCase()}</div><div className="min-w-[150px] flex-1"><p className="text-sm font-bold">{customer.name}</p><p className="mt-1 text-[11px] text-[#9a8e98]">{customer.phone || "Sem telefone"}{customer.contactName ? ` · ${customer.contactName}` : ""}</p></div><span className="rounded-full bg-[#f8f4f6] px-3 py-1 text-[10px] font-bold text-[#837783]">{paymentLabels[customer.paymentMode]}</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${customer.active ? "bg-[#edf7f0] text-[#4d8a62]" : "bg-[#f3f0f2] text-[#9a8e98]"}`}>{customer.active ? "Ativo" : "Inativo"}</span><button onClick={() => startEdit(customer)} title="Editar" className="rounded-lg p-2 text-[#887b87] hover:bg-[#faf5f8]"><Pencil size={16}/></button>{customer.active && <button onClick={() => void deactivate(customer)} title="Desativar" className="rounded-lg p-2 text-[#ad7886] hover:bg-[#fff3f5]"><X size={16}/></button>}</article>)}</div>}
        </section>
      </div>
      {showForm && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 sm:items-center sm:p-5"><section className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl"><div className="mb-5 flex items-center justify-between"><div><h2 className="text-lg font-extrabold">{editing ? "Editar cliente" : "Novo cliente"}</h2><p className="mt-1 text-xs text-[#9a8e98]">Preencha os dados do estabelecimento.</p></div><button onClick={() => setShowForm(false)} className="rounded-lg p-2 text-[#887b87] hover:bg-[#faf5f8]"><X size={18}/></button></div>
          <form onSubmit={submit} className="space-y-4">
            <label className="block"><span className="mb-1.5 block text-xs font-bold">Nome do estabelecimento *</span><input required maxLength={180} value={form.name} onChange={e => setForm({...form,name:e.target.value})} className="h-11 w-full rounded-xl border border-[#eee5eb] px-3 text-sm outline-none focus:border-[#d98aa7]"/></label>
            <div className="grid gap-4 sm:grid-cols-2"><label className="block"><span className="mb-1.5 block text-xs font-bold">Pessoa de contato</span><input maxLength={140} value={form.contactName} onChange={e => setForm({...form,contactName:e.target.value})} className="h-11 w-full rounded-xl border border-[#eee5eb] px-3 text-sm outline-none focus:border-[#d98aa7]"/></label><label className="block"><span className="mb-1.5 block text-xs font-bold">Telefone</span><input maxLength={30} value={form.phone} onChange={e => setForm({...form,phone:e.target.value})} className="h-11 w-full rounded-xl border border-[#eee5eb] px-3 text-sm outline-none focus:border-[#d98aa7]"/></label></div>
            <label className="block"><span className="mb-1.5 block text-xs font-bold">Endereço</span><textarea maxLength={5000} rows={2} value={form.address} onChange={e => setForm({...form,address:e.target.value})} className="w-full rounded-xl border border-[#eee5eb] p-3 text-sm outline-none focus:border-[#d98aa7]"/></label>
            <div className="grid gap-4 sm:grid-cols-2"><label className="block"><span className="mb-1.5 block text-xs font-bold">Pagamento</span><select value={form.paymentMode} onChange={e => setForm({...form,paymentMode:e.target.value})} className="h-11 w-full rounded-xl border border-[#eee5eb] px-3 text-sm"><option value="immediate">À vista</option><option value="invoiced">Faturado</option><option value="both">Ambos</option></select></label><label className="block"><span className="mb-1.5 block text-xs font-bold">Limite de crédito (R$)</span><input inputMode="decimal" value={form.creditLimit} onChange={e => setForm({...form,creditLimit:e.target.value.replace(",",".")})} placeholder="Opcional" className="h-11 w-full rounded-xl border border-[#eee5eb] px-3 text-sm outline-none focus:border-[#d98aa7]"/></label></div>
            {error && <p role="alert" className="rounded-xl bg-[#fff0f1] p-3 text-xs text-[#b13d54]">{error}</p>}
            <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setShowForm(false)} className="rounded-xl border border-[#eee5eb] px-4 py-3 text-xs font-bold text-[#827582]">Cancelar</button><button disabled={saving} className="rounded-xl bg-[#bd527b] px-5 py-3 text-xs font-bold text-white disabled:opacity-60">{saving ? "Salvando..." : "Salvar cliente"}</button></div>
          </form>
        </section></div>}
      </main>
  );
}
