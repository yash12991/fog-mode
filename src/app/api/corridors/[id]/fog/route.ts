import { NextRequest, NextResponse } from 'next/server';
import { updateCorridorFog } from '@/lib/store';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const visibilityMeters = Number(body?.visibilityMeters);
    if (!Number.isFinite(visibilityMeters)) {
      return NextResponse.json({ error: 'visibilityMeters must be a number' }, { status: 400 });
    }
    const state = await updateCorridorFog(id, visibilityMeters);
    return NextResponse.json(state);
  } catch (err) {
    console.error('POST /api/corridors/[id]/fog error:', err);
    return NextResponse.json({ error: 'Failed to update corridor fog' }, { status: 500 });
  }
}
