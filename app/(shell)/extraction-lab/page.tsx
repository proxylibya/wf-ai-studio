import { ExtractionLabView } from '../../../components/extraction-lab/ExtractionLabView';

interface ExtractionLabPageProps {
  searchParams: Promise<{ sample?: string }>;
}

export default async function ExtractionLabPage({ searchParams }: ExtractionLabPageProps) {
  const params = await searchParams;
  const autoRunSample = params.sample === '05';
  return <ExtractionLabView autoRunSample={autoRunSample} />;
}
