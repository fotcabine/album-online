'use client';

// Tela mostrada quando o teste grátis de 24 horas encerra: o link para
// de abrir o álbum (os dados não são apagados) e a cliente é chamada
// para contratar o ALL MOMENTS para o evento de verdade.
import Image from 'next/image';

const WHATSAPP =
  'https://wa.me/5521992801818?text=' +
  encodeURIComponent(
    'Olá! Testei o ALL MOMENTS no teste grátis e quero contratar para o meu evento. Pode me passar os planos?'
  );

export default function TesteEncerrado() {
  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col items-center justify-center p-6 text-center">
      <Image
        src="/logo-fundo-preto.png"
        alt="FotCabine"
        width={180}
        height={56}
        className="h-11 w-auto object-contain mb-6"
        priority
      />
      <p className="text-5xl">⏰</p>
      <h1 className="mt-4 text-3xl font-black">
        Seu teste <span className="text-[#FF6600]">encerrou</span>
      </h1>
      <p className="mt-3 max-w-md text-zinc-400 leading-relaxed">
        As 24 horas do teste grátis acabaram. Gostou de ver a rede social da sua festa
        funcionando? No evento de verdade é sem limite de fotos, sem marca d&apos;água
        e com a galeria online por 90 dias.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <a
          href="https://allmoments.fotcabine.com.br/#valores"
          className="bg-[#FF6600] hover:bg-[#ff7a26] text-black font-bold px-7 py-3.5 rounded-full"
        >
          Ver os planos
        </a>
        <a
          href={WHATSAPP}
          target="_blank"
          rel="noopener noreferrer"
          className="border border-[#FF6600] text-[#FF6600] hover:bg-[#FF6600] hover:text-black font-bold px-7 py-3.5 rounded-full"
        >
          Chamar no WhatsApp
        </a>
      </div>
      <p className="mt-8 text-xs text-zinc-600">
        ALL MOMENTS • Fot Cabine — todos os momentos, reunidos para você
      </p>
    </div>
  );
}
