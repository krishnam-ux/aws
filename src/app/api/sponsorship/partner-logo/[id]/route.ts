import { NextResponse } from 'next/server';
import { collaborationDb } from '@/lib/collaborationDb';

export const dynamic = 'force-dynamic';

/**
 * Serves an uploaded Supporting Partner logo ONLY when confirmed, publicly permitted,
 * and granted logo display permission by an authorized administrator.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const partners = await collaborationDb.listPartners();
    const partner = partners.find((p) => p.id === id);

    if (
      !partner ||
      partner.confirmationStatus !== 'Confirmed' ||
      !partner.publicDisplayPermission ||
      !partner.logoDisplayPermission ||
      !partner.logoDocId
    ) {
      return new NextResponse('Logo unavailable or permission not granted.', { status: 403 });
    }

    const doc = await collaborationDb.getDocumentById(partner.logoDocId);
    if (!doc || !doc.data) {
      return new NextResponse('Logo asset not found.', { status: 404 });
    }

    const buffer = Buffer.from(doc.data, 'base64');
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': doc.mimeType || 'image/png',
        'Content-Length': String(buffer.length),
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Cache-Control': 'public, max-age=300',
      },
    });
  } catch (err) {
    console.error('[API Partner Logo GET Error]:', err);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}
