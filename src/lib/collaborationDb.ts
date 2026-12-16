import { sql, readJsonFile, writeJsonFile, withCollectionLock } from '@/lib/db';
import {
  CollaborationRequest,
  CollaborationDocumentMeta,
  StoredCollaborationDocument,
  CollaborationStatusHistoryItem,
  CollaborationActivityLog,
  SupportingPartner,
  TechnologyEcosystemEntry,
  PARTNER_VERIFICATION_STATUSES,
  PartnerVerificationStatus,
} from '@/types/collaboration';
import { DEFAULT_TECHNOLOGY_ECOSYSTEM } from '@/lib/collaborationConfig';

const REQUESTS_FILE = 'collaboration_requests.json';
const DOCUMENTS_FILE = 'collaboration_documents.json';
const PARTNERS_FILE = 'supporting_partners.json';
const ECOSYSTEM_FILE = 'technology_ecosystem.json';
const ACTIVITY_LOGS_FILE = 'collaboration_activity_logs.json';

let schemaEnsured = false;

/**
 * Ensures normalized PostgreSQL tables, constraints, relationships, and indexes exist.
 * Safe and idempotent across serverless invocations.
 */
export async function ensureCollaborationSchema(): Promise<void> {
  if (!sql || schemaEnsured) return;
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS collaboration_requests (
        id VARCHAR(255) PRIMARY KEY,
        reference_id VARCHAR(64) NOT NULL UNIQUE,
        event_name VARCHAR(255) NOT NULL DEFAULT 'AWS Student Community Day 2027',
        company_name VARCHAR(255) NOT NULL,
        organization_type VARCHAR(120) NOT NULL DEFAULT '',
        website VARCHAR(512) NOT NULL DEFAULT '',
        industry VARCHAR(150) NOT NULL DEFAULT '',
        official_email VARCHAR(255) NOT NULL,
        contact_number VARCHAR(64) NOT NULL DEFAULT '',
        company_linkedin VARCHAR(512) NOT NULL DEFAULT '',
        contact_name VARCHAR(255) NOT NULL,
        contact_designation VARCHAR(150) NOT NULL DEFAULT '',
        contact_email VARCHAR(255) NOT NULL,
        contact_mobile VARCHAR(64) NOT NULL DEFAULT '',
        contact_linkedin VARCHAR(512) NOT NULL DEFAULT '',
        estimated_value VARCHAR(120) NOT NULL DEFAULT '',
        quantity VARCHAR(120) NOT NULL DEFAULT '',
        preferred_delivery_date VARCHAR(64) NOT NULL DEFAULT '',
        interested_category VARCHAR(150) NOT NULL DEFAULT '',
        additional_message TEXT NOT NULL DEFAULT '',
        consent BOOLEAN NOT NULL DEFAULT false,
        status VARCHAR(50) NOT NULL DEFAULT 'New',
        internal_notes TEXT NOT NULL DEFAULT '',
        payload JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `;

    await sql`CREATE INDEX IF NOT EXISTS idx_collab_req_ref ON collaboration_requests(reference_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_collab_req_status ON collaboration_requests(status)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_collab_req_company ON collaboration_requests(company_name)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_collab_req_email ON collaboration_requests(official_email)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_collab_req_created ON collaboration_requests(created_at DESC)`;

    await sql`
      CREATE TABLE IF NOT EXISTS collaboration_contribution_types (
        request_id VARCHAR(255) NOT NULL REFERENCES collaboration_requests(id) ON DELETE CASCADE,
        contribution_type VARCHAR(120) NOT NULL,
        PRIMARY KEY (request_id, contribution_type)
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_collab_contrib_type ON collaboration_contribution_types(contribution_type)`;

    await sql`
      CREATE TABLE IF NOT EXISTS collaboration_documents (
        id VARCHAR(255) PRIMARY KEY,
        request_id VARCHAR(255) NOT NULL REFERENCES collaboration_requests(id) ON DELETE CASCADE,
        category VARCHAR(80) NOT NULL,
        file_name VARCHAR(255) NOT NULL,
        mime_type VARCHAR(150) NOT NULL,
        size INTEGER NOT NULL,
        data TEXT NOT NULL,
        uploaded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_collab_docs_req ON collaboration_documents(request_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_collab_docs_cat ON collaboration_documents(category)`;

    await sql`
      CREATE TABLE IF NOT EXISTS collaboration_status_history (
        id VARCHAR(255) PRIMARY KEY,
        request_id VARCHAR(255) NOT NULL REFERENCES collaboration_requests(id) ON DELETE CASCADE,
        status VARCHAR(50) NOT NULL,
        changed_by VARCHAR(255) NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_collab_hist_req ON collaboration_status_history(request_id)`;

    await sql`
      CREATE TABLE IF NOT EXISTS collaboration_activity_logs (
        id VARCHAR(255) PRIMARY KEY,
        request_id VARCHAR(255),
        action VARCHAR(120) NOT NULL,
        actor VARCHAR(255) NOT NULL,
        details TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_collab_activity_req ON collaboration_activity_logs(request_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_collab_activity_created ON collaboration_activity_logs(created_at DESC)`;

    await sql`
      CREATE TABLE IF NOT EXISTS supporting_partners (
        id VARCHAR(255) PRIMARY KEY,
        organization_name VARCHAR(255) NOT NULL,
        logo_url TEXT NOT NULL DEFAULT '',
        logo_doc_id VARCHAR(255),
        website VARCHAR(512) NOT NULL DEFAULT '',
        partnership_category VARCHAR(150) NOT NULL DEFAULT 'Supporting Partner',
        partnership_description TEXT NOT NULL DEFAULT '',
        contribution_types JSONB NOT NULL DEFAULT '[]'::jsonb,
        confirmation_status VARCHAR(32) NOT NULL DEFAULT 'Proposed'
          CHECK (confirmation_status IN ('Proposed', 'Contacted', 'Confirmed', 'Not Confirmed')),
        logo_display_permission BOOLEAN NOT NULL DEFAULT false,
        public_display_permission BOOLEAN NOT NULL DEFAULT false,
        display_order INTEGER NOT NULL DEFAULT 0,
        linked_request_id VARCHAR(255),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_by VARCHAR(255) NOT NULL DEFAULT 'SYSTEM'
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_partners_status ON supporting_partners(confirmation_status)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_partners_public ON supporting_partners(public_display_permission, display_order)`;

    await sql`
      CREATE TABLE IF NOT EXISTS technology_ecosystem_entries (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        slug VARCHAR(64) NOT NULL UNIQUE,
        website VARCHAR(512) NOT NULL,
        logo_path VARCHAR(512) NOT NULL,
        brand_color VARCHAR(32) NOT NULL DEFAULT '#FF9900',
        ecosystem_role VARCHAR(255) NOT NULL DEFAULT '',
        verification_status VARCHAR(32) NOT NULL DEFAULT 'Proposed'
          CHECK (verification_status IN ('Proposed', 'Contacted', 'Confirmed', 'Not Confirmed')),
        logo_display_permission BOOLEAN NOT NULL DEFAULT false,
        display_order INTEGER NOT NULL DEFAULT 0,
        audit_notes TEXT NOT NULL DEFAULT '',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_by VARCHAR(255) NOT NULL DEFAULT 'SYSTEM'
      )
    `;

    // Seed & ensure confirmed official partners (AWS, DataCamp, Scrimba)
    for (const entry of DEFAULT_TECHNOLOGY_ECOSYSTEM) {
      await sql`
        INSERT INTO technology_ecosystem_entries (
          id, name, slug, website, logo_path, brand_color, ecosystem_role,
          verification_status, logo_display_permission, display_order, audit_notes, updated_at, updated_by
        ) VALUES (
          ${entry.id}, ${entry.name}, ${entry.slug}, ${entry.website}, ${entry.logoPath},
          ${entry.brandColor}, ${entry.ecosystemRole}, ${entry.verificationStatus},
          ${entry.logoDisplayPermission}, ${entry.displayOrder}, ${entry.auditNotes || ''},
          ${entry.updatedAt}, ${entry.updatedBy}
        )
        ON CONFLICT (id) DO UPDATE SET
          logo_path = CASE WHEN technology_ecosystem_entries.logo_path = '/logos/datacamp.svg' THEN EXCLUDED.logo_path ELSE technology_ecosystem_entries.logo_path END,
          verification_status = CASE WHEN technology_ecosystem_entries.updated_by = 'SYSTEM_DEFAULT' THEN EXCLUDED.verification_status ELSE technology_ecosystem_entries.verification_status END,
          logo_display_permission = CASE WHEN technology_ecosystem_entries.updated_by = 'SYSTEM_DEFAULT' THEN EXCLUDED.logo_display_permission ELSE technology_ecosystem_entries.logo_display_permission END,
          audit_notes = CASE WHEN technology_ecosystem_entries.updated_by = 'SYSTEM_DEFAULT' THEN EXCLUDED.audit_notes ELSE technology_ecosystem_entries.audit_notes END,
          updated_by = CASE WHEN technology_ecosystem_entries.updated_by = 'SYSTEM_DEFAULT' THEN EXCLUDED.updated_by ELSE technology_ecosystem_entries.updated_by END
      `;
    }

    schemaEnsured = true;
  } catch (err) {
    console.error('[CollaborationDB] Failed to ensure collaboration schema:', err);
  }
}

/**
 * Normalizes legacy collaboration records alongside rich SCD 2027 records.
 */
function normalizeLegacyRequest(raw: any): CollaborationRequest {
  if (raw && raw.referenceId && raw.companyName) {
    return raw as CollaborationRequest;
  }
  const createdAt = raw?.createdAt || raw?.date || new Date().toISOString();
  const id = String(raw?.id || `collab-${Date.now()}`);
  const organization = String(raw?.organization || raw?.companyName || 'Organization');
  const contactName = String(raw?.name || raw?.contactName || 'Representative');
  const email = String(raw?.email || raw?.officialEmail || '');
  const type = String(raw?.type || 'Other Contributions');
  return {
    id,
    referenceId: raw?.referenceId || `LEG-${id.slice(-6).toUpperCase()}`,
    eventName: raw?.eventName || 'AWS Student Community Day 2027',
    companyName: organization,
    organizationType: raw?.organizationType || '',
    website: raw?.website || '',
    industry: raw?.industry || '',
    officialEmail: email,
    contactNumber: raw?.contactNumber || '',
    companyLinkedin: raw?.companyLinkedin || '',
    companyLogoDocId: raw?.companyLogoDocId || null,
    contactName,
    contactDesignation: raw?.contactDesignation || '',
    contactEmail: raw?.contactEmail || email,
    contactMobile: raw?.contactMobile || '',
    contactLinkedin: raw?.contactLinkedin || '',
    contributionTypes: Array.isArray(raw?.contributionTypes) ? raw.contributionTypes : [type],
    proposedContributionDetails: raw?.proposedContributionDetails || raw?.message || '',
    estimatedValue: raw?.estimatedValue || '',
    quantity: raw?.quantity || '',
    productServiceDescription: raw?.productServiceDescription || '',
    preferredDeliveryDate: raw?.preferredDeliveryDate || '',
    additionalRequirements: raw?.additionalRequirements || '',
    interestedCategory: raw?.interestedCategory || type,
    brandingOpportunities: !!raw?.brandingOpportunities,
    productDemonstration: !!raw?.productDemonstration,
    exhibitionBooth: !!raw?.exhibitionBooth,
    speakingMentorship: !!raw?.speakingMentorship,
    recruitmentInteraction: !!raw?.recruitmentInteraction,
    additionalExpectations: raw?.additionalExpectations || '',
    documents: Array.isArray(raw?.documents) ? raw.documents : [],
    additionalMessage: raw?.additionalMessage || raw?.message || '',
    consent: raw?.consent !== undefined ? !!raw.consent : true,
    status: raw?.status || 'New',
    internalNotes: raw?.internalNotes || '',
    statusHistory: Array.isArray(raw?.statusHistory)
      ? raw.statusHistory
      : [
          {
            id: `hist-${id}-init`,
            requestId: id,
            status: raw?.status || 'New',
            changedBy: 'SYSTEM',
            note: 'Initial record',
            timestamp: createdAt,
          },
        ],
    emailNotificationStatus: raw?.emailNotificationStatus || {
      acknowledgmentSent: false,
      adminAlertSent: false,
    },
    createdAt,
    updatedAt: raw?.updatedAt || createdAt,
    organization,
    name: contactName,
    email,
    type,
    message: raw?.message || raw?.additionalMessage || '',
  };
}

export const collaborationDb = {
  async listRequests(): Promise<CollaborationRequest[]> {
    if (sql) {
      try {
        await ensureCollaborationSchema();
        const rows = await sql`
          SELECT payload, status, internal_notes, updated_at
          FROM collaboration_requests
          ORDER BY created_at DESC
        `;
        if (rows.length > 0) {
          return rows.map((r: any) => {
            const parsed = typeof r.payload === 'string' ? JSON.parse(r.payload) : r.payload;
            return normalizeLegacyRequest({
              ...parsed,
              status: r.status || parsed.status,
              internalNotes: r.internal_notes ?? parsed.internalNotes ?? '',
              updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : parsed.updatedAt,
            });
          });
        }
      } catch (err) {
        console.error('[CollaborationDB] Postgres listRequests fallback to JSON:', err);
      }
    }
    const localList = await readJsonFile<any[]>(REQUESTS_FILE, []);
    return localList.map(normalizeLegacyRequest);
  },

  async getRequestById(id: string): Promise<CollaborationRequest | null> {
    if (!id) return null;
    if (sql) {
      try {
        await ensureCollaborationSchema();
        const rows = await sql`
          SELECT payload, status, internal_notes, updated_at
          FROM collaboration_requests
          WHERE id = ${id} OR reference_id = ${id}
          LIMIT 1
        `;
        if (rows.length > 0) {
          const parsed = typeof rows[0].payload === 'string' ? JSON.parse(rows[0].payload) : rows[0].payload;
          return normalizeLegacyRequest({
            ...parsed,
            status: rows[0].status || parsed.status,
            internalNotes: rows[0].internal_notes ?? parsed.internalNotes ?? '',
          });
        }
      } catch (err) {
        console.error('[CollaborationDB] Postgres getRequestById error:', err);
      }
    }
    const all = await this.listRequests();
    return all.find((r) => r.id === id || r.referenceId === id) || null;
  },

  async createRequest(
    request: CollaborationRequest,
    documents: StoredCollaborationDocument[]
  ): Promise<CollaborationRequest> {
    const normalized = normalizeLegacyRequest(request);
    // Attach legacy display aliases so any existing widget reading them keeps working
    normalized.organization = normalized.companyName;
    normalized.name = normalized.contactName;
    normalized.email = normalized.officialEmail;
    normalized.type = normalized.contributionTypes.join(', ') || normalized.interestedCategory;
    normalized.message = normalized.additionalMessage || normalized.proposedContributionDetails;

    if (sql) {
      try {
        await ensureCollaborationSchema();
        await sql`
          INSERT INTO collaboration_requests (
            id, reference_id, event_name, company_name, organization_type, website, industry,
            official_email, contact_number, company_linkedin, contact_name, contact_designation,
            contact_email, contact_mobile, contact_linkedin, estimated_value, quantity,
            preferred_delivery_date, interested_category, additional_message, consent,
            status, internal_notes, payload, created_at, updated_at
          ) VALUES (
            ${normalized.id}, ${normalized.referenceId}, ${normalized.eventName},
            ${normalized.companyName}, ${normalized.organizationType}, ${normalized.website},
            ${normalized.industry}, ${normalized.officialEmail}, ${normalized.contactNumber},
            ${normalized.companyLinkedin}, ${normalized.contactName}, ${normalized.contactDesignation},
            ${normalized.contactEmail}, ${normalized.contactMobile}, ${normalized.contactLinkedin},
            ${normalized.estimatedValue}, ${normalized.quantity}, ${normalized.preferredDeliveryDate},
            ${normalized.interestedCategory}, ${normalized.additionalMessage}, ${normalized.consent},
            ${normalized.status}, ${normalized.internalNotes}, ${JSON.stringify(normalized)},
            ${normalized.createdAt}, ${normalized.updatedAt}
          )
        `;

        for (const cType of normalized.contributionTypes) {
          await sql`
            INSERT INTO collaboration_contribution_types (request_id, contribution_type)
            VALUES (${normalized.id}, ${cType})
            ON CONFLICT DO NOTHING
          `;
        }

        for (const doc of documents) {
          await sql`
            INSERT INTO collaboration_documents (
              id, request_id, category, file_name, mime_type, size, data, uploaded_at
            ) VALUES (
              ${doc.id}, ${doc.requestId}, ${doc.category}, ${doc.fileName},
              ${doc.mimeType}, ${doc.size}, ${doc.data}, ${doc.uploadedAt}
            )
          `;
        }

        for (const hist of normalized.statusHistory) {
          await sql`
            INSERT INTO collaboration_status_history (
              id, request_id, status, changed_by, note, created_at
            ) VALUES (
              ${hist.id}, ${hist.requestId}, ${hist.status}, ${hist.changedBy},
              ${hist.note || ''}, ${hist.timestamp}
            )
          `;
        }

        await this.logActivity({
          requestId: normalized.id,
          action: 'COLLABORATION_SUBMITTED',
          actor: normalized.contactEmail || normalized.officialEmail,
          details: `Submitted collaboration request ${normalized.referenceId} from ${normalized.companyName}`,
        });

        return normalized;
      } catch (err) {
        console.error('[CollaborationDB] Postgres createRequest failed:', err);
        throw err;
      }
    }

    // JSON persistence mode
    await withCollectionLock(REQUESTS_FILE, async () => {
      const list = await readJsonFile<any[]>(REQUESTS_FILE, []);
      list.unshift(normalized);
      await writeJsonFile(REQUESTS_FILE, list);
    });

    if (documents.length > 0) {
      await withCollectionLock(DOCUMENTS_FILE, async () => {
        const docMap = await readJsonFile<Record<string, StoredCollaborationDocument>>(
          DOCUMENTS_FILE,
          {}
        );
        for (const doc of documents) {
          docMap[doc.id] = doc;
        }
        await writeJsonFile(DOCUMENTS_FILE, docMap);
      });
    }

    await this.logActivity({
      requestId: normalized.id,
      action: 'COLLABORATION_SUBMITTED',
      actor: normalized.contactEmail || normalized.officialEmail,
      details: `Submitted collaboration request ${normalized.referenceId} from ${normalized.companyName}`,
    });

    return normalized;
  },

  async updateRequest(
    id: string,
    updates: {
      status?: string;
      internalNotes?: string;
      emailNotificationStatus?: CollaborationRequest['emailNotificationStatus'];
      actor?: string;
      statusNote?: string;
    }
  ): Promise<CollaborationRequest | null> {
    const existing = await this.getRequestById(id);
    if (!existing) return null;

    const nowIso = new Date().toISOString();
    const actor = updates.actor || 'admin';
    const nextStatus = updates.status !== undefined ? updates.status : existing.status;
    const nextNotes =
      updates.internalNotes !== undefined ? updates.internalNotes : existing.internalNotes;
    const nextEmailStatus =
      updates.emailNotificationStatus !== undefined
        ? updates.emailNotificationStatus
        : existing.emailNotificationStatus;

    const statusChanged = updates.status !== undefined && updates.status !== existing.status;
    const historyItem: CollaborationStatusHistoryItem | null = statusChanged
      ? {
          id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          requestId: existing.id,
          status: nextStatus,
          changedBy: actor,
          note: updates.statusNote || `Status updated from ${existing.status} to ${nextStatus}`,
          timestamp: nowIso,
        }
      : null;

    const updated: CollaborationRequest = {
      ...existing,
      status: nextStatus,
      internalNotes: nextNotes,
      emailNotificationStatus: nextEmailStatus,
      statusHistory: historyItem
        ? [historyItem, ...(existing.statusHistory || [])]
        : existing.statusHistory || [],
      updatedAt: nowIso,
    };

    if (sql) {
      try {
        await ensureCollaborationSchema();
        await sql`
          UPDATE collaboration_requests
          SET status = ${updated.status},
              internal_notes = ${updated.internalNotes},
              payload = ${JSON.stringify(updated)},
              updated_at = ${nowIso}
          WHERE id = ${existing.id}
        `;
        if (historyItem) {
          await sql`
            INSERT INTO collaboration_status_history (
              id, request_id, status, changed_by, note, created_at
            ) VALUES (
              ${historyItem.id}, ${historyItem.requestId}, ${historyItem.status},
              ${historyItem.changedBy}, ${historyItem.note || ''}, ${historyItem.timestamp}
            )
          `;
        }
      } catch (err) {
        console.error('[CollaborationDB] Postgres updateRequest error:', err);
        throw err;
      }
    } else {
      await withCollectionLock(REQUESTS_FILE, async () => {
        const list = await readJsonFile<any[]>(REQUESTS_FILE, []);
        const idx = list.findIndex((item) => item.id === existing.id);
        if (idx !== -1) {
          list[idx] = updated;
          await writeJsonFile(REQUESTS_FILE, list);
        }
      });
    }

    if (statusChanged) {
      await this.logActivity({
        requestId: existing.id,
        action: 'STATUS_UPDATED',
        actor,
        details: `${existing.referenceId} (${existing.companyName}): ${existing.status} -> ${nextStatus}${
          updates.statusNote ? ` (${updates.statusNote})` : ''
        }`,
      });
    } else if (updates.internalNotes !== undefined && updates.internalNotes !== existing.internalNotes) {
      await this.logActivity({
        requestId: existing.id,
        action: 'NOTES_UPDATED',
        actor,
        details: `Updated internal review notes for ${existing.referenceId}`,
      });
    }

    return updated;
  },

  async getDocumentById(docId: string): Promise<StoredCollaborationDocument | null> {
    if (!docId) return null;
    if (sql) {
      try {
        await ensureCollaborationSchema();
        const rows = await sql`
          SELECT id, request_id, category, file_name, mime_type, size, data, uploaded_at
          FROM collaboration_documents
          WHERE id = ${docId}
          LIMIT 1
        `;
        if (rows.length > 0) {
          const r = rows[0];
          return {
            id: r.id,
            requestId: r.request_id,
            category: r.category,
            fileName: r.file_name,
            mimeType: r.mime_type,
            size: Number(r.size || 0),
            data: r.data,
            uploadedAt: r.uploaded_at ? new Date(r.uploaded_at).toISOString() : new Date().toISOString(),
          };
        }
      } catch (err) {
        console.error('[CollaborationDB] Postgres getDocumentById error:', err);
      }
    }
    const docMap = await readJsonFile<Record<string, StoredCollaborationDocument>>(DOCUMENTS_FILE, {});
    return docMap[docId] || null;
  },

  async saveStandaloneDocument(doc: StoredCollaborationDocument): Promise<void> {
    if (sql) {
      try {
        await ensureCollaborationSchema();
        await sql`
          INSERT INTO collaboration_documents (
            id, request_id, category, file_name, mime_type, size, data, uploaded_at
          ) VALUES (
            ${doc.id}, ${doc.requestId}, ${doc.category}, ${doc.fileName},
            ${doc.mimeType}, ${doc.size}, ${doc.data}, ${doc.uploadedAt}
          )
          ON CONFLICT (id) DO UPDATE SET
            file_name = EXCLUDED.file_name,
            mime_type = EXCLUDED.mime_type,
            size = EXCLUDED.size,
            data = EXCLUDED.data
        `;
        return;
      } catch (err) {
        console.error('[CollaborationDB] Postgres saveStandaloneDocument error:', err);
      }
    }
    await withCollectionLock(DOCUMENTS_FILE, async () => {
      const docMap = await readJsonFile<Record<string, StoredCollaborationDocument>>(DOCUMENTS_FILE, {});
      docMap[doc.id] = doc;
      await writeJsonFile(DOCUMENTS_FILE, docMap);
    });
  },

  async listPartners(): Promise<SupportingPartner[]> {
    if (sql) {
      try {
        await ensureCollaborationSchema();
        const rows = await sql`
          SELECT * FROM supporting_partners ORDER BY display_order ASC, updated_at DESC
        `;
        return rows.map((r: any) => ({
          id: r.id,
          organizationName: r.organization_name,
          logoUrl: r.logo_url || '',
          logoDocId: r.logo_doc_id || null,
          website: r.website || '',
          partnershipCategory: r.partnership_category || 'Supporting Partner',
          partnershipDescription: r.partnership_description || '',
          contributionTypes: Array.isArray(r.contribution_types)
            ? r.contribution_types
            : typeof r.contribution_types === 'string'
              ? JSON.parse(r.contribution_types)
              : [],
          confirmationStatus: r.confirmation_status,
          logoDisplayPermission: !!r.logo_display_permission,
          publicDisplayPermission: !!r.public_display_permission,
          displayOrder: Number(r.display_order || 0),
          linkedRequestId: r.linked_request_id || null,
          updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString(),
          updatedBy: r.updated_by || 'admin',
        }));
      } catch (err) {
        console.error('[CollaborationDB] Postgres listPartners error:', err);
      }
    }
    const list = await readJsonFile<SupportingPartner[]>(PARTNERS_FILE, []);
    return [...list].sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
  },

  async upsertPartner(partner: SupportingPartner, actor = 'admin'): Promise<SupportingPartner> {
    const validStatus: PartnerVerificationStatus = PARTNER_VERIFICATION_STATUSES.includes(
      partner.confirmationStatus
    )
      ? partner.confirmationStatus
      : 'Proposed';

    const cleanPartner: SupportingPartner = {
      ...partner,
      id: partner.id || `partner-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      confirmationStatus: validStatus,
      logoDisplayPermission: !!partner.logoDisplayPermission,
      publicDisplayPermission: !!partner.publicDisplayPermission,
      displayOrder: Number.isFinite(Number(partner.displayOrder)) ? Number(partner.displayOrder) : 0,
      contributionTypes: Array.isArray(partner.contributionTypes) ? partner.contributionTypes : [],
      updatedAt: new Date().toISOString(),
      updatedBy: actor,
    };

    if (sql) {
      try {
        await ensureCollaborationSchema();
        await sql`
          INSERT INTO supporting_partners (
            id, organization_name, logo_url, logo_doc_id, website,
            partnership_category, partnership_description, contribution_types,
            confirmation_status, logo_display_permission, public_display_permission,
            display_order, linked_request_id, updated_at, updated_by
          ) VALUES (
            ${cleanPartner.id}, ${cleanPartner.organizationName}, ${cleanPartner.logoUrl},
            ${cleanPartner.logoDocId || null}, ${cleanPartner.website},
            ${cleanPartner.partnershipCategory}, ${cleanPartner.partnershipDescription},
            ${JSON.stringify(cleanPartner.contributionTypes)},
            ${cleanPartner.confirmationStatus}, ${cleanPartner.logoDisplayPermission},
            ${cleanPartner.publicDisplayPermission}, ${cleanPartner.displayOrder},
            ${cleanPartner.linkedRequestId || null}, ${cleanPartner.updatedAt}, ${cleanPartner.updatedBy}
          )
          ON CONFLICT (id) DO UPDATE SET
            organization_name = EXCLUDED.organization_name,
            logo_url = EXCLUDED.logo_url,
            logo_doc_id = EXCLUDED.logo_doc_id,
            website = EXCLUDED.website,
            partnership_category = EXCLUDED.partnership_category,
            partnership_description = EXCLUDED.partnership_description,
            contribution_types = EXCLUDED.contribution_types,
            confirmation_status = EXCLUDED.confirmation_status,
            logo_display_permission = EXCLUDED.logo_display_permission,
            public_display_permission = EXCLUDED.public_display_permission,
            display_order = EXCLUDED.display_order,
            linked_request_id = EXCLUDED.linked_request_id,
            updated_at = EXCLUDED.updated_at,
            updated_by = EXCLUDED.updated_by
        `;
      } catch (err) {
        console.error('[CollaborationDB] Postgres upsertPartner error:', err);
        throw err;
      }
    } else {
      await withCollectionLock(PARTNERS_FILE, async () => {
        const list = await readJsonFile<SupportingPartner[]>(PARTNERS_FILE, []);
        const idx = list.findIndex((p) => p.id === cleanPartner.id);
        if (idx !== -1) {
          list[idx] = cleanPartner;
        } else {
          list.push(cleanPartner);
        }
        await writeJsonFile(PARTNERS_FILE, list);
      });
    }

    await this.logActivity({
      requestId: cleanPartner.linkedRequestId || null,
      action: 'PARTNER_UPDATED',
      actor,
      details: `Partner ${cleanPartner.organizationName}: status=${cleanPartner.confirmationStatus}, publicDisplay=${cleanPartner.publicDisplayPermission}, logoPermission=${cleanPartner.logoDisplayPermission}`,
    });

    return cleanPartner;
  },

  async deletePartner(id: string, actor = 'admin'): Promise<boolean> {
    if (!id) return false;
    if (sql) {
      try {
        await ensureCollaborationSchema();
        await sql`DELETE FROM supporting_partners WHERE id = ${id}`;
      } catch (err) {
        console.error('[CollaborationDB] Postgres deletePartner error:', err);
        throw err;
      }
    } else {
      await withCollectionLock(PARTNERS_FILE, async () => {
        const list = await readJsonFile<SupportingPartner[]>(PARTNERS_FILE, []);
        const filtered = list.filter((p) => p.id !== id);
        await writeJsonFile(PARTNERS_FILE, filtered);
      });
    }

    await this.logActivity({
      requestId: null,
      action: 'PARTNER_DELETED',
      actor,
      details: `Removed supporting partner entry ${id}`,
    });
    return true;
  },

  async listEcosystemEntries(): Promise<TechnologyEcosystemEntry[]> {
    if (sql) {
      try {
        await ensureCollaborationSchema();
        const rows = await sql`
          SELECT * FROM technology_ecosystem_entries ORDER BY display_order ASC
        `;
        if (rows.length > 0) {
          return rows.map((r: any) => ({
            id: r.id,
            name: r.name,
            slug: r.slug,
            website: r.website,
            logoPath: r.logo_path,
            brandColor: r.brand_color,
            ecosystemRole: r.ecosystem_role,
            verificationStatus: r.verification_status,
            logoDisplayPermission: !!r.logo_display_permission,
            displayOrder: Number(r.display_order || 0),
            auditNotes: r.audit_notes || '',
            updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString(),
            updatedBy: r.updated_by || 'SYSTEM',
          }));
        }
      } catch (err) {
        console.error('[CollaborationDB] Postgres listEcosystemEntries error:', err);
      }
    }
    const list = await readJsonFile<TechnologyEcosystemEntry[]>(
      ECOSYSTEM_FILE,
      DEFAULT_TECHNOLOGY_ECOSYSTEM
    );
    if (!Array.isArray(list) || list.length === 0) {
      return DEFAULT_TECHNOLOGY_ECOSYSTEM;
    }
    return [...list].sort((a, b) => a.displayOrder - b.displayOrder);
  },

  async updateEcosystemEntry(
    id: string,
    updates: {
      verificationStatus?: PartnerVerificationStatus;
      logoDisplayPermission?: boolean;
      auditNotes?: string;
    },
    actor = 'admin'
  ): Promise<TechnologyEcosystemEntry | null> {
    const entries = await this.listEcosystemEntries();
    const existing = entries.find((e) => e.id === id || e.slug === id);
    if (!existing) return null;

    const validStatus: PartnerVerificationStatus =
      updates.verificationStatus &&
      PARTNER_VERIFICATION_STATUSES.includes(updates.verificationStatus)
        ? updates.verificationStatus
        : existing.verificationStatus;

    const updated: TechnologyEcosystemEntry = {
      ...existing,
      verificationStatus: validStatus,
      logoDisplayPermission:
        updates.logoDisplayPermission !== undefined
          ? !!updates.logoDisplayPermission
          : existing.logoDisplayPermission,
      auditNotes: updates.auditNotes !== undefined ? updates.auditNotes : existing.auditNotes,
      updatedAt: new Date().toISOString(),
      updatedBy: actor,
    };

    if (sql) {
      try {
        await ensureCollaborationSchema();
        await sql`
          UPDATE technology_ecosystem_entries
          SET verification_status = ${updated.verificationStatus},
              logo_display_permission = ${updated.logoDisplayPermission},
              audit_notes = ${updated.auditNotes || ''},
              updated_at = ${updated.updatedAt},
              updated_by = ${updated.updatedBy}
          WHERE id = ${existing.id}
        `;
      } catch (err) {
        console.error('[CollaborationDB] Postgres updateEcosystemEntry error:', err);
        throw err;
      }
    } else {
      await withCollectionLock(ECOSYSTEM_FILE, async () => {
        const current = await readJsonFile<TechnologyEcosystemEntry[]>(
          ECOSYSTEM_FILE,
          DEFAULT_TECHNOLOGY_ECOSYSTEM
        );
        const next = current.map((e) => (e.id === existing.id ? updated : e));
        await writeJsonFile(ECOSYSTEM_FILE, next);
      });
    }

    await this.logActivity({
      requestId: null,
      action: 'ECOSYSTEM_VERIFICATION_UPDATED',
      actor,
      details: `${updated.name}: verificationStatus=${updated.verificationStatus}, logoDisplayPermission=${updated.logoDisplayPermission}`,
    });

    return updated;
  },

  async logActivity(params: {
    requestId?: string | null;
    action: string;
    actor: string;
    details: string;
  }): Promise<void> {
    const entry: CollaborationActivityLog = {
      id: `cal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      requestId: params.requestId || null,
      action: params.action,
      actor: params.actor,
      details: params.details,
      timestamp: new Date().toISOString(),
    };

    if (sql) {
      try {
        await ensureCollaborationSchema();
        await sql`
          INSERT INTO collaboration_activity_logs (id, request_id, action, actor, details, created_at)
          VALUES (${entry.id}, ${entry.requestId}, ${entry.action}, ${entry.actor}, ${entry.details}, ${entry.timestamp})
        `;
        return;
      } catch (err) {
        console.error('[CollaborationDB] Postgres logActivity error:', err);
      }
    }

    await withCollectionLock(ACTIVITY_LOGS_FILE, async () => {
      const list = await readJsonFile<CollaborationActivityLog[]>(ACTIVITY_LOGS_FILE, []);
      list.unshift(entry);
      await writeJsonFile(ACTIVITY_LOGS_FILE, list.slice(0, 500));
    });
  },

  async listActivityLogs(limit = 150): Promise<CollaborationActivityLog[]> {
    if (sql) {
      try {
        await ensureCollaborationSchema();
        const rows = await sql`
          SELECT id, request_id, action, actor, details, created_at
          FROM collaboration_activity_logs
          ORDER BY created_at DESC
          LIMIT ${limit}
        `;
        return rows.map((r: any) => ({
          id: r.id,
          requestId: r.request_id,
          action: r.action,
          actor: r.actor,
          details: r.details,
          timestamp: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
        }));
      } catch (err) {
        console.error('[CollaborationDB] Postgres listActivityLogs error:', err);
      }
    }
    const list = await readJsonFile<CollaborationActivityLog[]>(ACTIVITY_LOGS_FILE, []);
    return list.slice(0, limit);
  },
};
