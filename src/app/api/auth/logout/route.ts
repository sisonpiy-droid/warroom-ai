import { NextRequest, NextResponse } from 'next/server';
import { clearSessionCookie, logoutSession } from '@/lib/platform/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  await logoutSession(req);
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
