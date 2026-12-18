import Link from 'next/link';
import { siteConfig } from '@/data/siteConfig';

export const metadata = {
  title: 'Terms of Use | AWS Student Builder Group – CU-UP',
  description:
    'Terms of Use for accessing community pages, event registrations, learning resources, and sponsorship applications on AWS SBG CU-UP.',
};

export default function Terms() {
  const sections = [
    {
      num: '01',
      title: 'Operational Scope',
      paragraphs: [
        'Welcome to the community website of the AWS Student Builder Group at Chandigarh University – Uttar Pradesh. These Terms of Use govern your access to and use of this website. By browsing this site or submitting registration or collaboration forms, you agree to these terms.',
      ],
    },
    {
      num: '02',
      title: 'Community Nature',
      paragraphs: [
        'This website is maintained by student volunteers to share cloud learning opportunities, community events, verified credentials, and collaboration initiatives. We do not charge students fees for community membership, workshops, or general event registrations.',
      ],
    },
    {
      num: '03',
      title: 'Accuracy, Participation & Sponsorship',
      paragraphs: [
        'Submitted sponsorship and collaboration proposals are subject to review and formal confirmation by the organizing committee before partner recognition or logo usage is enabled publicly.',
        'External documentation links (such as AWS Skill Builder and official partner websites) are compiled for educational reference; students and visitors are encouraged to verify external platform terms directly on those official domains.',
      ],
    },
    {
      num: '04',
      title: 'University & AWS Disclaimers',
      paragraphs: [
        'Chandigarh University: This is a student-managed community platform and is not an official administrative website of Chandigarh University.',
        'Amazon Web Services: This website represents an independent student community within the AWS Student Builder Group ecosystem and is not the official AWS corporate website.',
      ],
    },
    {
      num: '05',
      title: 'Modification of Content',
      paragraphs: [
        'Our student organizing team reserves the right to update, edit, or remove website content, event schedules, partner entries, and policy notices as needed to maintain accuracy and institutional alignment.',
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
            Terms of Use
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
            Guidelines governing use of the AWS Student Builder Group (Chandigarh University – Uttar Pradesh) portal, registrations, and partner submissions.
          </p>
          <p className="text-[11px] text-purple-200/80 font-sans pt-1">
            Last Updated: December 2026
          </p>
        </div>
      </section>

      {/* Readable Terms Card */}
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

          {/* Section 06: Contact */}
          <div className="p-6 sm:p-8 space-y-3 bg-slate-50/60 rounded-b-lg">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center justify-center px-2 py-0.5 rounded bg-purple-50 border border-purple-200 text-[10px] font-bold text-purple-700 font-display">
                06
              </span>
              <h2 className="font-display font-bold text-brand-navy text-lg">
                Contact Information
              </h2>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed font-sans">
              For questions regarding these Terms of Use, please contact:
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
                href="/privacy"
                className="text-xs font-semibold text-slate-600 hover:text-brand-navy transition-colors"
              >
                Privacy Policy &rarr;
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
