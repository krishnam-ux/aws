'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { PartnerVerificationStatus } from '@/types/collaboration';
import {
  SCD_2027_EVENT_INFO,
  SIMPLIFIED_CONTRIBUTION_CATEGORIES,
} from '@/lib/collaborationConfig';

export interface PublicEcosystemItem {
  id: string;
  name: string;
  slug: 'aws' | 'datacamp' | 'scrimba';
  website: string;
  ecosystemRole: string;
  verificationStatus: PartnerVerificationStatus;
  logoDisplayPermission: boolean;
  logoPath: string | null;
  brandColor: string;
  displayOrder: number;
}

export interface PublicSupportingPartner {
  id: string;
  organizationName: string;
  website: string;
  partnershipCategory: string;
  partnershipDescription: string;
  contributionTypes: string[];
  confirmationStatus: PartnerVerificationStatus;
  logoDisplayPermission: boolean;
  logoSrc: string | null;
  displayOrder: number;
}

interface SponsorshipPageClientProps {
  initialEcosystemHeading: string;
  initialHasConfirmedEcosystem: boolean;
  initialEcosystem: PublicEcosystemItem[];
  initialSupportingPartners: PublicSupportingPartner[];
}

export default function SponsorshipPageClient({
  initialEcosystemHeading,
  initialHasConfirmedEcosystem,
  initialEcosystem,
  initialSupportingPartners,
}: SponsorshipPageClientProps) {
  const [ecosystem, setEcosystem] = useState<PublicEcosystemItem[]>(initialEcosystem);
  const [supportingPartners, setSupportingPartners] =
    useState<PublicSupportingPartner[]>(initialSupportingPartners);

  useEffect(() => {
    fetch('/api/sponsorship/public', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data?.success) {
          if (Array.isArray(data.ecosystem)) setEcosystem(data.ecosystem);
          if (Array.isArray(data.supportingPartners)) setSupportingPartners(data.supportingPartners);
        }
      })
      .catch(() => {});
  }, []);

  const confirmedOfficialPartners = ecosystem.filter(
    (item) => item.verificationStatus === 'Confirmed' && item.logoDisplayPermission && item.logoPath
  );
  const displayPartners = confirmedOfficialPartners.length > 0 ? confirmedOfficialPartners : ecosystem;

  const whySupportPoints = [
    {
      num: '01',
      title: 'Reach 200–300 Student Builders',
      detail: 'Connect directly in person with engaged computer science, cloud, and AI students across campus.',
    },
    {
      num: '02',
      title: 'Showcase Developer Platforms',
      detail: 'Put your tools, sandboxes, and learning resources into the hands of curious developers during live sessions.',
    },
    {
      num: '03',
      title: 'Mentorship & Early Talent Access',
      detail: 'Interact with motivated student engineers through technical mentoring, product demos, and internships.',
    },
    {
      num: '04',
      title: 'Flexible Participation Model',
      detail: 'Support student learning on your terms without fixed sponsorship fees or compulsory tier minimums.',
    },
  ];

  return (
    <div className="flex flex-col w-full bg-white text-slate-900 font-sans">
      {/* ===================================================================== */}
      {/* 1. HERO SECTION                                                       */}
      {/* ===================================================================== */}
      <section
        className="relative text-white border-b border-slate-800 overflow-hidden"
        style={{
          background:
            'linear-gradient(135deg, #070D1D 0%, #0D1634 48%, #1A133A 100%)',
        }}
      >
        {/* Subtle corporate ambient glow & architectural hairline grid */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(640px circle at 88% 18%, rgba(124, 58, 237, 0.16), transparent 68%), radial-gradient(520px circle at 10% 95%, rgba(255, 153, 0, 0.09), transparent 66%)',
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px)',
            backgroundSize: '64px 64px',
            maskImage: 'linear-gradient(to bottom, rgba(0, 0, 0, 0.8), transparent 95%)',
            WebkitMaskImage: 'linear-gradient(to bottom, rgba(0, 0, 0, 0.8), transparent 95%)',
          }}
          aria-hidden="true"
        />

        {/* Minimal geometric decorative arcs (desktop/tablet right accent) */}
        <div
          className="pointer-events-none absolute -top-28 -right-24 w-[420px] h-[420px] rounded-full border border-purple-400/15 hidden sm:block"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -top-14 -right-10 w-[290px] h-[290px] rounded-full border border-[#FF9900]/15 hidden sm:block"
          aria-hidden="true"
        />

        {/* Hero Foreground Content */}
        <div className="relative z-10 max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Primary Left Column */}
            <div className="lg:col-span-8 space-y-5">
              <div className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-bold uppercase tracking-[0.2em] font-display">
                <span className="inline-block w-6 h-[2px] bg-[#FF9900]" aria-hidden="true" />
                <span className="text-[#FF9900]">{SCD_2027_EVENT_INFO.eventName}</span>
                <span className="text-slate-600">&bull;</span>
                <span className="text-purple-200/80">{SCD_2027_EVENT_INFO.institution}</span>
              </div>

              <h1 className="font-display font-extrabold text-3xl sm:text-5xl lg:text-[54px] text-white tracking-tight leading-[1.08]">
                {SCD_2027_EVENT_INFO.pageHeading}
              </h1>

              <p className="font-display font-semibold text-lg sm:text-[22px] text-[#FF9900] tracking-tight">
                {SCD_2027_EVENT_INFO.tagline}
              </p>

              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                {SCD_2027_EVENT_INFO.description}
              </p>

              {/* Primary & Secondary CTAs */}
              <div className="pt-3 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/sponsorship/apply"
                  className="btn-primary py-3 px-6 text-xs sm:text-sm shadow-lg shadow-[#FF9900]/15"
                >
                  Submit Collaboration Request &rarr;
                </Link>
                <a
                  href="#ways-to-contribute"
                  className="inline-flex items-center justify-center px-5 py-3 rounded-md border border-slate-600/80 bg-white/[0.02] text-xs sm:text-sm font-semibold text-slate-100 hover:border-[#FF9900] hover:text-[#FF9900] transition-colors"
                >
                  Explore Ways to Contribute
                </a>
              </div>
            </div>

            {/* Balanced Event Details Panel (Right on Desktop, Compact Grid on Mobile/Tablet) */}
            <div className="lg:col-span-4">
              <div className="relative rounded-lg border border-white/10 bg-white/[0.03] backdrop-blur-sm p-5 sm:p-6 overflow-hidden">
                <div
                  className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#FF9900] via-purple-400/70 to-transparent"
                  aria-hidden="true"
                />
                <div className="grid grid-cols-2 lg:grid-cols-1 gap-4 lg:gap-0 lg:divide-y lg:divide-white/10">
                  <div className="lg:pb-3.5">
                    <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                      Schedule
                    </span>
                    <span className="mt-1 block text-sm font-semibold text-white">
                      March 2027
                    </span>
                  </div>
                  <div className="lg:py-3.5">
                    <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                      Format
                    </span>
                    <span className="mt-1 block text-sm font-semibold text-white">
                      Offline Event
                    </span>
                  </div>
                  <div className="lg:py-3.5">
                    <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                      Audience
                    </span>
                    <span className="mt-1 block text-sm font-semibold text-white">
                      200–300 Expected Students
                    </span>
                  </div>
                  <div className="lg:pt-3.5">
                    <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                      Sponsorship Model
                    </span>
                    <span className="mt-1 block text-sm font-semibold text-[#FF9900]">
                      Flexible Contributions
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 2. OUR SUPPORTING ORGANIZATIONS                                       */}
      {/* ===================================================================== */}
      <section className="py-12 sm:py-16 bg-[#F5F7FA] border-b border-border-gray">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 font-display block">
                Ecosystem &amp; Partners
              </span>
              <h2 className="font-display font-extrabold text-2xl text-brand-navy tracking-tight">
                {initialHasConfirmedEcosystem || confirmedOfficialPartners.length > 0
                  ? 'Our Supporting Organizations'
                  : initialEcosystemHeading}
              </h2>
            </div>
            <p className="text-xs text-slate-500 max-w-md">
              Organizations contributing to AWS Student Community Day 2027 through technology, learning resources and community support.
            </p>
          </div>

          {/* Clean Horizontal Partner Showcase */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {displayPartners.map((partner) => {
              const logoUrl =
                (partner.logoPath === '/logos/datacamp.svg' ? '/logos/datacamp-donates.jpg' : partner.logoPath) ||
                (partner.slug === 'aws'
                  ? '/aws-logo.svg'
                  : partner.slug === 'datacamp'
                    ? '/logos/datacamp-donates.jpg'
                    : '/logos/scrimba.svg');

              return (
                <a
                  key={partner.id}
                  href={partner.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group bg-white border border-slate-200 rounded-md px-6 py-6 flex flex-col justify-between transition-all duration-200 hover:border-[#FF9900] hover:shadow-md hover:-translate-y-0.5"
                >
                  <div className="flex items-center justify-end mb-4">
                    <span className="text-[11px] font-semibold text-slate-400 group-hover:text-brand-navy transition-colors">
                      Visit &rarr;
                    </span>
                  </div>

                  {/* Authentic Logo Container */}
                  <div className="h-16 flex items-center justify-center py-2">
                    <img
                      src={logoUrl}
                      alt={
                        partner.slug === 'datacamp'
                          ? 'DataCamp Donates official logo'
                          : `${partner.name} official logo`
                      }
                      className={`w-auto object-contain transition-transform duration-200 group-hover:scale-105 ${
                        partner.slug === 'datacamp'
                          ? 'h-12 sm:h-14 max-w-full rounded-md'
                          : partner.slug === 'scrimba'
                            ? 'h-5 sm:h-6 max-w-[180px]'
                            : 'h-11 max-w-[130px]'
                      }`}
                    />
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-100">
                    <h3 className="font-display font-bold text-sm text-brand-navy">
                      {partner.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">{partner.ecosystemRole}</p>
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 3. WAYS TO CONTRIBUTE                                                 */}
      {/* ===================================================================== */}
      <section id="ways-to-contribute" className="py-14 sm:py-16 bg-white border-b border-border-gray">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 font-display block">
                No Fixed Amounts or Tier Requirements
              </span>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-brand-navy tracking-tight">
                Ways to Contribute
              </h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Contribute in whichever area matches your organization&apos;s capacity. No mandatory Gold, Silver, or Bronze tiers.
              </p>
            </div>
            <Link
              href="/sponsorship/apply"
              className="text-xs font-bold text-brand-navy hover:text-[#FF9900] transition-colors flex-shrink-0"
            >
              Start a Contribution Inquiry &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {SIMPLIFIED_CONTRIBUTION_CATEGORIES.map((cat) => (
              <Link
                key={cat.title}
                href={`/sponsorship/apply?contribute=${encodeURIComponent(cat.preselect.join(','))}`}
                className="group p-5 rounded-md bg-white border border-slate-200 border-t-[3px] border-t-brand-navy hover:border-t-[#FF9900] hover:border-slate-300 transition-all duration-200 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <h3 className="font-display font-bold text-sm text-brand-navy group-hover:text-[#FF9900] transition-colors">
                    {cat.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{cat.summary}</p>
                </div>
                <span className="mt-4 inline-block text-[11px] font-bold text-brand-navy group-hover:translate-x-1 transition-transform">
                  Select in Form &rarr;
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 4. WHY SUPPORT OUR COMMUNITY?                                         */}
      {/* ===================================================================== */}
      <section className="py-14 sm:py-16 bg-brand-navy text-white border-b border-slate-800">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-4 space-y-2">
            <span className="text-[10px] uppercase font-bold tracking-widest text-[#FF9900] font-display block">
              Community Impact
            </span>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white tracking-tight">
              Why Support Our Community?
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed pt-1">
              Empower hands-on technical learning at Chandigarh University – Uttar Pradesh while building authentic developer relationships.
            </p>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {whySupportPoints.map((pt) => (
              <div
                key={pt.num}
                className="border-l-2 border-[#FF9900]/60 pl-4 space-y-1.5"
              >
                <span className="font-mono text-[11px] font-bold text-purple-300">{pt.num}</span>
                <h3 className="font-display font-bold text-sm text-white">{pt.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{pt.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 5. EVENT DETAILS                                                      */}
      {/* ===================================================================== */}
      <section className="py-12 sm:py-16 bg-[#F5F7FA] border-b border-border-gray">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div>
            <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 font-display block">
              Schedule &amp; Format
            </span>
            <h2 className="font-display font-extrabold text-2xl text-brand-navy tracking-tight mt-1">
              Event Details
            </h2>
          </div>

          <div className="bg-white border border-slate-200 rounded-md divide-y sm:divide-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-px sm:bg-slate-200 overflow-hidden">
            {[
              { label: 'Event', value: SCD_2027_EVENT_INFO.eventName },
              { label: 'Date', value: SCD_2027_EVENT_INFO.date },
              { label: 'Format', value: 'Offline (In-Person)' },
              { label: 'Expected Attendance', value: SCD_2027_EVENT_INFO.expectedAttendance },
              { label: 'Organizer', value: SCD_2027_EVENT_INFO.organizer },
              { label: 'Institution', value: SCD_2027_EVENT_INFO.institution },
            ].map((row) => (
              <div key={row.label} className="bg-white p-5 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block font-display">
                  {row.label}
                </span>
                <p className="text-sm font-bold text-brand-navy">{row.value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 6. SUPPORTING PARTNERS / RECOGNITION                                  */}
      {/* ===================================================================== */}
      <section className="py-12 sm:py-16 bg-white border-b border-border-gray">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-3">
            <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 font-display block">
              Recognition
            </span>
            <h2 className="font-display font-extrabold text-2xl text-brand-navy tracking-tight">
              Supporting Partners &amp; Recognition
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Every verified contributor receives formal recognition on event materials, stage sessions, and this website upon mutual agreement.
            </p>
            <ul className="space-y-1.5 text-xs text-slate-600 pt-1">
              <li>&bull; Verified listing with approved brand logo placement</li>
              <li>&bull; Opening &amp; closing session community acknowledgment</li>
              <li>&bull; Optional demo table, mentorship, or student networking</li>
            </ul>
          </div>

          <div className="lg:col-span-7">
            {supportingPartners.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {supportingPartners.map((p) => (
                  <div
                    key={p.id}
                    className="border border-slate-200 rounded-md p-5 bg-[#F5F7FA] flex flex-col justify-between space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-brand-navy">
                        {p.partnershipCategory}
                      </span>
                    </div>

                    {p.logoDisplayPermission && p.logoSrc ? (
                      <div className="h-12 bg-white border border-slate-200 rounded px-3 flex items-center justify-center">
                        <img
                          src={p.logoSrc}
                          alt={p.organizationName}
                          className="max-h-9 max-w-[150px] object-contain"
                        />
                      </div>
                    ) : null}

                    <div>
                      <h3 className="font-display font-bold text-sm text-brand-navy">
                        {p.organizationName}
                      </h3>
                      {p.partnershipDescription && (
                        <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                          {p.partnershipDescription}
                        </p>
                      )}
                    </div>

                    {p.website && (
                      <a
                        href={p.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-bold text-brand-navy hover:text-[#FF9900]"
                      >
                        Visit Website &rarr;
                      </a>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="border border-slate-200 rounded-md p-6 bg-[#F5F7FA] space-y-2">
                <h3 className="font-display font-bold text-sm text-brand-navy">
                  Community Supporter Directory
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Additional supporting organizations will be published here once approved and granted public display permission by our organizing team. Prospective collaborations under review remain private.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 7. FINAL CTA                                                          */}
      {/* ===================================================================== */}
      <section className="py-14 sm:py-16 bg-gradient-to-r from-[#0B1B2B] via-[#102238] to-[#1B1235] text-white">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white tracking-tight">
              Ready to Support AWS Student Community Day 2027?
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Submit your collaboration inquiry in minutes or contact us directly at{' '}
              <a
                href={`mailto:${SCD_2027_EVENT_INFO.contactEmail}`}
                className="text-[#FF9900] font-semibold underline"
              >
                {SCD_2027_EVENT_INFO.contactEmail}
              </a>
              .
            </p>
          </div>
          <div className="flex-shrink-0">
            <Link href="/sponsorship/apply" className="btn-primary py-3 px-6 text-xs sm:text-sm">
              Submit Collaboration Request &rarr;
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
