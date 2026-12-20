import { NextRequest, NextResponse } from 'next/server';
import { removeJourney } from '@/lib/store';

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const state = await removeJourney(id);
    return NextResponse.json(state);
  } catch (err) {
    console.error('DELETE /api/journeys/[id] error:', err);
    return NextResponse.json({ error: 'Failed to delete journey' }, { status: 500 });
  }
}
