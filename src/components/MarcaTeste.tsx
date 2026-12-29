// Selo visível do teste grátis sobre a foto (a marca gravada na
// imagem vem do servidor; este selo deixa claro na tela que é teste).
export default function MarcaTeste({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute left-2 top-2 z-10 select-none rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-[#FF8A3D] ${className}`}
    >
      Teste • Fot Cabine
    </span>
  );
}
