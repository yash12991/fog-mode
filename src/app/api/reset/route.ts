import { NextResponse } from 'next/server';
import { resetDemoState } from '@/lib/store';

export async function POST() {
  try {
    const state = await resetDemoState();
    return NextResponse.json(state);
  } catch (err) {
    console.error('POST /api/reset error:', err);
    return NextResponse.json({ error: 'Failed to reset demo state' }, { status: 500 });
  }
}
