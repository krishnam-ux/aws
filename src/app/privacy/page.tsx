import Link from 'next/link';
import { siteConfig } from '@/data/siteConfig';

export const metadata = {
  title: 'Privacy Policy | AWS Student Builder Group – CU-UP',
  description:
    'Privacy Policy governing student registrations, sponsorship collaboration inquiries, document security, and data protection practices.',
};

export default function Privacy() {
  const sections = [
    {
      num: '01',
      title: 'Information We Collect',
      paragraphs: [
        'AWS Student Builder Group at Chandigarh University – Uttar Pradesh collects only the information voluntarily submitted through our official forms, including event registrations, community membership and recruitment forms, leadership verification, feedback submissions, and Sponsorship & Collaboration inquiries.',
        'Depending on the form you submit, this may include your name, university or organization details, contact email, mobile number, contribution proposals, and optional supporting files (such as organization profiles or proposals uploaded via our Sponsorship application workflow).',
      ],
    },
    {
      num: '02',
      title: 'Data Storage, Security & Confidentiality',
      paragraphs: [
        'Submitted form records and supporting documents are stored securely in our access-controlled backend database and private document storage. Uploaded files are restricted strictly to authorized AWS SBG administrators for review and verification.',
        'We enforce server-side validation, role-based admin authentication, file type/size verification, and audit logging. Personal contact numbers, private emails, internal review notes, and uploaded collaboration attachments are never exposed on public endpoints or published publicly.',
      ],
    },
    {
      num: '03',
      title: 'Email & Event Communications',
      paragraphs: [
        `Transactional emails—such as event confirmations, collaboration request acknowledgments, certificate notices, and official community updates—are dispatched securely through our verified sender infrastructure and official contact desk (${siteConfig.email}).`,
        'We use your contact details solely to coordinate events, review partnership proposals, issue participation recognition, and respond to direct inquiries. We never sell, rent, or distribute participant or partner contact information to external marketing lists.',
      ],
    },
    {
      num: '04',
      title: 'Public Recognition, Credentials & Transparency',
      paragraphs: [
        'Confirmed certificates and digital badges may be verifiable via official credential verification portals using a credential ID or reference code. Sensitive contact fields remain private.',
        'Partner organization names, logos, and acknowledgments are displayed publicly on the Sponsorship page only after formal review and explicit public-display & logo-display confirmation by authorized administrators.',
      ],
    },
    {
      num: '05',
      title: 'University & Corporate Disclaimer',
      paragraphs: [
        'This portal is operated by student volunteers of the AWS Student Builder Group at Chandigarh University – Uttar Pradesh. It is independent of Chandigarh University administrative ERP systems and is not operated by Amazon Web Services corporate engineering.',
      ],
    },
  ];

  return (
    <div className="flex flex-col w-full bg-slate-50 text-slate-900 font-sans">
      {/* Dark Navy Corporate Header */}
      <section
        className="border-b border-slate-800 text-white"
        style={{
          background: 'linear-gradient(135deg, #070D1D 0%, #0D1634 52%, #1A133A 100%)',
        }}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-4">
          <div className="inline-flex items-center gap-2.5 text-[11px] uppercase tracking-[0.2em] text-[#FF9900] font-bold font-display">
            <span className="inline-block w-5 h-[2px] bg-[#FF9900]" aria-hidden="true" />
            <span>Legal Policies</span>
          </div>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-white tracking-tight">
            Privacy Policy
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
            How the AWS Student Builder Group (CU–UP) handles registrations, sponsorship inquiries, uploaded documents, and community data with transparency and care.
          </p>
          <p className="text-[11px] text-purple-200/80 font-sans pt-1">
            Last Updated: December 2026
          </p>
        </div>
      </section>

      {/* Readable Policy Document */}
      <section className="max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-6">
        <div className="bg-white border border-border-gray rounded-lg shadow-xs divide-y divide-slate-100">
          {sections.map((sec) => (
            <div key={sec.num} className="p-6 sm:p-8 space-y-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center justify-center px-2 py-0.5 rounded bg-orange-50 border border-orange-200 text-[10px] font-bold text-[#C26D00] font-display">
                  {sec.num}
                </span>
                <h2 className="font-display font-bold text-brand-navy text-lg">
                  {sec.title}
                </h2>
              </div>
              <div className="space-y-3 text-sm text-slate-600 leading-relaxed font-sans">
                {sec.paragraphs.map((text, idx) => (
                  <p key={idx}>{text}</p>
                ))}
              </div>
            </div>
          ))}

          {/* Section 06: Contact & Data Requests */}
          <div className="p-6 sm:p-8 space-y-3 bg-slate-50/60 rounded-b-lg">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center justify-center px-2 py-0.5 rounded bg-purple-50 border border-purple-200 text-[10px] font-bold text-purple-700 font-display">
                06
              </span>
              <h2 className="font-display font-bold text-brand-navy text-lg">
                Data Inquiries, Corrections &amp; Contact
              </h2>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed font-sans">
              If you wish to update or request removal of your submitted registration, collaboration record, or supporting files, please reach out to our organizing team:
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <a
                href={siteConfig.safeEmailLink}
                className="text-sm font-bold font-mono text-brand-navy hover:text-[#FF9900] underline underline-offset-4 transition-colors"
              >
                {siteConfig.email}
              </a>
              <span className="text-slate-300">|</span>
              <Link
                href="/terms"
                className="text-xs font-semibold text-slate-600 hover:text-brand-navy transition-colors"
              >
                Terms of Use &rarr;
              </Link>
              <Link
                href="/transparency"
                className="text-xs font-semibold text-slate-600 hover:text-brand-navy transition-colors"
              >
                Transparency Standards &rarr;
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
