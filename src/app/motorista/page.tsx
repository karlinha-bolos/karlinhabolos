import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { CakeSlice, ClipboardList, MapPin, Wallet } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DriverHome() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  if (user.role !== "driver") redirect("/");

  return (
    <main className="min-h-screen bg-[#f8f5f7] px-4 py-6 text-[#352b31]">
      <div className="mx-auto max-w-lg">
        <header className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#fbe8ef] text-[#bd527b]"><CakeSlice size={22}/></span>
          <div><p className="text-xs text-[#9a8e98]">Bolos da Karlinha</p><h1 className="font-extrabold">Olá, {user.name}</h1></div>
        </header>
        <section className="mt-5 rounded-2xl bg-[#bd527b] p-5 text-white">
          <p className="text-sm font-semibold text-white/80">Área do motorista</p>
          <h2 className="mt-1 text-2xl font-extrabold">Sua rota, na palma da mão.</h2>
          <p className="mt-2 text-sm leading-6 text-white/85">Este acesso é exclusivo para motoristas. As operações serão liberadas conforme a ativação da distribuição e dos dados da rota.</p>
        </section>
        <section className="mt-5 grid gap-3">
          {[
            { icon: MapPin, title: "Minha rota", detail: "Clientes e sequência de paradas" },
            { icon: ClipboardList, title: "Carga e fechamento", detail: "Quantidades, vendas, trocas e retornos" },
            { icon: Wallet, title: "Prestação de contas", detail: "Dinheiro, Pix e retirada para combustível" },
          ].map(({ icon: Icon, title, detail }) => (
            <article key={title} className="flex items-center gap-4 rounded-2xl border border-[#eee5eb] bg-white p-4">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#fbf0f4] text-[#bd527b]"><Icon size={20}/></span>
              <div><h3 className="text-sm font-bold">{title}</h3><p className="mt-1 text-xs text-[#9a8e98]">{detail}</p></div>
            </article>
          ))}
        </section>
        <p className="mt-6 text-center text-[11px] text-[#a99eaa]">Acesso individual e protegido.</p>
      </div>
    </main>
  );
}
