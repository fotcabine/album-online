import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { connection } from 'next/server';
import Image from 'next/image';
import SeloDesafio from '@/components/SeloDesafio';
import ProvaSocialPopup from '@/components/ProvaSocialPopup';
import ContagemRegressiva from '@/components/ContagemRegressiva';
import EfeitoLancamento from '@/components/EfeitoLancamento';
import TesteGratisForm from '@/components/TesteGratisForm';
import { antesDoLancamento } from '@/lib/lancamento';

// Antes do lançamento (29/12/2026 às 18h30), a vitrine de venda fica
// fechada com contagem regressiva (pedido de Felipe em 28/12/2026);
// depois, abre automaticamente. ?previa=1 mostra a vitrine aberta antes,
// para conferência interna. albumonline, /e/[slug], contratante e
// painel nunca são bloqueados.

// A página de vendas vive em allmoments.fotcabine.com.br.
// Em albumonline.fotcabine.com.br (endereço original, onde fica a ADM),
// a home é só uma página de acesso, sem tabela de preços.
// Preview da Vercel e localhost mostram a vitrine, para conferência.
// A home depende do host da requisição, então é renderizada por requisição.
export const instant = false;
async function isAlbumOnlineHost(): Promise<boolean> {
  const host = ((await headers()).get('host') ?? '').toLowerCase();
  return host.startsWith('albumonline.');
}

export async function generateMetadata(): Promise<Metadata> {
  // A decisão contagem/vitrine depende da hora da visita: nunca pode vir
  // do HTML prerenderizado no build (foi o que travou a abertura às
  // 18h30 de 29/12/2026 — relógio zerado, página da contagem em cache).
  await connection();
  if (await isAlbumOnlineHost()) {
    return {
      title: 'ALL MOMENTS • Fot Cabine',
      description:
        'Acesso ao álbum do seu evento pelo link exclusivo enviado pela Fot Cabine. Área de gestão restrita.',
      robots: { index: false, follow: false },
    };
  }
  if (antesDoLancamento()) {
    return {
      metadataBase: new URL('https://allmoments.fotcabine.com.br'),
      title: 'ALL MOMENTS • Vem novidade aí! — Fot Cabine',
      description:
        'Uma rede social na sua festa... Lançamento hoje, 29/12, às 18h30, no @fotcabine.',
      alternates: { canonical: 'https://allmoments.fotcabine.com.br' },
    };
  }
  return {
    metadataBase: new URL('https://allmoments.fotcabine.com.br'),
    title: 'ALL MOMENTS • Álbum Online Fot Cabine — todos os momentos, reunidos para você',
    description:
      'Álbum colaborativo da Fot Cabine: convidados enviam fotos por QR Code, sem baixar app, e você recebe um link com todas as fotos da festa. Planos Digital R$ 59, Interativo R$ 79 (comentários, curtidas, Desafios Surpresa e álbum de recados) e Combo com equipamento Fot Cabine R$ 89. Atendimento online para todo o Brasil.',
    alternates: { canonical: 'https://allmoments.fotcabine.com.br' },
  };
}

const WHATSAPP =
  'https://wa.me/5521992801818?text=' +
  encodeURIComponent(
    'Olá! Acessei a página do ALL MOMENTS e gostaria de um orçamento do álbum online para o meu evento.'
  );

const whatsappPlano = (plano: string, valor: string) =>
  'https://wa.me/5521992801818?text=' +
  encodeURIComponent(
    `Olá! Acessei a página do ALL MOMENTS e quero o plano ${plano} (${valor}) para o meu evento. Pode me passar mais informações?`
  );

const planos = [
  {
    nome: 'Digital',
    chamada: 'O essencial, sem complicação',
    resumo: 'Todas as fotos dos convidados reunidas num álbum só, direto do celular para você.',
    valor: 'R$ 59',
    nota: 'por evento',
    destaque: false,
    itens: [
      'Link exclusivo do seu evento',
      'QR Code para enviar fotos sem baixar app',
      'Cards em PDF inclusos',
      'Galeria online por 90 dias após o evento',
      'Download de todas as fotos',
    ],
    botao: 'Quero o Digital',
  },
  {
    nome: 'Interativo',
    chamada: 'Uma rede social na sua festa!',
    resumo:
      'Acesso liberado para todos os convidados comentarem e curtirem as fotos uns dos outros. A festa continua acontecendo dentro do álbum!',
    valor: 'R$ 79',
    nota: 'por evento',
    destaque: true,
    selo: 'O queridinho das festas',
    itens: [
      'Tudo do Digital, e mais:',
      '💬 Comentários em todas as fotos postadas',
      '❤️ Curtidas para os melhores momentos',
      'Cards personalizados',
      '🎯 Desafios Surpresa no feed da festa',
      '📖 Álbum digital com fotos e recados dos convidados',
    ],
    botao: 'Quero o Interativo',
  },
  {
    nome: 'Combo com Equipamento Fot Cabine',
    chamada: 'A experiência completa na festa',
    resumo: 'O Interativo completo, com a nossa equipe levando os cards impressos para as mesas.',
    valor: 'R$ 89',
    nota: 'no combo com equipamento Fot Cabine',
    destaque: false,
    selo: 'Digital + Interativo',
    itens: [
      'Digital + Interativo completos: você não perde nada, só agrega',
      'Até 40 cards 10x15 impressos e personalizados',
      'Cards distribuídos nas mesas pela nossa equipe',
      'Apenas para cidades atendidas pela Fot Cabine',
    ],
    botao: 'Quero o Combo',
  },
];

const passos = [
  {
    numero: '1',
    titulo: 'QR Code nas mesas',
    texto:
      'Você recebe cards personalizados com o QR Code do seu evento para espalhar pelas mesas da festa.',
  },
  {
    numero: '2',
    titulo: 'Convidados enviam sem app',
    texto:
      'Cada convidado aponta a câmera do celular, abre o link e envia as fotos que registrou. Sem baixar nada, sem cadastro.',
  },
  {
    numero: '3',
    titulo: 'Você recebe tudo num link só',
    texto:
      'Todas as fotos reunidas numa galeria online exclusiva do seu evento, com download completo para guardar para sempre.',
  },
];

const beneficios = [
  {
    titulo: 'Sem baixar aplicativo',
    texto: 'Funciona direto no navegador de qualquer celular, iPhone ou Android. Até a vovó consegue usar.',
  },
  {
    titulo: 'A festa por todos os olhares',
    texto: 'O fotógrafo registra o oficial. Os convidados registram o abraço na mesa, a risada na pista, o momento que ninguém viu.',
  },
  {
    titulo: 'Galeria online por 90 dias',
    texto: 'Depois do evento, a galeria fica no ar por 90 dias para você baixar todas as fotos com calma.',
  },
  {
    titulo: 'Download de todas as fotos',
    texto: 'Baixe o álbum completo e guarde as fotos para sempre, sem depender de pedir foto por foto no WhatsApp.',
  },
  {
    titulo: 'Cards personalizados inclusos',
    texto: 'Arte dos cards de mesa com nome e data do seu evento, em PDF pronto para imprimir.',
  },
  {
    titulo: 'Desde 2014, para todo o Brasil',
    texto: 'Serviço da Fot Cabine, empresa da Família Teixeira, administrado a distância: funciona em casamentos, 15 anos, formaturas e confraternizações em qualquer cidade.',
  },
];

const faq = [
  {
    pergunta: 'Os convidados precisam baixar algum aplicativo?',
    resposta:
      'Não. Eles apontam a câmera do celular para o QR Code, o álbum abre direto no navegador e já podem enviar as fotos. Sem download e sem cadastro.',
  },
  {
    pergunta: 'Como recebo as fotos depois da festa?',
    resposta:
      'Você recebe um link exclusivo do seu evento com todas as fotos enviadas pelos convidados. A galeria fica online por 90 dias após o evento e você pode baixar todas as fotos nesse período. Nos planos Interativo e Combo, você baixa também um álbum digital em PDF com as fotos e os recados dos convidados.',
  },
  {
    pergunta: 'Para quais eventos serve o ALL MOMENTS?',
    resposta:
      'Casamentos, 15 anos, formaturas, aniversários e confraternizações — qualquer festa em que os convidados registrem momentos pelo celular.',
  },
  {
    pergunta: 'Qual a diferença entre Digital, Interativo e Combo?',
    resposta:
      'O Digital (R$ 59) é o essencial: link exclusivo, QR Code, cards em PDF, galeria por 90 dias e download de todas as fotos. O Interativo (R$ 79) transforma o álbum numa rede social da sua festa: inclui tudo do Digital e libera comentários e curtidas para todos os convidados nas fotos uns dos outros, além de cards personalizados, Desafios Surpresa e o álbum digital com fotos e recados. O Combo (R$ 89) é o Digital + Interativo completos com até 40 cards 10x15 impressos e personalizados distribuídos nas mesas pela nossa equipe, fechando qualquer equipamento do portfólio Fot Cabine — apenas para cidades atendidas pela Fot Cabine. Você não perde nada de um plano para o outro: só agrega.',
  },
  {
    pergunta: 'Como funciona o combo com equipamento?',
    resposta:
      'Fechando qualquer equipamento do portfólio Fot Cabine (cabine de fotos, totens, plataforma 360 e mais), você leva o Digital + Interativo completos por R$ 89, com até 40 cards 10x15 impressos e personalizados agregados e distribuídos nas mesas pela nossa equipe. Disponível apenas para cidades atendidas pela Fot Cabine.',
  },
  {
    pergunta: 'Vocês atendem em quais cidades?',
    resposta:
      'Os planos Digital e Interativo atendem em todas: são administrados a distância, você recebe o link e os cards do seu evento e usa em qualquer cidade do Brasil. O Combo, por envolver nossa equipe e equipamento no local, é apenas para cidades atendidas pela Fot Cabine.',
  },
];

function AcessoPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-white selection:bg-[#FF6600] selection:text-black flex flex-col">
      <main className="flex-1 flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-md text-center">
          <Image
            src="/logo-fundo-preto.png"
            alt="Fot Cabine — logo completa"
            width={160}
            height={160}
            className="mx-auto w-40 h-auto object-contain"
            priority
          />
          <h1 className="mt-8 text-4xl font-black leading-none tracking-tight">
            ALL <span className="text-[#FF6600]">MOMENTS</span>
          </h1>
          <p className="mt-3 text-zinc-300">
            todos os momentos, reunidos para você.
          </p>
          <p className="mt-6 text-zinc-400 leading-relaxed">
            O acesso às fotos do seu evento é pelo{' '}
            <strong className="text-zinc-200">link exclusivo</strong> enviado pela Fot Cabine
            (o mesmo do QR Code das mesas). Se você é convidado ou contratante, abra esse link
            para ver e enviar fotos.
          </p>
          <a
            href="https://allmoments.fotcabine.com.br"
            className="inline-block mt-8 bg-[#FF6600] hover:bg-[#ff7a26] text-black font-bold px-6 py-3 rounded-full"
          >
            Conhecer o ALL MOMENTS
          </a>
          <div className="mt-12 border-t border-zinc-900 pt-6">
            <a
              href="/painel-gestao-restrito"
              className="text-sm text-zinc-500 hover:text-[#FF6600]"
            >
              Área de gestão (acesso restrito)
            </a>
          </div>
        </div>
      </main>
      <footer className="px-6 py-6 border-t border-zinc-900 bg-black text-center text-xs text-zinc-600">
        Fot Cabine © 2026 • Desde 2014 • Família Teixeira
      </footer>
    </div>
  );
}

export default async function RootPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  // Renderiza por requisição: antes das 18h30 contagem, depois vitrine,
  // sem depender de cache/prerender do build.
  await connection();
  if (await isAlbumOnlineHost()) {
    return <AcessoPage />;
  }
  const params = await searchParams;
  const previa = params.previa === '1';
  if (antesDoLancamento() && !previa) {
    return <ContagemRegressiva />;
  }
  // ?previa=1&efeito=1 força o efeito de lançamento para conferência
  // interna antes da janela automática de 24h. Não divulgar.
  return <VitrinePage forcarEfeito={previa && params.efeito === '1'} />;
}

function VitrinePage({ forcarEfeito = false }: { forcarEfeito?: boolean }) {
  return (
    <div className="min-h-screen bg-zinc-950 text-white selection:bg-[#FF6600] selection:text-black">
      <EfeitoLancamento forcar={forcarEfeito} />
      <header className="sticky top-0 z-10 bg-black/95 border-b-4 border-[#FF6600] px-6 py-3 shadow-md">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <Image
            src="/logo-fundo-preto.png"
            alt="Fot Cabine"
            width={130}
            height={40}
            className="h-9 w-auto object-contain"
            priority
          />
          <nav className="hidden md:flex items-center gap-6 text-sm text-zinc-300">
            <a href="#como-funciona" className="hover:text-[#FF6600]">Como funciona</a>
            <a href="#teste-gratis" className="hover:text-[#FF6600]">Teste grátis</a>
            <a href="#valores" className="hover:text-[#FF6600]">Valores</a>
            <a href="#duvidas" className="hover:text-[#FF6600]">Dúvidas</a>
            <a href="https://fotcabine.com.br" className="hover:text-[#FF6600]">fotcabine.com.br</a>
          </nav>
          <a
            href={WHATSAPP}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-[#FF6600] hover:bg-[#ff7a26] text-black font-bold text-sm px-4 py-2 rounded-full whitespace-nowrap"
          >
            Pedir orçamento
          </a>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="px-6 py-14 md:py-20">
          <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-12 items-center">
            <div>
              <p className="inline-block bg-[#FF6600]/15 text-[#FF6600] border border-[#FF6600]/40 text-xs font-bold tracking-widest uppercase px-3 py-1 rounded-full">
                Agenda 2027 aberta
              </p>
              <h1 className="mt-5 text-5xl md:text-6xl font-black leading-none tracking-tight">
                ALL <span className="text-[#FF6600]">MOMENTS</span>
              </h1>
              <p className="mt-4 text-2xl md:text-3xl font-light text-zinc-200">
                todos os momentos, reunidos para você.
              </p>
              <p className="mt-5 text-zinc-400 leading-relaxed max-w-lg">
                O álbum colaborativo da Fot Cabine: seus convidados enviam as fotos da festa
                por QR Code, sem baixar aplicativo, e você recebe um link com todas as fotos —
                a festa pelo olhar de quem você ama.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href={WHATSAPP}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-[#FF6600] hover:bg-[#ff7a26] text-black font-bold px-6 py-3 rounded-full"
                >
                  Quero o ALL MOMENTS
                </a>
                <a
                  href="#valores"
                  className="border border-zinc-700 hover:border-[#FF6600] hover:text-[#FF6600] font-bold px-6 py-3 rounded-full"
                >
                  Ver valores
                </a>
              </div>
              <p className="mt-6 text-sm text-zinc-500">
                Desde 2014 • Família Teixeira • Atendimento online para todo o Brasil
              </p>
            </div>
            <div className="mx-auto w-full max-w-sm">
              <Image
                src="/all-moments-arte.jpg"
                alt="ALL MOMENTS — todos os momentos, reunidos para você. Convidado compartilhando foto por QR Code e álbum com as fotos da festa."
                width={1024}
                height={1536}
                className="w-full h-auto rounded-3xl border border-zinc-800 shadow-2xl"
                priority
              />
            </div>
          </div>
        </section>

        {/* Como funciona */}
        <section id="como-funciona" className="px-6 py-14 bg-zinc-900/50 border-y border-zinc-900">
          <div className="max-w-6xl mx-auto">
            <h2 className="text-3xl md:text-4xl font-black">
              Como <span className="text-[#FF6600]">funciona</span>
            </h2>
            <p className="mt-3 text-zinc-400 max-w-2xl">
              Em 3 passos, cada convidado vira parte da sua história. Diferentes olhares.
              Uma só história.
            </p>
            <div className="mt-10 grid md:grid-cols-3 gap-6">
              {passos.map((passo) => (
                <article
                  key={passo.numero}
                  className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6"
                >
                  <div className="w-11 h-11 rounded-full bg-[#FF6600] text-black font-black text-xl flex items-center justify-center">
                    {passo.numero}
                  </div>
                  <h3 className="mt-4 text-xl font-bold">{passo.titulo}</h3>
                  <p className="mt-2 text-zinc-400 leading-relaxed">{passo.texto}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Benefícios */}
        <section className="px-6 py-14">
          <div className="max-w-6xl mx-auto">
            <h2 className="text-3xl md:text-4xl font-black">
              Por que ter o <span className="text-[#FF6600]">ALL MOMENTS</span> na sua festa
            </h2>
            <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {beneficios.map((item) => (
                <article key={item.titulo} className="border-l-4 border-[#FF6600] pl-5 py-1">
                  <h3 className="text-lg font-bold">{item.titulo}</h3>
                  <p className="mt-1 text-zinc-400 leading-relaxed">{item.texto}</p>
                </article>
              ))}
            </div>
          </div>
        </section>


        {/* Desafios Surpresa */}
        <section id="desafios" className="px-6 py-14 bg-black border-y-4 border-[#FF6600]">
          <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-10 items-center">
            <div>
              <p className="inline-block bg-[#FF6600] text-black text-xs font-black tracking-widest uppercase px-3 py-1 rounded-full">Nos planos Interativo e Combo</p>
              <h2 className="mt-5 text-3xl md:text-5xl font-black leading-tight">🎯 Desafios Surpresa<br /><span className="text-[#FF6600]">Quem será o próximo?</span></h2>
              <p className="mt-4 text-zinc-300 leading-relaxed">
                A qualquer momento da festa, <strong className="text-white">um convidado é escolhido de surpresa</strong> — sem aviso,
                sem regra visível — e recebe um desafio fotográfico: foto com os noivos, a pose mais divertida da pista,
                o brinde da mesa mais animada… Quem cumpre entra no feed com o selo
                <strong className="text-[#FF6600]"> Desafio cumprido</strong>
              </p>
              <p className="mt-3 text-zinc-400 leading-relaxed">
                Ninguém sabe quem será o próximo — e é isso que mantém todo mundo de olho no feed a festa inteira.
                Não é só um álbum: é a rede social privada da sua festa.
              </p>
            </div>
            <div className="relative mx-auto w-full max-w-sm bg-zinc-950 border-2 border-[#FF6600] rounded-3xl p-7 text-center shadow-2xl shadow-[#FF6600]/20">
              <SeloDesafio className="absolute -top-3 -right-2 h-10 w-10 rotate-12 sm:-right-3" />
              <p className="text-5xl">🎯</p>
              <p className="mt-3 text-2xl font-black">Você foi escolhido!</p>
              <p className="mt-1 text-xs uppercase tracking-widest text-[#FF6600] font-bold">Desafio Surpresa</p>
              <p className="mt-4 text-lg text-zinc-100">“Foto com os noivos”</p>
              <p className="mt-3 text-sm text-zinc-400">Poste a foto do desafio e ela entra no feed com o selo <strong className="text-white">Desafio cumprido</strong></p>
              <span className="mt-6 block bg-[#FF6600] text-white font-bold py-3.5 rounded-xl">Cumprir desafio 📸</span>
            </div>
          </div>
        </section>

        {/* Álbum de recados */}
        <section id="album-recados" className="px-6 py-14">
          <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-10 items-center">
            <div>
              <p className="inline-block bg-[#FF6600]/15 text-[#FF6600] border border-[#FF6600]/40 text-xs font-bold tracking-widest uppercase px-3 py-1 rounded-full">Depois da festa • Interativo e Combo</p>
              <h2 className="mt-5 text-3xl md:text-5xl font-black leading-tight">Um álbum digital com fotos <span className="text-[#FF6600]">e recados</span></h2>
              <p className="mt-4 text-zinc-300 leading-relaxed">
                Na sua área exclusiva, você baixa de dois jeitos: <strong className="text-white">todas as fotos soltas</strong>,
                para revelar e compartilhar como quiser, e um <strong className="text-white">álbum digital em PDF</strong> já montado,
                com a foto de capa do seu evento, cada foto acompanhada dos comentários dos convidados como recadinhos,
                as mensagens deixadas na entrada e até o selo dos Desafios Surpresa cumpridos.
              </p>
              <p className="mt-3 text-zinc-400 leading-relaxed">
                É a lembrança pronta para guardar, imprimir ou mandar para a família — sem precisar caçar foto por foto no WhatsApp.
              </p>
            </div>
            <div className="mx-auto w-full max-w-sm space-y-4">
              <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6">
                <p className="text-3xl">📥</p>
                <p className="mt-2 font-bold">Baixar tudo</p>
                <p className="mt-1 text-sm text-zinc-400">Todas as fotos e mensagens do evento, em qualidade original.</p>
              </div>
              <div className="bg-zinc-950 border-2 border-[#FF6600] rounded-3xl p-6 shadow-2xl shadow-[#FF6600]/20">
                <p className="text-3xl">📖</p>
                <p className="mt-2 font-bold">Álbum de recados em PDF</p>
                <p className="mt-1 text-sm text-zinc-400">Fotos, comentários como recados e curtidas, montados num álbum digital da sua festa.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Teste grátis de 24 horas */}
        <section id="teste-gratis" className="px-6 py-14 bg-black border-y-4 border-[#FF6600]">
          <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-10 items-center">
            <div>
              <p className="inline-block bg-[#FF6600] text-black text-xs font-black tracking-widest uppercase px-3 py-1 rounded-full">
                Teste grátis por 24 horas
              </p>
              <h2 className="mt-5 text-3xl md:text-5xl font-black leading-tight">
                Quer ver funcionando <span className="text-[#FF6600]">antes de fechar?</span>
              </h2>
              <p className="mt-4 text-zinc-300 leading-relaxed">
                Abra um teste agora e viva a experiência completa do plano Interativo:
                a rede social da sua festa, com feed, comentários e curtidas de verdade.
              </p>
              <ul className="mt-5 space-y-2 text-zinc-200">
                <li>✓ Até <strong>15 fotos</strong> postadas pelos convidados</li>
                <li>✓ <strong>3 Desafios Surpresa</strong> 🎯 durante o teste</li>
                <li>✓ Comentários e curtidas liberados para todo mundo</li>
                <li>✓ Álbum de recados em PDF com marca d&apos;água Fot Cabine</li>
                <li>✓ Acesso aberto por <strong>24 horas</strong> após a criação</li>
              </ul>
              <p className="mt-4 text-sm text-zinc-500 leading-relaxed">
                No seu evento de verdade, sem limite de fotos, sem marca d&apos;água e com a
                galeria online por 90 dias.
              </p>
            </div>
            <TesteGratisForm />
          </div>
        </section>

        {/* Valores */}
        <section id="valores" className="px-6 py-14 bg-zinc-900/50 border-y border-zinc-900">
          <div className="max-w-6xl mx-auto">
            <h2 className="text-3xl md:text-4xl font-black">
              Valores <span className="text-[#FF6600]">sem surpresa</span>
            </h2>
            <p className="mt-3 text-zinc-400 max-w-2xl">
              Pagamento único por evento. Escolha como a sua festa vai viver dentro do álbum:
              só as fotos, a rede social completa ou a experiência com a nossa equipe no local.
            </p>
            <div className="mt-10 grid md:grid-cols-3 gap-6 items-stretch">
              {planos.map((plano) => (
                <article
                  key={plano.nome}
                  className={`relative bg-zinc-950 rounded-3xl p-8 flex flex-col ${plano.destaque ? 'border-2 border-[#FF6600] shadow-2xl shadow-[#FF6600]/20' : 'border border-zinc-800'}`}
                >
                  {plano.selo && (
                    <span className="absolute -top-3 left-8 bg-[#FF6600] text-black text-xs font-black tracking-wide uppercase px-3 py-1 rounded-full">
                      {plano.selo}
                    </span>
                  )}
                  <h3 className="text-xl font-bold">{plano.nome}</h3>
                  <p
                    className={`mt-3 font-black leading-tight ${plano.destaque ? 'text-3xl text-[#FF6600]' : 'text-2xl text-zinc-100'}`}
                  >
                    {plano.chamada}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-zinc-400">{plano.resumo}</p>
                  <p className={`mt-6 text-5xl font-black ${plano.destaque ? 'text-[#FF6600]' : ''}`}>
                    {plano.valor}
                  </p>
                  <p className="text-sm text-zinc-500">{plano.nota}</p>
                  <ul className="mt-6 space-y-2 text-zinc-300 flex-1">
                    {plano.itens.map((item) => (
                      <li key={item}>✓ {item}</li>
                    ))}
                  </ul>
                  <a
                    href={whatsappPlano(plano.nome, plano.valor)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`mt-8 text-center font-bold px-6 py-3 rounded-full ${plano.destaque ? 'bg-[#FF6600] hover:bg-[#ff7a26] text-black' : 'border border-[#FF6600] text-[#FF6600] hover:bg-[#FF6600] hover:text-black'}`}
                  >
                    {plano.botao}
                  </a>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="duvidas" className="px-6 py-14">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl md:text-4xl font-black">
              Dúvidas <span className="text-[#FF6600]">frequentes</span>
            </h2>
            <div className="mt-8 space-y-3">
              {faq.map((item) => (
                <details
                  key={item.pergunta}
                  className="bg-zinc-900/60 border border-zinc-800 rounded-2xl px-6 py-4"
                >
                  <summary className="font-bold cursor-pointer">{item.pergunta}</summary>
                  <p className="mt-2 text-zinc-400 leading-relaxed">{item.resposta}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA final */}
        <section className="px-6 py-16 bg-[#FF6600] text-black">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="text-3xl md:text-4xl font-black">
              Diferentes olhares. Uma só história.
            </h2>
            <p className="mt-3 font-medium">
              Peça seu orçamento pelo WhatsApp (21) 99280-1818 e garanta o ALL MOMENTS na sua festa.
            </p>
            <a
              href={WHATSAPP}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block mt-7 bg-black text-white hover:bg-zinc-900 font-bold px-8 py-3 rounded-full"
            >
              Chamar no WhatsApp
            </a>
          </div>
        </section>
      </main>

      <footer className="px-6 py-10 border-t border-zinc-900 bg-black">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 text-sm text-zinc-500">
          <Image
            src="/logo-fundo-preto.png"
            alt="Fot Cabine — logo completa"
            width={96}
            height={96}
            className="w-28 h-auto object-contain"
          />
          <div className="text-center md:text-left space-y-1">
            <p>ALL MOMENTS é um serviço da Fot Cabine • Desde 2014 • Família Teixeira</p>
            <p>Atendimento online para todo o Brasil</p>
            <p>Já tem um evento? O acesso às fotos é pelo link exclusivo enviado para a contratante.</p>
          </div>
          <div className="flex flex-col items-center md:items-end gap-1">
            <a href="https://fotcabine.com.br" className="text-zinc-300 hover:text-[#FF6600]">
              fotcabine.com.br
            </a>
            <a
              href="https://www.instagram.com/fotcabine/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-zinc-300 hover:text-[#FF6600]"
              aria-label="Abrir o Instagram da Fot Cabine (@fotcabine) em nova aba"
            >
              📸 Instagram: @fotcabine
            </a>
            <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="text-zinc-300 hover:text-[#FF6600]">
              WhatsApp (21) 99280-1818
            </a>
          </div>
        </div>
        <p className="max-w-6xl mx-auto mt-8 text-center text-xs text-zinc-600">
          Fot Cabine © 2026 • Todos os direitos reservados
        </p>
      </footer>

      {/* Prova social: "Fulana fechou o plano Digital/Interativo" (nunca Combo). */}
      <ProvaSocialPopup />
    </div>
  );
}
