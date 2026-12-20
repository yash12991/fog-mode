import { NextRequest, NextResponse } from 'next/server';
import { createJourney } from '@/lib/store';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body?.passengerName || !body?.corridorId || !body?.leg1 || !body?.leg2) {
      return NextResponse.json({ error: 'Missing required journey fields' }, { status: 400 });
    }
    const state = await createJourney({
      passengerName: String(body.passengerName).slice(0, 80),
      pnrHint: String(body.pnrHint || '000-0000000').slice(0, 20),
      corridorId: String(body.corridorId),
      junctionCode: String(body.junctionCode),
      junctionName: String(body.junctionName),
      bufferMin: Math.max(10, Math.min(600, Number(body.bufferMin ?? 60))),
      platformChangeMin: Math.max(5, Math.min(60, Number(body.platformChangeMin ?? 15))),
      manualExtraDelayMin: Math.max(0, Math.min(360, Number(body.manualExtraDelayMin ?? 0))),
      leg1: body.leg1,
      leg2: body.leg2,
    });
    return NextResponse.json(state, { status: 201 });
  } catch (err) {
    console.error('POST /api/journeys error:', err);
    return NextResponse.json({ error: 'Failed to create journey' }, { status: 500 });
  }
}
