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
      <section className="relative bg-brand-navy text-white border-b border-slate-800 overflow-hidden grid">
        {/* Complete responsive AWS event exhibition image preserving natural 1024x716 aspect ratio */}
        <img
          src="/images/sponsorship-hero-aws.jpg"
          alt=""
          aria-hidden="true"
          width={1024}
          height={716}
          className="col-start-1 row-start-1 block w-full h-auto pointer-events-none select-none"
          style={{ width: '100%', height: 'auto' }}
        />

        {/* Subtle dark navy gradient overlay for text readability */}
        <div
          className="col-start-1 row-start-1 pointer-events-none w-full h-full"
          style={{
            background:
              'linear-gradient(105deg, rgba(11, 19, 43, 0.88) 0%, rgba(11, 19, 43, 0.72) 52%, rgba(11, 19, 43, 0.48) 100%)',
          }}
          aria-hidden="true"
        />
        <div
          className="col-start-1 row-start-1 pointer-events-none w-full h-full bg-[radial-gradient(ellipse_at_top_right,rgba(124,58,237,0.14),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(255,153,0,0.08),transparent_50%)]"
          aria-hidden="true"
        />
        <div
          className="col-start-1 row-start-1 pointer-events-none w-full h-full sm:hidden bg-gradient-to-b from-transparent via-transparent to-[#0B132B]"
          aria-hidden="true"
        />

        {/* Hero Foreground Content */}
        <div className="col-start-1 row-start-1 relative z-10 w-full max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 lg:py-20 flex items-center">
          <div className="max-w-3xl space-y-5">
            <div className="inline-flex items-center space-x-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#FF9900] font-display">
              <span>{SCD_2027_EVENT_INFO.eventName}</span>
              <span className="text-slate-500">&bull;</span>
              <span className="text-purple-300">{SCD_2027_EVENT_INFO.institution}</span>
            </div>

            <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-white tracking-tight leading-[1.1] drop-shadow-sm">
              {SCD_2027_EVENT_INFO.pageHeading}
            </h1>

            <p className="font-display font-bold text-lg sm:text-xl text-[#FF9900]">
              {SCD_2027_EVENT_INFO.tagline}
            </p>

            <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
              {SCD_2027_EVENT_INFO.description}
            </p>

            {/* Essential Event Meta Strip */}
            <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-slate-100 border-t border-slate-700/80">
              <span>March 2027</span>
              <span className="text-slate-400">&bull;</span>
              <span>Offline Event</span>
              <span className="text-slate-400">&bull;</span>
              <span>200–300 Expected Students</span>
              <span className="text-slate-400">&bull;</span>
              <span className="text-[#FF9900]">Flexible Contributions</span>
            </div>

            {/* Primary & Secondary CTAs */}
            <div className="pt-3 flex flex-wrap items-center gap-3.5">
              <Link href="/sponsorship/apply" className="btn-primary py-3 px-6 text-xs sm:text-sm">
                Submit Collaboration Request &rarr;
              </Link>
              <a
                href="#ways-to-contribute"
                className="inline-flex items-center justify-center px-5 py-3 rounded-md border border-slate-500/80 bg-[#0B132B]/55 text-xs sm:text-sm font-semibold text-white hover:border-[#FF9900] hover:text-[#FF9900] transition-colors"
              >
                Explore Ways to Contribute
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 2. OFFICIAL PARTNERS                                                  */}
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
                  ? 'Official Partners'
                  : initialEcosystemHeading}
              </h2>
            </div>
            <p className="text-xs text-slate-500 max-w-md">
              Technology and developer education partners supporting AWS Student Community Day 2027.
            </p>
          </div>

          {/* Clean Horizontal Partner Showcase */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {displayPartners.map((partner) => {
              const logoUrl = partner.logoPath || (
                partner.slug === 'aws'
                  ? '/aws-logo.svg'
                  : partner.slug === 'datacamp'
                    ? '/logos/datacamp.svg'
                    : '/logos/scrimba.svg'
              );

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
                    {partner.slug === 'datacamp' ? (
                      <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-md bg-[#05192D]">
                        <img
                          src={logoUrl}
                          alt="DataCamp official logo"
                          className="h-7 w-7 object-contain flex-shrink-0"
                        />
                        <span className="font-display font-bold text-white text-lg tracking-tight">
                          datacamp
                        </span>
                      </div>
                    ) : (
                      <img
                        src={logoUrl}
                        alt={`${partner.name} official logo`}
                        className={`w-auto object-contain transition-transform duration-200 group-hover:scale-105 ${
                          partner.slug === 'scrimba' ? 'h-5 sm:h-6 max-w-[180px]' : 'h-11 max-w-[130px]'
                        }`}
                      />
                    )}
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
