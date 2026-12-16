export const CONTRIBUTION_TYPES = [
  'Financial Support',
  'Goodies & Merchandise',
  'Competition Prizes',
  'Gift Vouchers',
  'Technology Support',
  'Cloud Credits',
  'Software and Developer Tools',
  'Food and Refreshments',
  'Event Logistics',
  'Printing and Branding',
  'Other Contributions',
] as const;

export type ContributionType = (typeof CONTRIBUTION_TYPES)[number];

export const COLLABORATION_STATUSES = [
  'New',
  'Under Review',
  'Contacted',
  'In Discussion',
  'Awaiting Response',
  'Approved',
  'Rejected',
  'Completed',
  'Archived',
] as const;

export type CollaborationStatus = (typeof COLLABORATION_STATUSES)[number];

export const PARTNER_VERIFICATION_STATUSES = [
  'Proposed',
  'Contacted',
  'Confirmed',
  'Not Confirmed',
] as const;

export type PartnerVerificationStatus = (typeof PARTNER_VERIFICATION_STATUSES)[number];

export const ORGANIZATION_TYPES = [
  'Technology Company',
  'Cloud / SaaS Provider',
  'EdTech / Learning Platform',
  'Startup',
  'Developer Community',
  'Consulting & IT Services',
  'Local Business / Food & Merchandise',
  'Educational Institution',
  'Non-Profit / Foundation',
  'Other',
] as const;

export const PARTNERSHIP_CATEGORIES = [
  'Supporting Partner',
  'Ecosystem & Learning Partner',
  'Workshop / Technical Partner',
  'Prize & Voucher Partner',
  'Swag & Merchandise Partner',
  'Hospitality & Refreshments Partner',
  'Community Supporter',
  'Other Collaboration',
] as const;

export type DocumentCategory =
  | 'company_logo'
  | 'company_profile'
  | 'sponsorship_proposal'
  | 'product_catalogue'
  | 'supporting_document';

export interface CollaborationDocumentMeta {
  id: string;
  requestId: string;
  category: DocumentCategory;
  fileName: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
}

export interface StoredCollaborationDocument extends CollaborationDocumentMeta {
  data: string; // base64 stored privately in DB
}

export interface CollaborationStatusHistoryItem {
  id: string;
  requestId: string;
  status: string;
  changedBy: string;
  note?: string;
  timestamp: string;
}

export interface CollaborationActivityLog {
  id: string;
  requestId?: string | null;
  action: string;
  actor: string;
  details: string;
  timestamp: string;
}

export interface CollaborationRequest {
  id: string;
  referenceId: string;
  eventName: string;
  // Organization Information
  companyName: string;
  organizationType: string;
  website: string;
  industry: string;
  officialEmail: string;
  contactNumber: string;
  companyLinkedin: string;
  companyLogoDocId?: string | null;
  // Authorized Contact
  contactName: string;
  contactDesignation: string;
  contactEmail: string;
  contactMobile: string;
  contactLinkedin: string;
  // Contribution Details
  contributionTypes: string[];
  proposedContributionDetails: string;
  estimatedValue: string;
  quantity: string;
  productServiceDescription: string;
  preferredDeliveryDate: string;
  additionalRequirements: string;
  // Partnership Preferences
  interestedCategory: string;
  brandingOpportunities: boolean;
  productDemonstration: boolean;
  exhibitionBooth: boolean;
  speakingMentorship: boolean;
  recruitmentInteraction: boolean;
  additionalExpectations: string;
  // Documents & Message
  documents: CollaborationDocumentMeta[];
  additionalMessage: string;
  consent: boolean;
  // Admin Workflow & Audit
  status: CollaborationStatus | string;
  internalNotes: string;
  statusHistory: CollaborationStatusHistoryItem[];
  emailNotificationStatus: {
    acknowledgmentSent: boolean;
    adminAlertSent: boolean;
    lastAttemptAt?: string;
    error?: string;
  };
  createdAt: string;
  updatedAt: string;
  // Legacy compatibility fields (preserved for existing admin views/records)
  organization?: string;
  name?: string;
  email?: string;
  type?: string;
  message?: string;
}

export interface SupportingPartner {
  id: string;
  organizationName: string;
  logoUrl: string;
  logoDocId?: string | null;
  website: string;
  partnershipCategory: string;
  partnershipDescription: string;
  contributionTypes: string[];
  confirmationStatus: PartnerVerificationStatus;
  logoDisplayPermission: boolean;
  publicDisplayPermission: boolean;
  displayOrder: number;
  linkedRequestId?: string | null;
  updatedAt: string;
  updatedBy: string;
}

export interface TechnologyEcosystemEntry {
  id: string;
  name: string;
  slug: 'aws' | 'datacamp' | 'scrimba';
  website: string;
  logoPath: string;
  brandColor: string;
  ecosystemRole: string;
  verificationStatus: PartnerVerificationStatus;
  logoDisplayPermission: boolean;
  displayOrder: number;
  auditNotes?: string;
  updatedAt: string;
  updatedBy: string;
}
