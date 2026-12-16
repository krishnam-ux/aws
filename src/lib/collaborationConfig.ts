import { TechnologyEcosystemEntry } from '@/types/collaboration';

export const SCD_2027_EVENT_INFO = {
  eventName: 'AWS Student Community Day 2027',
  date: 'March 2027',
  format: 'Offline Event',
  expectedAttendance: '200–300 Students',
  organizer: 'AWS Student Builder Group',
  institution: 'Chandigarh University – Uttar Pradesh',
  location: 'Chandigarh University – Uttar Pradesh Campus, Unnao / Lucknow Region, India',
  pageHeading: 'Become a Supporting Partner',
  tagline: 'Every Contribution Makes a Difference.',
  description:
    'Join us in supporting student innovation, technology learning and meaningful community experiences at AWS Student Community Day 2027.',
  contactEmail: 'awssbgchandigarhuniversity@gmail.com',
};

export const SIMPLIFIED_CONTRIBUTION_CATEGORIES = [
  {
    title: 'Financial Support',
    summary: 'Flexible funding in any comfortable amount for speaker sessions, materials, or event operations.',
    preselect: ['Financial Support'],
  },
  {
    title: 'Goodies & Merchandise',
    summary: 'T-shirts, stickers, notebooks, bottles, or developer swag kits for student attendees.',
    preselect: ['Goodies & Merchandise'],
  },
  {
    title: 'Competition Prizes',
    summary: 'Awards, tech accessories, and gift vouchers for architecture challenge and hackathon winners.',
    preselect: ['Competition Prizes', 'Gift Vouchers'],
  },
  {
    title: 'Technology Support',
    summary: 'Cloud sandbox credits, developer tool licenses, or platform access passes for student builders.',
    preselect: ['Technology Support', 'Cloud Credits', 'Software and Developer Tools'],
  },
  {
    title: 'Food & Refreshments',
    summary: 'Lunch boxes, snack kits, coffee stations, and hydration breaks across the full-day offline event.',
    preselect: ['Food and Refreshments'],
  },
  {
    title: 'Event Resources',
    summary: 'Stage backdrops, standees, attendee badges, lanyards, certificates, or printed handouts.',
    preselect: ['Event Logistics', 'Printing and Branding'],
  },
] as const;

export const CONTRIBUTION_DESCRIPTIONS: Record<
  string,
  { icon: string; summary: string; examples: string }
> = {
  'Financial Support': {
    icon: '💳',
    summary: 'Flexible funding in any comfortable amount toward event operations or student scholarships.',
    examples: 'Venue AV, speaker travel, workshop materials, micro-grants',
  },
  'Goodies & Merchandise': {
    icon: '🎁',
    summary: 'Branded developer swag and takeaway items that excite student attendees.',
    examples: 'T-shirts, stickers, notebooks, pens, tote bags, bottles',
  },
  'Competition Prizes': {
    icon: '🏆',
    summary: 'Awards for cloud hackathon, architecture design, or quiz winners.',
    examples: 'Hardware kits, backpacks, winner trophies, tech accessories',
  },
  'Gift Vouchers': {
    icon: '🎟️',
    summary: 'Certification exam vouchers, bookstore coupons, or learning subscription passes.',
    examples: 'Exam vouchers, platform passes, course discount coupons',
  },
  'Technology Support': {
    icon: '⚙️',
    summary: 'Infrastructure, Wi-Fi/AV gear, streaming tools, or technical demo setup.',
    examples: 'AV equipment, sandbox labs, live polling tools, event tech',
  },
  'Cloud Credits': {
    icon: '☁️',
    summary: 'Free-tier or promotional cloud sandbox credits for student builders.',
    examples: 'Hands-on workshop lab credits, project hosting credits',
  },
  'Software and Developer Tools': {
    icon: '🛠️',
    summary: 'Student licenses for IDEs, AI coding assistants, diagramming, or API tools.',
    examples: 'Developer plans, Pro trials, API access keys, SaaS seats',
  },
  'Food and Refreshments': {
    icon: '☕',
    summary: 'Meals, snacks, hydration, or tea/coffee breaks for attendees and volunteers.',
    examples: 'Lunch boxes, snack kits, coffee & beverage stations',
  },
  'Event Logistics': {
    icon: '📋',
    summary: 'Operational essentials to run a smooth offline campus conference.',
    examples: 'Badges, lanyards, registration kits, volunteer vests',
  },
  'Printing and Branding': {
    icon: '🖨️',
    summary: 'Physical event signage, standees, backdrop banners, and printed brochures.',
    examples: 'Stage backdrops, roll-up standees, certificates, flyers',
  },
  'Other Contributions': {
    icon: '🤝',
    summary: 'Guest speakers, career workshops, internship drives, or custom support.',
    examples: 'Mentorship hours, portfolio reviews, community sessions',
  },
};

export const DEFAULT_TECHNOLOGY_ECOSYSTEM: TechnologyEcosystemEntry[] = [
  {
    id: 'eco-aws',
    name: 'AWS – Amazon Web Services',
    slug: 'aws',
    website: 'https://aws.amazon.com/',
    logoPath: '/aws-logo.svg',
    brandColor: '#FF9900',
    ecosystemRole: 'Cloud Computing & Architecture Ecosystem',
    verificationStatus: 'Confirmed',
    logoDisplayPermission: true,
    displayOrder: 1,
    auditNotes: 'Confirmed official partner for AWS Student Community Day 2027.',
    updatedAt: '2026-12-16T00:00:00.000Z',
    updatedBy: 'ADMIN_CONFIRMED',
  },
  {
    id: 'eco-datacamp',
    name: 'DataCamp',
    slug: 'datacamp',
    website: 'https://www.datacamp.com/',
    logoPath: '/logos/datacamp-donates.jpg',
    brandColor: '#03EF62',
    ecosystemRole: 'Data Science, Analytics & AI Learning Platform',
    verificationStatus: 'Confirmed',
    logoDisplayPermission: true,
    displayOrder: 2,
    auditNotes: 'Confirmed official partner for AWS Student Community Day 2027.',
    updatedAt: '2026-12-16T00:00:00.000Z',
    updatedBy: 'ADMIN_CONFIRMED',
  },
  {
    id: 'eco-scrimba',
    name: 'Scrimba',
    slug: 'scrimba',
    website: 'https://scrimba.com/',
    logoPath: '/logos/scrimba.svg',
    brandColor: '#2B283A',
    ecosystemRole: 'Interactive Frontend & Full-Stack Coding Platform',
    verificationStatus: 'Confirmed',
    logoDisplayPermission: true,
    displayOrder: 3,
    auditNotes: 'Confirmed official partner for AWS Student Community Day 2027.',
    updatedAt: '2026-12-16T00:00:00.000Z',
    updatedBy: 'ADMIN_CONFIRMED',
  },
];

export function generateCollaborationReferenceId(): string {
  const randomDigits = Math.floor(100000 + Math.random() * 900000);
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 3; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `SCD27-${randomDigits}-${suffix}`;
}
