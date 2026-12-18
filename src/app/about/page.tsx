import { siteConfig } from '@/data/siteConfig';
import { db } from '@/lib/db';
import SectionHeader from '@/components/SectionHeader';

export const dynamic = 'force-dynamic';

export default async function About() {
  const websiteContent = await db.websiteContent.get();
  const impact = websiteContent.communityImpact;

  const impactStats = [
    {
      tag: 'MEMBERSHIP',
      value: impact.communityMembers || '500+',
      label: impact.communityMembersLabel || 'Community Members',
      detail: impact.communityMembersDetail || 'Student builders across our campus community.',
      accent: 'orange' as const,
    },
    {
      tag: 'LEARNING ACCESS',
      value: impact.datacampStudents || '60+',
      label: impact.datacampStudentsLabel || 'Students Provided with 1-Year DataCamp Subscriptions',
      detail: impact.datacampStudentsDetail || '1-year DataCamp access awarded to students (valued at $400 each).',
      accent: 'purple' as const,
    },
    {
      tag: 'CERTIFICATIONS',
      value: impact.awsVouchers || '20',
      label: impact.awsVouchersLabel || 'AWS Exam Vouchers Awarded',
      detail: impact.awsVouchersDetail || 'AWS Certification exam vouchers awarded to student participants.',
      accent: 'orange' as const,
    },
    {
      tag: 'EVENTS',
      value: impact.eventsOrganized || '7',
      label: impact.eventsOrganizedLabel || 'Events Organized',
      detail: impact.eventsOrganizedDetail || 'Technical workshops, cloud labs, and community sessions conducted.',
      accent: 'purple' as const,
    },
    {
      tag: 'REGISTRATIONS',
      value: impact.registrationsPerEvent || '100–150',
      label: impact.registrationsPerEventLabel || 'Registrations Per Event',
      detail: impact.registrationsPerEventDetail || 'Per-event registrations recorded prior to event day (tracked separately from attendance).',
      accent: 'orange' as const,
    },
    {
      tag: 'ACTUAL ATTENDANCE',
      value: impact.actualParticipantsPerEvent || '85–120',
      label: impact.actualParticipantsPerEventLabel || 'Actual Participants Per Event',
      detail: impact.actualParticipantsPerEventDetail || 'Actual per-event participants (distinct from registrations and not counted across events as unique students).',
      accent: 'purple' as const,
    },
  ];

  const recognitionPoints: string[] = Array.isArray(impact.recognitionPoints) && impact.recognitionPoints.length > 0
    ? impact.recognitionPoints
    : [
        'Participation certificates provided to all event participants.',
        'Special recognition for consistent and regular participants.',
        'Vouchers and goodies awarded to top participants.',
      ];

  const studentActions = [
    {
      title: 'Learn Cloud & AI foundations',
      description: 'Study cloud computing parameters, deep learning models, serverless frameworks, and API settings using official guides.',
    },
    {
      title: 'Build secure, hands-on projects',
      description: 'Deploy real-world infrastructures with Infrastructure-as-Code (IaC), build ML algorithms, and configure microservices.',
    },
    {
      title: 'Collaborate in peer study cohorts',
      description: 'Coordinate developer projects, run code studies, and prepare for technical assessments.',
    },
    {
      title: 'Participate in peer learning sessions',
      description: 'Attend structured technical roundtables, hands-on lab sessions, and peer feedback meetings.',
    },
    {
      title: 'Share knowledge & findings',
      description: 'Deliver code reviews, explain architectures, and compile study files for peer reference.',
    },
    {
      title: 'Explore emerging technology',
      description: 'Stay updated with framework updates, serverless parameter optimizations, and secure engineering benchmarks.',
    }
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-16">
      {/* Editorial Intro */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-7 space-y-4">
          <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 font-display">Who We Are</span>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-brand-navy tracking-tight leading-tight">
            AWS Student Builder Group at Chandigarh University – UP
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-sans">
            AWS Student Builder Group at Chandigarh University – Uttar Pradesh is a student-led technology community focused on learning, experimentation, collaboration and project building across cloud computing, artificial intelligence, data, DevOps and emerging technologies.
          </p>
        </div>
        <div className="lg:col-span-5 bg-white border border-border-gray rounded p-6 sm:p-8 space-y-4">
          <h3 className="font-display font-bold text-slate-900 text-sm uppercase tracking-wider">Group Scope</h3>
          <p className="text-xs text-slate-500 font-sans leading-relaxed">
            Our student group acts as a focus circle inside the AWS Builder ecosystem. We facilitate technical competency through practical, self-paced learning and student workshops.
          </p>
        </div>
      </section>

      {/* Our Community Impact & Achievements */}
      <section className="space-y-8" aria-label="Our Community Impact and Achievements">
        <SectionHeader
          eyebrow={impact.eyebrow || 'COMMUNITY IMPACT'}
          title={impact.heading || 'Our Community Impact & Achievements'}
          subtitle={impact.subtitle || 'Verified community metrics distinguishing registrations from actual per-event attendance without counting repeat attendees as unique students.'}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {impactStats.map((stat, idx) => (
            <div
              key={idx}
              className={`bg-white border border-border-gray rounded-lg p-6 flex flex-col justify-between space-y-4 shadow-xs ${
                stat.accent === 'orange'
                  ? 'border-t-[3px] border-t-[#FF9900]'
                  : 'border-t-[3px] border-t-purple-600'
              }`}
            >
              <div className="space-y-2">
                <span
                  className={`text-[10px] font-bold uppercase tracking-[0.16em] font-display block ${
                    stat.accent === 'orange' ? 'text-[#C26D00]' : 'text-purple-700'
                  }`}
                >
                  {stat.tag}
                </span>
                <div className="font-display font-extrabold text-3xl sm:text-4xl text-brand-navy tracking-tight">
                  {stat.value}
                </div>
                <h3 className="font-display font-bold text-slate-900 text-sm leading-snug">
                  {stat.label}
                </h3>
              </div>
              <p className="text-xs text-slate-500 font-sans leading-relaxed pt-2 border-t border-slate-100">
                {stat.detail}
              </p>
            </div>
          ))}
        </div>

        {/* Compact Subsection: Student Recognition & Rewards */}
        <div
          className="relative rounded-lg border border-slate-800 p-6 sm:p-7 text-white overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, #070D1D 0%, #0D1634 55%, #1A133A 100%)',
          }}
        >
          <div
            className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#FF9900] via-purple-400/70 to-transparent"
            aria-hidden="true"
          />
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2.5">
                <span className="inline-block w-5 h-[2px] bg-[#FF9900]" aria-hidden="true" />
                <h3 className="font-display font-bold text-base sm:text-lg text-white tracking-tight">
                  {impact.recognitionHeading || 'Student Recognition & Rewards'}
                </h3>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-purple-200/80 font-display">
                Merit &amp; Participation
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
              {recognitionPoints.map((point, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-3 rounded-md border border-white/10 bg-white/[0.03] px-4 py-3.5"
                >
                  <span className="mt-0.5 inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-[#FF9900]/15 text-[11px] font-bold text-[#FF9900] font-display">
                    0{idx + 1}
                  </span>
                  <p className="text-xs sm:text-[13px] text-slate-200 leading-relaxed font-sans">
                    {point}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Action Directory */}
      <section className="space-y-10">
        <SectionHeader 
          eyebrow="ACTIVITIES"
          title="What Students Can Do" 
          subtitle="Explore the different technical activities coordinated by our student volunteers." 
        />
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {studentActions.map((action, idx) => (
            <div key={idx} className="tech-card-new rounded p-6 space-y-2 bg-white">
              <span className="text-aws-orange font-bold text-[10px] uppercase tracking-wide font-display">Activity 0{idx + 1}</span>
              <h3 className="font-display font-bold text-slate-900 text-sm">{action.title}</h3>
              <p className="text-xs text-slate-500 font-sans leading-relaxed">{action.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Principles */}
      <section className="space-y-10">
        <SectionHeader 
          eyebrow="VALUES"
          title="Our Operating Principles" 
          subtitle="The governing parameters for our study groups, technical reviews, and community channels." 
          center 
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
          {siteConfig.principles.map((pr, idx) => (
            <div 
              key={idx} 
              className="tech-card-new rounded p-6 border-t-[3px] border-t-aws-orange bg-white flex flex-col justify-between text-center"
            >
              <div>
                <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider font-display block mb-3">Principle 0{idx + 1}</span>
                <h4 className="font-display font-bold text-slate-900 text-xs mb-2">{pr.title}</h4>
              </div>
              <p className="text-[11px] text-slate-500 font-sans leading-relaxed mt-2">{pr.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
