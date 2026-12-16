import { NextResponse } from 'next/server';
import {
  extractAdminToken,
  isAuthorizedAdmin,
  unauthorizedAdminResponse,
  verifyAdminToken,
} from '@/lib/adminAuth';
import { collaborationDb } from '@/lib/collaborationDb';

export const dynamic = 'force-dynamic';

/**
 * Private admin-only endpoint to inspect or download collaboration attachments and company logos.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ docId: string }> }
) {
  if (!isAuthorizedAdmin(request)) {
    return unauthorizedAdminResponse();
  }

  const { docId } = await params;
  const doc = await collaborationDb.getDocumentById(docId);
  if (!doc || !doc.data) {
    return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
  }

  const actor = verifyAdminToken(extractAdminToken(request)).username || 'admin';
  const url = new URL(request.url);
  const inline = url.searchParams.get('inline') === '1' && doc.mimeType.startsWith('image/');
  const safeFileName = (doc.fileName || 'document').replace(/[\r\n"\\]/g, '_');
  const buffer = Buffer.from(doc.data, 'base64');

  await collaborationDb.logActivity({
    requestId: doc.requestId,
    action: 'DOCUMENT_ACCESSED',
    actor,
    details: `Admin accessed document "${safeFileName}" (${doc.category})`,
  });

  return new NextResponse(buffer, {
    headers: {
      'Content-Type': doc.mimeType || 'application/octet-stream',
      'Content-Length': String(buffer.length),
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${safeFileName}"`,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cache-Control': 'private, no-store',
    },
  });
}
