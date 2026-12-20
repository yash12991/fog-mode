import { FogDashboard } from '@/components/FogDashboard';
import { getAppState } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const initialState = await getAppState();
  return <FogDashboard initialState={initialState} />;
}
