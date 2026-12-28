import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import HostClient from './HostClient';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ token?: string }>;
};

async function HostContainer({ params, searchParams }: Props) {
  const { slug } = await params;
  const { token } = await searchParams;
  return <HostClient slug={decodeURIComponent(slug || '').trim().toLowerCase()} token={token || ''} />;
}

export default function HostPage(props: Props) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center"><Loader2 className="animate-spin text-[#FF6600]" size={36} /></div>}>
      <HostContainer {...props} />
    </Suspense>
  );
}
