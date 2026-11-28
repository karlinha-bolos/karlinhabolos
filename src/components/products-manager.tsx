"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CakeSlice, Plus, Tags } from "lucide-react";

type Flavor = { id: string; name: string; active: boolean };
type Product = { id: string; flavorId: string; flavorName: string; size: "small" | "large"; defaultPrice: string; active: boolean };
const sizeLabels = { small: "Pequeno", large: "Grande" };

export default function ProductsManager() {
  const router = useRouter();
  const [flavors, setFlavors] = useState<Flavor[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [flavorName, setFlavorName] = useState("");
  const [flavorId, setFlavorId] = useState("");
  const [size, setSize] = useState<"small" | "large">("small");
  const [price, setPrice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingFlavor, setSavingFlavor] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [fr, pr] = await Promise.all([fetch("/api/flavors", { cache: "no-store" }), fetch("/api/products", { cache: "no-store" })]);
      const [fd, pd] = await Promise.all([fr.json(), pr.json()]);
      if (!fr.ok || !pr.ok) throw new Error(fd.error || pd.error || "Não foi possível carregar o catálogo.");
      setFlavors(fd.flavors); setProducts(pd.products);
      if (!flavorId && fd.flavors.length) setFlavorId(fd.flavors[0].id);
    } catch (err) { setError(err instanceof Error ? err.message : "Erro ao carregar catálogo."); }
    finally { setLoading(false); }
  }, [flavorId]);

  useEffect(() => { void load(); }, [load]);

  async function addFlavor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSavingFlavor(true); setError("");
    try {
      const response = await fetch("/api/flavors", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: flavorName }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível cadastrar.");
      setFlavorName(""); setFlavorId(data.flavor.id); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Erro ao cadastrar sabor."); }
    finally { setSavingFlavor(false); }
  }

  async function addProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSavingProduct(true); setError("");
    try {
      const response = await fetch("/api/products", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ flavorId, size, defaultPrice: price }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível salvar.");
      setPrice(""); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Erro ao salvar preço."); }
    finally { setSavingProduct(false); }
  }

  return (
    <main className="min-h-screen bg-[#f8f7f8] text-[#29232b]">
      <header className="flex h-[72px] items-center gap-3 border-b border-[#eee8ed] bg-white px-5 md:px-8"><button onClick={() => router.push("/")} className="rounded-lg p-2 text-[#817681] hover:bg-[#faf5f8]"><ArrowLeft size={19}/></button><div><p className="text-[11px] text-[#a296a1]">Bolos da Karlinha / Cadastros</p><h1 className="font-extrabold">Produtos e sabores</h1></div></header>
      <div className="mx-auto max-w-6xl p-5 md:p-8">
        <div className="mb-6"><h2 className="text-xl font-extrabold">Catálogo de bolos</h2><p className="mt-1 text-xs text-[#9a8e98]">Cadastre sabores e defina preços por tamanho.</p></div>
        {error && <p role="alert" className="mb-4 rounded-xl bg-[#fff0f1] p-3 text-xs text-[#b13d54]">{error}</p>}
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border border-[#eee8ed] bg-white p-5">
            <div className="mb-4 flex items-center gap-2"><Tags size={18} className="text-[#bd527b]"/><h3 className="text-sm font-extrabold">Sabores cadastrados</h3></div>
            <form onSubmit={addFlavor} className="flex gap-2"><input required maxLength={100} value={flavorName} onChange={e => setFlavorName(e.target.value)} placeholder="Ex.: Chocolate" className="h-11 min-w-0 flex-1 rounded-xl border border-[#eee5eb] px-3 text-sm outline-none focus:border-[#d98aa7]"/><button disabled={savingFlavor} className="flex items-center gap-1 rounded-xl bg-[#bd527b] px-3 text-xs font-bold text-white disabled:opacity-60"><Plus size={15}/> Adicionar</button></form>
            {loading ? <p className="py-8 text-center text-xs text-[#9a8e98]">Carregando...</p> : <div className="mt-4 flex flex-wrap gap-2">{flavors.map(flavor => <span key={flavor.id} className="rounded-full bg-[#fbf0f4] px-3 py-2 text-xs font-semibold text-[#96516d]">{flavor.name}</span>)}</div>}
          </section>
          <section className="rounded-2xl border border-[#eee8ed] bg-white p-5">
            <div className="mb-4 flex items-center gap-2"><CakeSlice size={18} className="text-[#bd527b]"/><h3 className="text-sm font-extrabold">Preço padrão</h3></div>
            <form onSubmit={addProduct} className="space-y-3">
              <label className="block"><span className="mb-1.5 block text-xs font-bold">Sabor</span><select required value={flavorId} onChange={e => setFlavorId(e.target.value)} className="h-11 w-full rounded-xl border border-[#eee5eb] px-3 text-sm"><option value="">Selecione</option>{flavors.filter(f => f.active).map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
              <div className="grid grid-cols-2 gap-3"><label className="block"><span className="mb-1.5 block text-xs font-bold">Tamanho</span><select value={size} onChange={e => setSize(e.target.value as "small" | "large")} className="h-11 w-full rounded-xl border border-[#eee5eb] px-3 text-sm"><option value="small">Pequeno</option><option value="large">Grande</option></select></label><label className="block"><span className="mb-1.5 block text-xs font-bold">Preço (R$)</span><input required inputMode="decimal" value={price} onChange={e => setPrice(e.target.value.replace(",", "."))} placeholder="0,00" className="h-11 w-full rounded-xl border border-[#eee5eb] px-3 text-sm outline-none focus:border-[#d98aa7]"/></label></div>
              <button disabled={savingProduct || !flavorId} className="w-full rounded-xl bg-[#bd527b] py-3 text-xs font-bold text-white disabled:opacity-50">{savingProduct ? "Salvando..." : "Salvar preço"}</button>
            </form>
          </section>
        </div>
        <section className="mt-5 overflow-hidden rounded-2xl border border-[#eee8ed] bg-white">
          <div className="border-b border-[#f1edf0] px-5 py-4"><h3 className="text-sm font-extrabold">Tabela de preços</h3><p className="mt-1 text-[11px] text-[#9a8e98]">Preços padrão por sabor e tamanho.</p></div>
          {loading ? <p className="p-8 text-center text-xs text-[#9a8e98]">Carregando tabela...</p> : products.length === 0 ? <p className="p-8 text-center text-xs text-[#9a8e98]">Nenhum preço cadastrado ainda.</p> : <div className="divide-y divide-[#f3eef2]">{products.map(product => <div key={product.id} className="flex items-center gap-3 px-5 py-4"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#fbf0f4] text-[#bd527b]"><CakeSlice size={17}/></span><div className="flex-1"><p className="text-sm font-bold">{product.flavorName}</p><p className="mt-1 text-[11px] text-[#9a8e98]">{sizeLabels[product.size]}</p></div><p className="text-sm font-extrabold tabular-nums">R$ {Number(product.defaultPrice).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p></div>)}</div>}
        </section>
      </div>
    </main>
  );
}
