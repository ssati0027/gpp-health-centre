import HomeContent from '@/components/HomeContent';

export default async function Home({ searchParams }: { searchParams: Promise<{ login?: string }> }) {
  const { login } = await searchParams;
  return <HomeContent year={new Date().getFullYear()} startOpen={login === '1'} />;
}
