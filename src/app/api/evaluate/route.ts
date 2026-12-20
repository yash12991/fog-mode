import { NextResponse } from 'next/server';
import { runManualEvaluation } from '@/lib/store';

export async function POST() {
  try {
    const state = await runManualEvaluation();
    return NextResponse.json(state);
  } catch (err) {
    console.error('POST /api/evaluate error:', err);
    return NextResponse.json({ error: 'Failed to run evaluation' }, { status: 500 });
  }
}
