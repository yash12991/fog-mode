import { NextResponse } from 'next/server';
import { getAppState } from '@/lib/store';

export async function GET() {
  try {
    const state = await getAppState();
    return NextResponse.json(state);
  } catch (err) {
    console.error('GET /api/state error:', err);
    return NextResponse.json({ error: 'Failed to load state' }, { status: 500 });
  }
}
