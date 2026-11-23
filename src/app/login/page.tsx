"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { CakeSlice, LockKeyhole, UserRound } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [cpf, setCpf] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cpf: cpf.replace(/\\D/g, ""), password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível entrar.");
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao entrar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8f4f6] px-4 py-10">
      <section className="w-full max-w-md rounded-3xl border border-[#f0e4ea] bg-white p-7 shadow-[0_18px_60px_rgba(78,40,58,.08)] sm:p-9">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#fbe8ef] text-[#bd527b]"><CakeSlice size={27}/></div>
        <div className="mt-5 text-center">
          <h1 className="text-2xl font-extrabold tracking-tight text-[#352b31]">Bolos da Karlinha</h1>
          <p className="mt-1 text-sm text-[#968a95]">Sistema de Gestão & Distribuição</p>
        </div>
        <form onSubmit={submit} className="mt-8 space-y-5">
          <label className="block">
            <span className="mb-2 block text-xs font-bold text-[#655965]">CPF</span>
            <span className="flex h-12 items-center gap-3 rounded-xl border border-[#eee5eb] px-4 focus-within:border-[#d98aa7]">
              <UserRound size={17} className="text-[#ad9eaa]"/>
              <input value={cpf} onChange={e => setCpf(e.target.value)} inputMode="numeric" autoComplete="username" placeholder="Digite seu CPF" maxLength={14} className="w-full bg-transparent text-sm outline-none placeholder:text-[#c1b6bf]" required/>
            </span>
          </label>
          <label className="block">
            <span className="mb-2 block text-xs font-bold text-[#655965]">Senha</span>
            <span className="flex h-12 items-center gap-3 rounded-xl border border-[#eee5eb] px-4 focus-within:border-[#d98aa7]">
              <LockKeyhole size={17} className="text-[#ad9eaa]"/>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" placeholder="Digite sua senha" className="w-full bg-transparent text-sm outline-none placeholder:text-[#c1b6bf]" required/>
            </span>
          </label>
          {error && <p role="alert" className="rounded-xl bg-[#fff0f1] px-4 py-3 text-xs font-medium text-[#b13d54]">{error}</p>}
          <button type="submit" disabled={loading} className="h-12 w-full rounded-xl bg-[#bd527b] text-sm font-bold text-white transition hover:bg-[#a9436b] disabled:cursor-wait disabled:opacity-60">{loading ? "Entrando..." : "Entrar no sistema"}</button>
        </form>
        <p className="mt-6 text-center text-[11px] leading-5 text-[#b0a5af]">Acesso restrito a usuários cadastrados pela administração.</p>
      </section>
    </main>
  );
}
