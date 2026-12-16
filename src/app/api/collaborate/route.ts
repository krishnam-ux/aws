import { NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/rateLimit';
import { isValidEmail, normalizeEmail } from '@/lib/email/validation';
import {
  CONTRIBUTION_TYPES,
  CollaborationRequest,
  DocumentCategory,
  StoredCollaborationDocument,
} from '@/types/collaboration';
import {
  generateCollaborationReferenceId,
  SCD_2027_EVENT_INFO,
} from '@/lib/collaborationConfig';
import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  ALLOWED_LOGO_MIME_TYPES,
  MAX_DOCUMENT_SIZE_BYTES,
  MAX_LOGO_SIZE_BYTES,
  MAX_TOTAL_UPLOAD_BYTES,
  isSameOriginRequest,
  sanitizeFileName,
  sanitizeHttpUrl,
  sanitizePlainText,
  verifyUploadedFileMagicBytes,
} from '@/lib/collaborationSecurity';
import { collaborationDb } from '@/lib/collaborationDb';
import { sendCollaborationNotifications } from '@/lib/email/collaborationEmails';

export const dynamic = 'force-dynamic';

const VALID_CONTRIBUTION_SET = new Set<string>(CONTRIBUTION_TYPES);

async function parseIncomingFile(
  file: File,
  requestId: string,
  category: DocumentCategory
): Promise<{ ok: true; doc: StoredCollaborationDocument } | { ok: false; error: string }> {
  const isLogo = category === 'company_logo';
  const maxBytes = isLogo ? MAX_LOGO_SIZE_BYTES : MAX_DOCUMENT_SIZE_BYTES;
  const allowedMimes = isLogo ? ALLOWED_LOGO_MIME_TYPES : ALLOWED_DOCUMENT_MIME_TYPES;

  if (file.size <= 0) {
    return { ok: false, error: `Uploaded file "${file.name}" is empty.` };
  }
  if (file.size > maxBytes) {
    return {
      ok: false,
      error: `File "${file.name}" exceeds the ${isLogo ? '2 MB logo' : '5 MB document'} limit.`,
    };
  }
  if (!allowedMimes.has(file.type.toLowerCase())) {
    return {
      ok: false,
      error: isLogo
        ? `Invalid logo format for "${file.name}". Allowed: PNG, JPG, WebP.`
        : `Unsupported document type for "${file.name}". Allowed: PDF, DOCX, PPTX, PNG, JPG, WebP.`,
    };
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (!verifyUploadedFileMagicBytes(buffer, file.type)) {
    return {
      ok: false,
      error: `File "${file.name}" failed security content verification (invalid signature for ${file.type}).`,
    };
  }

  const safeName = sanitizeFileName(file.name);
  const docId = `cdoc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  return {
    ok: true,
    doc: {
      id: docId,
      requestId,
      category,
      fileName: safeName,
      mimeType: file.type,
      size: buffer.length,
      data: buffer.toString('base64'),
      uploadedAt: new Date().toISOString(),
    },
  };
}

export async function POST(request: Request) {
  try {
    // 1. CSRF Same-Origin Check
    if (!isSameOriginRequest(request)) {
      return NextResponse.json(
        { success: false, error: 'Invalid request origin.' },
        { status: 403 }
      );
    }

    // 2. IP-Based Rate Limiting (max 5 submissions per 10 minutes)
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      '127.0.0.1';
    const rl = checkRateLimit(`collab_submit:${ip}`, {
      maxRequests: 5,
      windowMs: 10 * 60 * 1000,
      blockDurationMs: 10 * 60 * 1000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: 'Too many collaboration submissions detected. Please try again later.',
        },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfter || 600) } }
      );
    }

    // 3. Parse FormData or JSON
    const contentType = request.headers.get('content-type') || '';
    let fields: Record<string, any> = {};
    const uploadedFiles: { category: DocumentCategory; file: File }[] = [];

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const contributionTypes: string[] = [];

      for (const [key, value] of formData.entries()) {
        if (typeof value === 'string') {
          if (key === 'contributionTypes') {
            contributionTypes.push(value);
          } else {
            fields[key] = value;
          }
        } else if (value instanceof File && value.size > 0) {
          if (
            key === 'companyLogo' ||
            key === 'companyProfile' ||
            key === 'sponsorshipProposal' ||
            key === 'productCatalogue' ||
            key === 'supportingDocuments'
          ) {
            const catMap: Record<string, DocumentCategory> = {
              companyLogo: 'company_logo',
              companyProfile: 'company_profile',
              sponsorshipProposal: 'sponsorship_proposal',
              productCatalogue: 'product_catalogue',
              supportingDocuments: 'supporting_document',
            };
            uploadedFiles.push({ category: catMap[key], file: value });
          }
        }
      }

      if (contributionTypes.length > 0) {
        fields.contributionTypes = contributionTypes;
      } else if (typeof fields.contributionTypesJson === 'string') {
        try {
          fields.contributionTypes = JSON.parse(fields.contributionTypesJson);
        } catch {
          fields.contributionTypes = [];
        }
      }
    } else {
      fields = await request.json().catch(() => ({}));
    }

    // 4. Honeypot Spam Prevention
    if (fields.website_confirm || fields._hp) {
      return NextResponse.json(
        { success: false, error: 'Spam check triggered.' },
        { status: 400 }
      );
    }

    // 5. Strict Input Sanitization & Server-Side Validation
    const companyName = sanitizePlainText(fields.companyName, 200);
    const organizationType = sanitizePlainText(fields.organizationType, 120);
    const websiteRaw = sanitizeHttpUrl(fields.website);
    const industry = sanitizePlainText(fields.industry, 150);
    const officialEmail = normalizeEmail(sanitizePlainText(fields.officialEmail, 254));
    const contactNumber = sanitizePlainText(fields.contactNumber, 40);
    const companyLinkedinRaw = sanitizeHttpUrl(fields.companyLinkedin);

    const contactName = sanitizePlainText(fields.contactName, 200);
    const contactDesignation = sanitizePlainText(fields.contactDesignation, 150);
    const contactEmail = normalizeEmail(sanitizePlainText(fields.contactEmail, 254));
    const contactMobile = sanitizePlainText(fields.contactMobile, 40);
    const contactLinkedinRaw = sanitizeHttpUrl(fields.contactLinkedin);

    const rawContribs: unknown[] = Array.isArray(fields.contributionTypes)
      ? fields.contributionTypes
      : typeof fields.contributionTypes === 'string'
        ? [fields.contributionTypes]
        : [];
    const contributionTypes = Array.from(
      new Set(
        rawContribs
          .map((item) => sanitizePlainText(item, 100))
          .filter((item) => VALID_CONTRIBUTION_SET.has(item))
      )
    );

    const proposedContributionDetails = sanitizePlainText(fields.proposedContributionDetails, 3000);
    const estimatedValue = sanitizePlainText(fields.estimatedValue, 120);
    const quantity = sanitizePlainText(fields.quantity, 120);
    const productServiceDescription = sanitizePlainText(fields.productServiceDescription, 3000);
    const preferredDeliveryDate = sanitizePlainText(fields.preferredDeliveryDate, 64);
    const additionalRequirements = sanitizePlainText(fields.additionalRequirements, 2000);

    const interestedCategory = sanitizePlainText(fields.interestedCategory, 150) || 'Supporting Partner';
    const parseBool = (val: unknown) => val === true || val === 'true' || val === 'on' || val === '1';
    const brandingOpportunities = parseBool(fields.brandingOpportunities);
    const productDemonstration = parseBool(fields.productDemonstration);
    const exhibitionBooth = parseBool(fields.exhibitionBooth);
    const speakingMentorship = parseBool(fields.speakingMentorship);
    const recruitmentInteraction = parseBool(fields.recruitmentInteraction);
    const additionalExpectations = sanitizePlainText(fields.additionalExpectations, 2000);

    const additionalMessage = sanitizePlainText(fields.additionalMessage, 4000);
    const consent = parseBool(fields.consent);

    if (companyName.length < 2) {
      return NextResponse.json(
        { success: false, error: 'Company / Organization Name is required.' },
        { status: 400 }
      );
    }
    if (websiteRaw === null) {
      return NextResponse.json(
        { success: false, error: 'Please provide a valid organization website URL (http/https).' },
        { status: 400 }
      );
    }
    if (!isValidEmail(officialEmail)) {
      return NextResponse.json(
        { success: false, error: 'Please provide a valid official organization email address.' },
        { status: 400 }
      );
    }
    if (companyLinkedinRaw === null || contactLinkedinRaw === null) {
      return NextResponse.json(
        { success: false, error: 'Please provide valid LinkedIn URLs.' },
        { status: 400 }
      );
    }
    if (contactName.length < 2) {
      return NextResponse.json(
        { success: false, error: 'Authorized contact full name is required.' },
        { status: 400 }
      );
    }
    if (!isValidEmail(contactEmail)) {
      return NextResponse.json(
        { success: false, error: 'Please provide a valid email address for the authorized contact.' },
        { status: 400 }
      );
    }
    if (contactMobile.length < 6 && contactNumber.length < 6) {
      return NextResponse.json(
        { success: false, error: 'Please provide a valid contact phone or mobile number.' },
        { status: 400 }
      );
    }
    if (contributionTypes.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Please select at least one contribution type.' },
        { status: 400 }
      );
    }
    if (!consent) {
      return NextResponse.json(
        { success: false, error: 'You must agree to the privacy notice and collaboration terms before submitting.' },
        { status: 400 }
      );
    }

    // 6. Validate Total Upload Size and Security Signatures
    const totalBytes = uploadedFiles.reduce((sum, item) => sum + item.file.size, 0);
    if (totalBytes > MAX_TOTAL_UPLOAD_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Total uploaded attachments exceed the 15 MB limit.' },
        { status: 400 }
      );
    }

    const requestId = `collab_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const referenceId = generateCollaborationReferenceId();
    const storedDocs: StoredCollaborationDocument[] = [];
    let companyLogoDocId: string | null = null;

    for (const item of uploadedFiles) {
      const parsed = await parseIncomingFile(item.file, requestId, item.category);
      if (!parsed.ok) {
        return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
      }
      storedDocs.push(parsed.doc);
      if (item.category === 'company_logo' && !companyLogoDocId) {
        companyLogoDocId = parsed.doc.id;
      }
    }

    const nowIso = new Date().toISOString();
    const newRequest: CollaborationRequest = {
      id: requestId,
      referenceId,
      eventName: SCD_2027_EVENT_INFO.eventName,
      companyName,
      organizationType,
      website: websiteRaw,
      industry,
      officialEmail,
      contactNumber,
      companyLinkedin: companyLinkedinRaw,
      companyLogoDocId,
      contactName,
      contactDesignation,
      contactEmail,
      contactMobile,
      contactLinkedin: contactLinkedinRaw,
      contributionTypes,
      proposedContributionDetails,
      estimatedValue,
      quantity,
      productServiceDescription,
      preferredDeliveryDate,
      additionalRequirements,
      interestedCategory,
      brandingOpportunities,
      productDemonstration,
      exhibitionBooth,
      speakingMentorship,
      recruitmentInteraction,
      additionalExpectations,
      documents: storedDocs.map(({ data: _omit, ...meta }) => meta),
      additionalMessage,
      consent: true,
      status: 'New',
      internalNotes: '',
      statusHistory: [
        {
          id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          requestId,
          status: 'New',
          changedBy: contactEmail,
          note: 'Submitted via public Sponsorship & Collaboration form',
          timestamp: nowIso,
        },
      ],
      emailNotificationStatus: {
        acknowledgmentSent: false,
        adminAlertSent: false,
      },
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    // 7. Persist Request & Private Documents
    await collaborationDb.createRequest(newRequest, storedDocs);

    // 8. Dispatch Email Notifications (non-blocking preservation guarantee)
    const originHeader = request.headers.get('origin') || undefined;
    const emailStatus = await sendCollaborationNotifications(newRequest, originHeader);
    await collaborationDb.updateRequest(requestId, {
      emailNotificationStatus: emailStatus,
      actor: 'SYSTEM_AUTO',
    });

    return NextResponse.json(
      {
        success: true,
        referenceId,
        requestId,
        status: 'New',
        emailNotificationStatus: emailStatus,
        message: 'Collaboration request submitted successfully.',
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('[API Collaborate POST Error]:', err);
    return NextResponse.json(
      {
        success: false,
        error: 'An unexpected server error occurred while saving your collaboration request.',
      },
      { status: 500 }
    );
  }
}
