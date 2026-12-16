'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  CONTRIBUTION_TYPES,
  ORGANIZATION_TYPES,
  PARTNERSHIP_CATEGORIES,
} from '@/types/collaboration';
import { SCD_2027_EVENT_INFO } from '@/lib/collaborationConfig';

interface CollaborationApplicationFormProps {
  initialContributions?: string[];
}

export default function CollaborationApplicationForm({
  initialContributions = [],
}: CollaborationApplicationFormProps) {
  const [companyName, setCompanyName] = useState('');
  const [organizationType, setOrganizationType] = useState<string>(ORGANIZATION_TYPES[0]);
  const [website, setWebsite] = useState('');
  const [industry, setIndustry] = useState('');
  const [officialEmail, setOfficialEmail] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [companyLinkedin, setCompanyLinkedin] = useState('');
  const [companyLogoFile, setCompanyLogoFile] = useState<File | null>(null);

  const [contactName, setContactName] = useState('');
  const [contactDesignation, setContactDesignation] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMobile, setContactMobile] = useState('');
  const [contactLinkedin, setContactLinkedin] = useState('');

  const [selectedContributions, setSelectedContributions] = useState<string[]>(() =>
    initialContributions.filter((c) => (CONTRIBUTION_TYPES as readonly string[]).includes(c))
  );
  const [proposedContributionDetails, setProposedContributionDetails] = useState('');
  const [estimatedValue, setEstimatedValue] = useState('');
  const [quantity, setQuantity] = useState('');
  const [productServiceDescription, setProductServiceDescription] = useState('');
  const [preferredDeliveryDate, setPreferredDeliveryDate] = useState('');
  const [additionalRequirements, setAdditionalRequirements] = useState('');

  const [interestedCategory, setInterestedCategory] = useState<string>(PARTNERSHIP_CATEGORIES[0]);
  const [brandingOpportunities, setBrandingOpportunities] = useState(false);
  const [productDemonstration, setProductDemonstration] = useState(false);
  const [exhibitionBooth, setExhibitionBooth] = useState(false);
  const [speakingMentorship, setSpeakingMentorship] = useState(false);
  const [recruitmentInteraction, setRecruitmentInteraction] = useState(false);
  const [additionalExpectations, setAdditionalExpectations] = useState('');

  const [companyProfileFile, setCompanyProfileFile] = useState<File | null>(null);
  const [sponsorshipProposalFile, setSponsorshipProposalFile] = useState<File | null>(null);
  const [productCatalogueFile, setProductCatalogueFile] = useState<File | null>(null);
  const [supportingDocFile, setSupportingDocFile] = useState<File | null>(null);

  const [additionalMessage, setAdditionalMessage] = useState('');
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedResult, setSubmittedResult] = useState<{
    referenceId: string;
    companyName: string;
    contributions: string[];
    acknowledgmentSent: boolean;
  } | null>(null);

  useEffect(() => {
    if (initialContributions.length > 0) {
      setSelectedContributions(
        initialContributions.filter((c) => (CONTRIBUTION_TYPES as readonly string[]).includes(c))
      );
    }
  }, [initialContributions]);

  const toggleContribution = (type: string) => {
    setSelectedContributions((prev) =>
      prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type]
    );
    if (errorMsg) setErrorMsg('');
  };

  const resetForm = () => {
    setCompanyName('');
    setWebsite('');
    setIndustry('');
    setOfficialEmail('');
    setContactNumber('');
    setCompanyLinkedin('');
    setCompanyLogoFile(null);
    setContactName('');
    setContactDesignation('');
    setContactEmail('');
    setContactMobile('');
    setContactLinkedin('');
    setSelectedContributions([]);
    setProposedContributionDetails('');
    setEstimatedValue('');
    setQuantity('');
    setProductServiceDescription('');
    setPreferredDeliveryDate('');
    setAdditionalRequirements('');
    setBrandingOpportunities(false);
    setProductDemonstration(false);
    setExhibitionBooth(false);
    setSpeakingMentorship(false);
    setRecruitmentInteraction(false);
    setAdditionalExpectations('');
    setCompanyProfileFile(null);
    setSponsorshipProposalFile(null);
    setProductCatalogueFile(null);
    setSupportingDocFile(null);
    setAdditionalMessage('');
    setConsent(false);
    setErrorMsg('');
    setSubmittedResult(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (companyName.trim().length < 2) {
      setErrorMsg('Please enter your Company / Organization Name.');
      return;
    }
    if (!officialEmail.trim() || !officialEmail.includes('@')) {
      setErrorMsg('Please enter a valid Official Organization Email address.');
      return;
    }
    if (contactName.trim().length < 2) {
      setErrorMsg('Please enter the Authorized Contact Person Full Name.');
      return;
    }
    if (!contactEmail.trim() || !contactEmail.includes('@')) {
      setErrorMsg('Please enter a valid Authorized Contact Email address.');
      return;
    }
    if (contactMobile.trim().length < 6 && contactNumber.trim().length < 6) {
      setErrorMsg('Please provide a contact phone or mobile number.');
      return;
    }
    if (selectedContributions.length === 0) {
      setErrorMsg('Please select at least one Contribution Type.');
      return;
    }
    if (!consent) {
      setErrorMsg('Please agree to the privacy notice and collaboration terms before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('companyName', companyName.trim());
      formData.append('organizationType', organizationType);
      formData.append('website', website.trim());
      formData.append('industry', industry.trim());
      formData.append('officialEmail', officialEmail.trim());
      formData.append('contactNumber', contactNumber.trim());
      formData.append('companyLinkedin', companyLinkedin.trim());
      if (companyLogoFile) formData.append('companyLogo', companyLogoFile);

      formData.append('contactName', contactName.trim());
      formData.append('contactDesignation', contactDesignation.trim());
      formData.append('contactEmail', contactEmail.trim());
      formData.append('contactMobile', contactMobile.trim());
      formData.append('contactLinkedin', contactLinkedin.trim());

      selectedContributions.forEach((c) => formData.append('contributionTypes', c));
      formData.append('proposedContributionDetails', proposedContributionDetails.trim());
      formData.append('estimatedValue', estimatedValue.trim());
      formData.append('quantity', quantity.trim());
      formData.append('productServiceDescription', productServiceDescription.trim());
      formData.append('preferredDeliveryDate', preferredDeliveryDate);
      formData.append('additionalRequirements', additionalRequirements.trim());

      formData.append('interestedCategory', interestedCategory);
      formData.append('brandingOpportunities', String(brandingOpportunities));
      formData.append('productDemonstration', String(productDemonstration));
      formData.append('exhibitionBooth', String(exhibitionBooth));
      formData.append('speakingMentorship', String(speakingMentorship));
      formData.append('recruitmentInteraction', String(recruitmentInteraction));
      formData.append('additionalExpectations', additionalExpectations.trim());

      if (companyProfileFile) formData.append('companyProfile', companyProfileFile);
      if (sponsorshipProposalFile) formData.append('sponsorshipProposal', sponsorshipProposalFile);
      if (productCatalogueFile) formData.append('productCatalogue', productCatalogueFile);
      if (supportingDocFile) formData.append('supportingDocuments', supportingDocFile);

      formData.append('additionalMessage', additionalMessage.trim());
      formData.append('consent', String(consent));
      formData.append('_hp', honeypot);

      const res = await fetch('/api/collaborate', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Submission failed. Please verify all details and try again.');
        setSubmitting(false);
        return;
      }

      setSubmittedResult({
        referenceId: data.referenceId,
        companyName: companyName.trim(),
        contributions: [...selectedContributions],
        acknowledgmentSent: !!data.emailNotificationStatus?.acknowledgmentSent,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setErrorMsg('Network error occurred while submitting your request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const labelCls =
    'block text-[11px] font-bold uppercase tracking-wider text-slate-700 font-display mb-1.5';
  const sectionHeadingCls =
    'font-display font-bold text-base text-brand-navy border-b border-slate-200 pb-2.5';
  const fileInputCls =
    'w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded file:border file:border-slate-300 file:bg-slate-50 file:text-brand-navy file:font-semibold hover:file:bg-slate-100 cursor-pointer';

  return (
    <div className="bg-[#F5F7FA] min-h-screen font-sans text-slate-900">
      {/* Focused Navy Header Band */}
      <section className="bg-brand-navy text-white border-b border-slate-800 py-10 sm:py-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <Link
            href="/sponsorship"
            className="inline-flex items-center text-xs font-semibold text-slate-300 hover:text-[#FF9900] transition-colors"
          >
            &larr; Back to Sponsorship
          </Link>

          <div className="space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#FF9900] block font-display">
              {SCD_2027_EVENT_INFO.eventName} &bull; {SCD_2027_EVENT_INFO.date} &bull;{' '}
              {SCD_2027_EVENT_INFO.institution}
            </span>
            <h1 className="font-display font-extrabold text-2xl sm:text-4xl tracking-tight text-white">
              Submit Collaboration Request
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Share your organization&apos;s proposed support details. There are no compulsory packages or fixed amounts—every contribution makes a difference.
            </p>
          </div>
        </div>
      </section>

      {/* Main Form Container */}
      <section className="py-10 sm:py-14">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          {submittedResult ? (
            <div className="rounded-lg bg-white border border-slate-200 border-t-4 border-t-emerald-600 p-8 sm:p-10 shadow-xs space-y-6">
              <div className="space-y-2">
                <span className="inline-block px-2.5 py-1 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold uppercase tracking-wider">
                  Request Submitted
                </span>
                <h2 className="font-display font-extrabold text-2xl text-brand-navy">
                  Thank You, {submittedResult.companyName}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Your collaboration inquiry has been recorded under the organizing committee portal for review.
                </p>
              </div>

              <div className="rounded-md bg-slate-50 border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 block">
                    Unique Reference ID
                  </span>
                  <span className="font-mono text-2xl font-extrabold text-brand-navy select-all">
                    {submittedResult.referenceId}
                  </span>
                </div>
                <div className="text-xs text-slate-600 space-y-1">
                  <p>
                    <strong>Status:</strong> New (Pending Review)
                  </p>
                  <p>
                    <strong>Confirmation Email:</strong>{' '}
                    {submittedResult.acknowledgmentSent
                      ? 'Dispatched to registered email'
                      : 'Queued & logged cleanly'}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  Selected Contributions
                </span>
                <div className="flex flex-wrap gap-2">
                  {submittedResult.contributions.map((c) => (
                    <span
                      key={c}
                      className="px-2.5 py-1 rounded bg-orange-50 border border-orange-200 text-xs font-semibold text-brand-navy"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex flex-wrap gap-3">
                <Link href="/sponsorship" className="btn-primary text-xs">
                  &larr; Back to Sponsorship Page
                </Link>
                <button type="button" onClick={resetForm} className="btn-secondary text-xs">
                  Submit Another Request
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="rounded-lg bg-white border border-slate-200 shadow-xs p-6 sm:p-10 space-y-9"
            >
              {/* Hidden Anti-Spam Honeypot */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="website_confirm">Leave blank</label>
                <input
                  id="website_confirm"
                  name="website_confirm"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              {/* 1. Organization Information */}
              <div className="space-y-5">
                <h2 className={sectionHeadingCls}>1. Organization Information</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className={labelCls}>Company Name *</label>
                    <input
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. Acme Cloud Systems"
                      className="form-input-field"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Organization Type</label>
                    <select
                      value={organizationType}
                      onChange={(e) => setOrganizationType(e.target.value)}
                      className="form-input-field"
                    >
                      {ORGANIZATION_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Website</label>
                    <input
                      type="url"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      placeholder="https://example.com"
                      className="form-input-field"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Industry</label>
                    <input
                      type="text"
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      placeholder="e.g. Cloud Computing, EdTech, SaaS"
                      className="form-input-field"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Official Email *</label>
                    <input
                      type="email"
                      required
                      value={officialEmail}
                      onChange={(e) => setOfficialEmail(e.target.value)}
                      placeholder="partnerships@company.com"
                      className="form-input-field"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Contact Number</label>
                    <input
                      type="tel"
                      value={contactNumber}
                      onChange={(e) => setContactNumber(e.target.value)}
                      placeholder="+91 98XXXXXXXX"
                      className="form-input-field"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Company LinkedIn</label>
                    <input
                      type="url"
                      value={companyLinkedin}
                      onChange={(e) => setCompanyLinkedin(e.target.value)}
                      placeholder="https://linkedin.com/company/..."
                      className="form-input-field"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Company Logo (PNG/JPG/WebP, max 2 MB)</label>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => setCompanyLogoFile(e.target.files?.[0] || null)}
                      className={fileInputCls}
                    />
                  </div>
                </div>
              </div>

              {/* 2. Authorized Contact */}
              <div className="space-y-5">
                <h2 className={sectionHeadingCls}>2. Authorized Contact</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className={labelCls}>Full Name *</label>
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Contact Person Name"
                      className="form-input-field"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Designation</label>
                    <input
                      type="text"
                      value={contactDesignation}
                      onChange={(e) => setContactDesignation(e.target.value)}
                      placeholder="e.g. Developer Advocate / Operations Lead"
                      className="form-input-field"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Email *</label>
                    <input
                      type="email"
                      required
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="name@company.com"
                      className="form-input-field"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Mobile *</label>
                    <input
                      type="tel"
                      required
                      value={contactMobile}
                      onChange={(e) => setContactMobile(e.target.value)}
                      placeholder="+91 98XXXXXXXX"
                      className="form-input-field"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelCls}>LinkedIn Profile</label>
                    <input
                      type="url"
                      value={contactLinkedin}
                      onChange={(e) => setContactLinkedin(e.target.value)}
                      placeholder="https://linkedin.com/in/..."
                      className="form-input-field"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Contribution Details */}
              <div className="space-y-5">
                <div>
                  <h2 className={sectionHeadingCls}>3. Contribution Details</h2>
                  <p className="text-xs text-slate-500 mt-1.5">
                    Select one or more contribution types. No fixed or minimum contribution amount is required.
                  </p>
                </div>

                <div>
                  <label className={labelCls}>Contribution Types (Multiple Selections Allowed) *</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mt-2">
                    {CONTRIBUTION_TYPES.map((type) => {
                      const checked = selectedContributions.includes(type);
                      return (
                        <label
                          key={type}
                          className={`flex items-center space-x-2.5 rounded border px-3 py-2 text-xs font-medium cursor-pointer transition-colors ${
                            checked
                              ? 'border-[#FF9900] bg-orange-50/70 text-brand-navy font-semibold'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleContribution(type)}
                            className="h-4 w-4 accent-[#FF9900]"
                          />
                          <span>{type}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Proposed Contribution Details</label>
                    <textarea
                      rows={3}
                      value={proposedContributionDetails}
                      onChange={(e) => setProposedContributionDetails(e.target.value)}
                      placeholder="Describe what your organization wishes to contribute..."
                      className="form-input-field"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Estimated Contribution Value (Optional)</label>
                    <input
                      type="text"
                      value={estimatedValue}
                      onChange={(e) => setEstimatedValue(e.target.value)}
                      placeholder="Optional (e.g. INR 15,000 / 250 units)"
                      className="form-input-field"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Quantity</label>
                    <input
                      type="text"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      placeholder="e.g. 250 T-shirts / 20 vouchers"
                      className="form-input-field"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Product / Service Description</label>
                    <textarea
                      rows={2}
                      value={productServiceDescription}
                      onChange={(e) => setProductServiceDescription(e.target.value)}
                      placeholder="Details about software licenses, cloud credits, prizes, refreshments, or materials..."
                      className="form-input-field"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Preferred Delivery Date</label>
                    <input
                      type="date"
                      value={preferredDeliveryDate}
                      onChange={(e) => setPreferredDeliveryDate(e.target.value)}
                      className="form-input-field"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Additional Requirements</label>
                    <input
                      type="text"
                      value={additionalRequirements}
                      onChange={(e) => setAdditionalRequirements(e.target.value)}
                      placeholder="Booth logistics, power, shipping notes"
                      className="form-input-field"
                    />
                  </div>
                </div>
              </div>

              {/* 4. Partnership Preferences */}
              <div className="space-y-5">
                <h2 className={sectionHeadingCls}>4. Partnership Preferences</h2>
                <div>
                  <label className={labelCls}>Interested Partnership Category</label>
                  <select
                    value={interestedCategory}
                    onChange={(e) => setInterestedCategory(e.target.value)}
                    className="form-input-field"
                  >
                    {PARTNERSHIP_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {[
                    { label: 'Branding Opportunities', val: brandingOpportunities, set: setBrandingOpportunities },
                    { label: 'Product Demonstration', val: productDemonstration, set: setProductDemonstration },
                    { label: 'Exhibition Booth', val: exhibitionBooth, set: setExhibitionBooth },
                    { label: 'Speaking / Mentorship', val: speakingMentorship, set: setSpeakingMentorship },
                    { label: 'Recruitment / Internship Interaction', val: recruitmentInteraction, set: setRecruitmentInteraction },
                  ].map((pref) => (
                    <label
                      key={pref.label}
                      className={`flex items-center space-x-2.5 rounded border px-3 py-2 text-xs font-medium cursor-pointer ${
                        pref.val
                          ? 'border-brand-navy bg-slate-100 text-brand-navy font-semibold'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={pref.val}
                        onChange={(e) => pref.set(e.target.checked)}
                        className="h-4 w-4 accent-[#FF9900]"
                      />
                      <span>{pref.label}</span>
                    </label>
                  ))}
                </div>

                <div>
                  <label className={labelCls}>Additional Expectations</label>
                  <textarea
                    rows={2}
                    value={additionalExpectations}
                    onChange={(e) => setAdditionalExpectations(e.target.value)}
                    placeholder="Specific expectations or engagement notes..."
                    className="form-input-field"
                  />
                </div>
              </div>

              {/* 5. Documents */}
              <div className="space-y-5">
                <div>
                  <h2 className={sectionHeadingCls}>5. Supporting Documents (Optional)</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Your documents will remain confidential and accessible only to our authorized collaboration team for verification. Accepted formats: PDF, DOCX, PPTX, PNG, JPG, WebP (Max 5 MB per file, 15 MB total).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className={labelCls}>Company Profile</label>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.ppt,.pptx,image/png,image/jpeg,image/webp"
                      onChange={(e) => setCompanyProfileFile(e.target.files?.[0] || null)}
                      className={fileInputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Sponsorship Proposal</label>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.ppt,.pptx,image/png,image/jpeg,image/webp"
                      onChange={(e) => setSponsorshipProposalFile(e.target.files?.[0] || null)}
                      className={fileInputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Product Catalogue</label>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.ppt,.pptx,image/png,image/jpeg,image/webp"
                      onChange={(e) => setProductCatalogueFile(e.target.files?.[0] || null)}
                      className={fileInputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Supporting Documents</label>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.ppt,.pptx,image/png,image/jpeg,image/webp"
                      onChange={(e) => setSupportingDocFile(e.target.files?.[0] || null)}
                      className={fileInputCls}
                    />
                  </div>
                </div>
              </div>

              {/* 6. Additional Message & Consent */}
              <div className="space-y-5">
                <h2 className={sectionHeadingCls}>6. Additional Message &amp; Consent</h2>
                <div>
                  <label className={labelCls}>
                    Tell us more about your organization and how you would like to support AWS Student Community Day 2027.
                  </label>
                  <textarea
                    rows={4}
                    value={additionalMessage}
                    onChange={(e) => setAdditionalMessage(e.target.value)}
                    placeholder="Tell us more about your organization and how you would like to support AWS Student Community Day 2027."
                    className="form-input-field"
                  />
                </div>

                <div className="rounded-md bg-slate-50 border border-slate-200 p-4 space-y-2">
                  <label className="flex items-start space-x-3 cursor-pointer text-xs text-slate-700 leading-relaxed">
                    <input
                      type="checkbox"
                      required
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[#FF9900] flex-shrink-0"
                    />
                    <span>
                      I confirm the submitted information is accurate and consent to the{' '}
                      <strong>AWS Student Builder Group (CU-UP)</strong> reviewing this inquiry and contacting our organization regarding AWS Student Community Day 2027. Private documents and contact details are accessible only to authorized administrators.
                    </span>
                  </label>
                  <p className="text-[11px] text-slate-500 pl-7">
                    Review our{' '}
                    <Link href="/privacy" className="text-brand-navy underline font-semibold">
                      Privacy Policy
                    </Link>{' '}
                    and{' '}
                    <Link href="/transparency" className="text-brand-navy underline font-semibold">
                      Transparency Standards
                    </Link>
                    .
                  </p>
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
                >
                  {errorMsg}
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200">
                <Link
                  href="/sponsorship"
                  className="text-xs font-semibold text-slate-600 hover:text-brand-navy"
                >
                  &larr; Back to Sponsorship
                </Link>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary py-3 px-7 text-sm disabled:opacity-60"
                >
                  {submitting ? 'Submitting...' : 'Submit Collaboration Request'}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
