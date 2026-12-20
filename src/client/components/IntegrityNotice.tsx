/**
 * Aviso de integridade: só aparece quando as invariantes de fechamento
 * divergem. No uso normal consistente, nada é exibido.
 */
export function IntegrityNotice({
  integrity,
}: {
  integrity?: { ok: boolean; issues: string[] };
}) {
  if (!integrity || integrity.ok) return null;
  return (
    <section
      role="alert"
      className="rounded-2xl border border-[#FF3B47]/60 bg-[#2A0E12] p-4 text-sm"
    >
      <h2 className="font-semibold text-[#FF3B47]">
        Divergência nos totais do mês
      </h2>
      <ul className="mt-1 list-disc pl-5 text-neutral-200">
        {integrity.issues.map((issue) => (
          <li key={issue}>{issue}</li>
        ))}
      </ul>
      <p className="mt-1 text-neutral-400">
        Confira os lançamentos antes de confiar nos números acima.
      </p>
    </section>
  );
}
