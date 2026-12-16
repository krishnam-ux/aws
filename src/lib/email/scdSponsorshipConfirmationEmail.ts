export interface ScdSponsorshipConfirmationVars {
  contactName: string;
  organizationName: string;
  referenceId: string;
  eventName: string;
  eventDate: string;
  attendance: string;
  eventFormat: string;
  websiteUrl: string;
  contactEmail?: string;
  assetBaseUrl?: string;
}

export const SCD_CONFIRMATION_EMAIL_SUBJECT =
  'Collaboration Request Received – AWS Student Community Day 2027';

export function escapeEmailHtml(value: string): string {
  return (value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHttpUrl(url: string, fallback: string): string {
  const trimmed = (url || '').trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

function getSafeAssetBaseUrl(assetBaseUrl?: string): string {
  const candidate = (
    assetBaseUrl ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    'https://www.awssbgcuup.tech'
  )
    .trim()
    .replace(/\/$/, '');

  // Email clients require publicly reachable HTTPS URLs (never localhost/http in email images)
  if (candidate.startsWith('https://')) {
    return candidate;
  }
  return 'https://www.awssbgcuup.tech';
}

export function renderScdSponsorshipConfirmationEmailHtml(
  vars: ScdSponsorshipConfirmationVars
): string {
  const safeContactName = escapeEmailHtml(vars.contactName || 'Partner');
  const safeOrganizationName = escapeEmailHtml(vars.organizationName || 'Your Organization');
  const safeReferenceId = escapeEmailHtml(vars.referenceId);
  const safeEventName = escapeEmailHtml(vars.eventName || 'AWS Student Community Day 2027');
  const safeEventDate = escapeEmailHtml(vars.eventDate || 'March 2027');
  const safeAttendance = escapeEmailHtml(vars.attendance || '200–300 Students');
  const safeEventFormat = escapeEmailHtml(vars.eventFormat || 'Offline (On-Campus)');

  const safeWebsiteUrl = escapeEmailHtml(
    sanitizeHttpUrl(vars.websiteUrl, 'https://www.awssbgcuup.tech/sponsorship')
  );
  const sponsorshipContactEmail = (
    vars.contactEmail ||
    process.env.SPONSORSHIP_CONTACT_EMAIL ||
    'awssbgchandigarhuniversity@gmail.com'
  ).trim();
  const safeSponsorshipContactEmail = escapeEmailHtml(sponsorshipContactEmail);

  const assetBase = getSafeAssetBaseUrl(vars.assetBaseUrl);
  const awsLogoUrl = escapeEmailHtml(`${assetBase}/aws-logo.png`);
  const cuLogoUrl = escapeEmailHtml(`${assetBase}/chandigarh-university-logo.jpg`);
  const heroBgUrl = escapeEmailHtml(`${assetBase}/cu-campus-hero-dark.png`);

  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>${escapeEmailHtml(SCD_CONFIRMATION_EMAIL_SUBJECT)}</title>
  <!--[if mso]>
  <noscript>
    <xml>
      <o:OfficeDocumentSettings>
        <o:PixelsPerInch>96</o:PixelsPerInch>
      </o:OfficeDocumentSettings>
    </xml>
  </noscript>
  <![endif]-->
  <style type="text/css">
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      width: 100% !important;
      background-color: #EEF2F6 !important;
      -webkit-text-size-adjust: 100%;
      -ms-text-size-adjust: 100%;
    }
    table, td {
      mso-table-lspace: 0pt;
      mso-table-rspace: 0pt;
      border-collapse: collapse;
    }
    img {
      -ms-interpolation-mode: bicubic;
      border: 0;
      outline: none;
      text-decoration: none;
      display: block;
    }
    a {
      text-decoration: none;
    }
    @media screen and (max-width: 620px) {
      .email-container {
        width: 100% !important;
        max-width: 100% !important;
      }
      .fluid-padding {
        padding-left: 16px !important;
        padding-right: 16px !important;
      }
      .header-cell {
        display: block !important;
        width: 100% !important;
        text-align: left !important;
        padding-top: 6px !important;
        padding-bottom: 6px !important;
      }
      .header-right-align {
        text-align: left !important;
        padding-top: 8px !important;
      }
      .header-brand-right {
        float: none !important;
        margin-left: 0 !important;
      }
      .mobile-no-border {
        border-left: none !important;
        padding-left: 0 !important;
      }
      .hero-title {
        font-size: 24px !important;
        line-height: 30px !important;
      }
      .two-col-cell {
        display: block !important;
        width: 100% !important;
        padding-left: 0 !important;
        padding-right: 0 !important;
      }
      .two-col-spacer {
        padding-bottom: 18px !important;
      }
      .cta-btn {
        display: block !important;
        width: 100% !important;
        box-sizing: border-box !important;
        text-align: center !important;
      }
      .footer-cell {
        display: block !important;
        width: 100% !important;
        text-align: left !important;
        padding-top: 6px !important;
        padding-bottom: 6px !important;
        border-left: none !important;
        padding-left: 0 !important;
      }
      .footer-social-cell {
        text-align: left !important;
        padding-top: 10px !important;
      }
    }
  </style>
</head>
<body style="margin:0; padding:0; background-color:#EEF2F6; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <!-- Hidden Preheader -->
  <div style="display:none; max-height:0; overflow:hidden; font-size:1px; line-height:1px; color:#EEF2F6; opacity:0;">
    Your collaboration request (${safeReferenceId}) for ${safeEventName} has been received.
  </div>

  <!-- Outer Wrapper -->
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#EEF2F6;">
    <tr>
      <td align="center" style="padding:20px 10px;">
        <!-- Main Container (max 600px) -->
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600" class="email-container" style="width:100%; max-width:600px; background-color:#FFFFFF; border:1px solid #DCE3EC; border-radius:8px; overflow:hidden;">

          <!-- 1. WHITE BRAND HEADER -->
          <tr>
            <td class="fluid-padding" style="background-color:#FFFFFF; padding:14px 24px; border-bottom:1px solid #E5E7EB;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <!-- Left Brand: AWS + AWS Student Builder Group -->
                  <td class="header-cell" valign="middle" align="left" style="width:55%;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td valign="middle" style="padding-right:10px;">
                          <img src="${awsLogoUrl}" alt="AWS" width="44" style="width:44px; height:auto; max-width:44px;" />
                        </td>
                        <td valign="middle" style="border-left:1px solid #CBD5E1; padding-left:10px;">
                          <div style="font-size:13px; font-weight:700; line-height:16px; color:#111827;">AWS Student</div>
                          <div style="font-size:13px; font-weight:700; line-height:16px; color:#111827;">Builder Group</div>
                          <div style="font-size:10px; line-height:13px; color:#4B5563; margin-top:2px;">Chandigarh University – Uttar Pradesh</div>
                        </td>
                      </tr>
                    </table>
                  </td>

                  <!-- Right Brand: Chandigarh University UP -->
                  <td class="header-cell header-right-align" valign="middle" align="right" style="width:45%;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="right" class="header-brand-right">
                      <tr>
                        <td class="mobile-no-border" valign="middle" style="border-left:1px solid #CBD5E1; padding-left:10px; padding-right:8px;">
                          <img src="${cuLogoUrl}" alt="Chandigarh University Uttar Pradesh" width="32" style="width:32px; height:auto; border-radius:3px;" />
                        </td>
                        <td valign="middle" align="left">
                          <div style="font-size:11px; font-weight:800; line-height:12px; letter-spacing:0.2px; color:#C81E1E;">CHANDIGARH</div>
                          <div style="font-size:11px; font-weight:800; line-height:12px; letter-spacing:0.2px; color:#111827;">UNIVERSITY</div>
                          <div style="font-size:9px; font-weight:600; line-height:12px; letter-spacing:0.4px; color:#334155;">UTTAR PRADESH</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- 2. DARK NAVY & PURPLE GRADIENT HERO BANNER -->
          <tr>
            <td style="background-color:#131347; background-image:linear-gradient(100deg, rgba(11,16,52,0.96) 0%, rgba(28,22,86,0.92) 48%, rgba(72,27,122,0.82) 100%), url('${heroBgUrl}'); background-size:cover; background-position:right center; background-repeat:no-repeat; border-bottom:4px solid #FF9900;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td class="fluid-padding" style="padding:26px 26px 24px 26px;">
                    <!-- Pill Badge -->
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:14px;">
                      <tr>
                        <td style="background-color:#FF9900; border-radius:999px; padding:5px 14px;">
                          <span style="font-size:12px; font-weight:700; color:#0F172A; letter-spacing:0.2px;">&#10003;&nbsp; Collaboration Request Received</span>
                        </td>
                      </tr>
                    </table>

                    <!-- Hero Heading -->
                    <h1 class="hero-title" style="margin:0; font-size:28px; line-height:34px; font-weight:800; color:#FFFFFF; letter-spacing:-0.3px;">
                      AWS Student<br />
                      Community Day <span style="color:#FF9900;">2027</span>
                    </h1>

                    <!-- Orange Underline Bar -->
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:12px 0 12px 0;">
                      <tr>
                        <td width="38" height="3" style="background-color:#FF9900; font-size:1px; line-height:1px; border-radius:2px;">&nbsp;</td>
                      </tr>
                    </table>

                    <!-- Subtitle -->
                    <p style="margin:0; font-size:14px; line-height:20px; color:#E2E8F0; max-width:390px;">
                      Thank you for your interest in supporting our student community event.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- 3. MAIN WHITE EMAIL BODY -->
          <tr>
            <td class="fluid-padding" style="background-color:#FFFFFF; padding:26px 26px 22px 26px; color:#1E293B;">

              <!-- Greeting & Intro -->
              <p style="margin:0 0 12px 0; font-size:16px; line-height:24px; font-weight:700; color:#0F172A;">
                Dear ${safeContactName},
              </p>

              <p style="margin:0 0 12px 0; font-size:14px; line-height:22px; color:#1E293B;">
                Thank you for submitting your collaboration request for <strong>${safeEventName}</strong>, organized by <strong>AWS Student Builder Group, Chandigarh University – Uttar Pradesh</strong>.
              </p>

              <p style="margin:0 0 18px 0; font-size:14px; line-height:22px; color:#334155;">
                Our team will review your organization's submitted information and contribution proposal. We will contact you regarding further discussions and possible collaboration.
              </p>

              <!-- ORANGE CONFIRMATION NOTIFICATION BOX -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#FFF7ED; border:1px solid #FDBA74; border-radius:8px; margin-bottom:22px;">
                <tr>
                  <td style="padding:14px 16px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                      <tr>
                        <td valign="middle" width="44" style="padding-right:12px;">
                          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="38" height="38" style="background-color:#FF9900; border-radius:8px;">
                            <tr>
                              <td align="center" valign="middle" style="font-size:18px; font-weight:800; color:#FFFFFF; line-height:38px;">
                                &#10003;
                              </td>
                            </tr>
                          </table>
                        </td>
                        <td valign="middle">
                          <div style="font-size:15px; font-weight:700; line-height:20px; color:#0F172A; margin-bottom:2px;">
                            Your request has been successfully received.
                          </div>
                          <div style="font-size:13px; line-height:19px; color:#334155;">
                            Our team will review the details and get in touch with you soon to discuss the next steps.
                          </div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- TWO-COLUMN SECTION: REFERENCE ID PANEL + WHAT HAPPENS NEXT -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-bottom:24px;">
                <tr>
                  <!-- Left Panel: Purple Reference Details -->
                  <td class="two-col-cell two-col-spacer" valign="top" width="56%" style="padding-right:10px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#F5F3FF; border:1px solid #E9D5FF; border-left:4px solid #4C1D95; border-radius:8px;">
                      <tr>
                        <td style="padding:14px 14px 13px 14px;">
                          <!-- Reference ID Header Row -->
                          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-bottom:1px solid #E9D5FF; margin-bottom:10px;">
                            <tr>
                              <td valign="middle" style="font-size:12px; font-weight:700; color:#1E293B; padding-bottom:10px; white-space:nowrap;">
                                Your Reference ID
                              </td>
                              <td valign="middle" align="right" style="padding-bottom:10px; padding-left:6px; white-space:nowrap;">
                                <span style="display:inline-block; background-color:#EDE9FE; border:1px solid #7C3AED; border-radius:6px; padding:4px 8px; font-family:'Courier New', Courier, monospace; font-size:12px; font-weight:800; color:#4C1D95; letter-spacing:0.2px; white-space:nowrap;">
                                  ${safeReferenceId}
                                </span>
                              </td>
                            </tr>
                          </table>

                          <!-- Details Table -->
                          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="font-size:12px; line-height:18px;">
                            <tr>
                              <td valign="top" style="padding:4px 6px 4px 0; color:#5B21B6; font-weight:700; white-space:nowrap; width:44%;">Organization</td>
                              <td valign="top" style="padding:4px 0; color:#0F172A; font-weight:700;">${safeOrganizationName}</td>
                            </tr>
                            <tr>
                              <td valign="top" style="padding:4px 6px 4px 0; color:#5B21B6; font-weight:700; white-space:nowrap;">Event</td>
                              <td valign="top" style="padding:4px 0; color:#1E293B; font-weight:600;">${safeEventName}</td>
                            </tr>
                            <tr>
                              <td valign="top" style="padding:4px 6px 4px 0; color:#5B21B6; font-weight:700; white-space:nowrap;">Event Date</td>
                              <td valign="top" style="padding:4px 0; color:#1E293B; font-weight:600;">${safeEventDate}</td>
                            </tr>
                            <tr>
                              <td valign="top" style="padding:4px 6px 4px 0; color:#5B21B6; font-weight:700; white-space:nowrap;">Expected Attendance</td>
                              <td valign="top" style="padding:4px 0; color:#1E293B; font-weight:600;">${safeAttendance}</td>
                            </tr>
                            <tr>
                              <td valign="top" style="padding:4px 6px 2px 0; color:#5B21B6; font-weight:700; white-space:nowrap;">Format</td>
                              <td valign="top" style="padding:4px 0 2px 0; color:#1E293B; font-weight:600;">${safeEventFormat}</td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>

                  <!-- Right Panel: What Happens Next? -->
                  <td class="two-col-cell" valign="top" width="44%" style="padding-left:10px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                      <tr>
                        <td style="padding-bottom:12px;">
                          <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                            <tr>
                              <td valign="middle" width="22" style="padding-right:8px;">
                                <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="22">
                                  <tr>
                                    <td height="3" style="background-color:#FF9900; font-size:1px; line-height:1px; border-radius:2px;">&nbsp;</td>
                                  </tr>
                                </table>
                              </td>
                              <td valign="middle" style="font-size:15px; font-weight:800; color:#0F172A;">
                                What Happens Next?
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>

                      <!-- Step 1: Review -->
                      <tr>
                        <td style="padding-bottom:12px;">
                          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                            <tr>
                              <td valign="top" width="32" style="padding-right:10px;">
                                <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="28" height="28" style="background-color:#EDE9FE; border-radius:50%;">
                                  <tr>
                                    <td align="center" valign="middle" style="font-size:12px; font-weight:800; color:#5B21B6; line-height:28px;">1</td>
                                  </tr>
                                </table>
                              </td>
                              <td valign="top">
                                <div style="font-size:13px; font-weight:700; color:#0F172A; line-height:17px;">Review</div>
                                <div style="font-size:12px; color:#475569; line-height:17px;">Our team will review your submission.</div>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>

                      <!-- Step 2: Discussion -->
                      <tr>
                        <td style="padding-bottom:12px;">
                          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                            <tr>
                              <td valign="top" width="32" style="padding-right:10px;">
                                <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="28" height="28" style="background-color:#EDE9FE; border-radius:50%;">
                                  <tr>
                                    <td align="center" valign="middle" style="font-size:12px; font-weight:800; color:#5B21B6; line-height:28px;">2</td>
                                  </tr>
                                </table>
                              </td>
                              <td valign="top">
                                <div style="font-size:13px; font-weight:700; color:#0F172A; line-height:17px;">Discussion</div>
                                <div style="font-size:12px; color:#475569; line-height:17px;">We will contact you for further details.</div>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>

                      <!-- Step 3: Collaboration -->
                      <tr>
                        <td>
                          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                            <tr>
                              <td valign="top" width="32" style="padding-right:10px;">
                                <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="28" height="28" style="background-color:#EDE9FE; border-radius:50%;">
                                  <tr>
                                    <td align="center" valign="middle" style="font-size:12px; font-weight:800; color:#5B21B6; line-height:28px;">3</td>
                                  </tr>
                                </table>
                              </td>
                              <td valign="top">
                                <div style="font-size:13px; font-weight:700; color:#0F172A; line-height:17px;">Collaboration</div>
                                <div style="font-size:12px; color:#475569; line-height:17px;">We will discuss the proposed contribution and next steps.</div>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- PURPLE CTA BUTTON -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-bottom:18px;">
                <tr>
                  <td align="center">
                    <!--[if mso]>
                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${safeWebsiteUrl}" style="height:44px;v-text-anchor:middle;width:230px;" arcsize="50%" strokecolor="#4C1D95" fillcolor="#4C1D95">
                      <w:anchorlock/>
                      <center style="color:#ffffff;font-family:Segoe UI, Arial, sans-serif;font-size:14px;font-weight:bold;">View Event Details &rarr;</center>
                    </v:roundrect>
                    <![endif]-->
                    <!--[if !mso]><!-->
                    <a href="${safeWebsiteUrl}" target="_blank" rel="noopener noreferrer" class="cta-btn" style="display:inline-block; background-color:#4C1D95; background-image:linear-gradient(90deg, #4C1D95 0%, #6D28D9 100%); color:#FFFFFF; font-size:14px; font-weight:700; line-height:20px; padding:12px 28px; border-radius:999px; text-decoration:none; letter-spacing:0.2px;">
                      View Event Details &nbsp;&rarr;
                    </a>
                    <!--<![endif]-->
                  </td>
                </tr>
              </table>

              <!-- Closing Line -->
              <p style="margin:0 0 22px 0; font-size:13px; line-height:20px; color:#1E293B; text-align:center;">
                We truly appreciate your support in empowering student learning, innovation and real-world skill development.
              </p>

              <!-- Signature Block -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td style="padding-bottom:18px;">
                    <div style="font-size:13px; line-height:19px; color:#1E293B; font-weight:600;">Regards,</div>
                    <div style="font-size:14px; line-height:20px; color:#4C1D95; font-weight:800; margin-top:2px;">AWS Student Builder Group</div>
                    <div style="font-size:13px; line-height:19px; color:#334155;">Chandigarh University – Uttar Pradesh</div>
                  </td>
                </tr>
              </table>

              <!-- 4. FOOTER CONTACT & SOCIAL STRIP -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-top:1px solid #CBD5E1;">
                <tr>
                  <td style="padding-top:14px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                      <tr>
                        <td class="footer-cell" valign="middle" style="font-size:12px; color:#1E293B; padding-right:10px;">
                          <a href="mailto:${safeSponsorshipContactEmail}" style="color:#1E293B; text-decoration:none;">
                            <span style="color:#5B21B6; font-weight:700;">&#9993;</span>&nbsp; ${safeSponsorshipContactEmail}
                          </a>
                        </td>
                        <td class="footer-cell" valign="middle" style="border-left:1px solid #CBD5E1; padding-left:10px; padding-right:10px; font-size:12px; color:#1E293B;">
                          <a href="https://www.awssbgcuup.tech/" target="_blank" rel="noopener noreferrer" style="color:#1E293B; text-decoration:none;">
                            <span style="color:#5B21B6; font-weight:700;">&#127760;</span>&nbsp; www.awssbgcuup.tech
                          </a>
                        </td>
                        <td class="footer-cell footer-social-cell" valign="middle" align="right" style="border-left:1px solid #CBD5E1; padding-left:10px; white-space:nowrap;">
                          <a href="https://www.linkedin.com/company/aws-sbg-cu/" target="_blank" rel="noopener noreferrer" title="LinkedIn" aria-label="LinkedIn" style="display:inline-block; width:26px; height:26px; line-height:26px; text-align:center; background-color:#5B21B6; color:#FFFFFF; border-radius:50%; font-size:11px; font-weight:800; margin-left:4px;">in</a>
                          <a href="https://www.instagram.com/awssbgcu/" target="_blank" rel="noopener noreferrer" title="Instagram" aria-label="Instagram" style="display:inline-block; width:26px; height:26px; line-height:26px; text-align:center; background-color:#5B21B6; color:#FFFFFF; border-radius:50%; font-size:10px; font-weight:800; margin-left:4px;">IG</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

            </td>
          </tr>

          <!-- Subtle Bottom Legal Note -->
          <tr>
            <td style="background-color:#F8FAFC; padding:12px 24px; border-top:1px solid #E2E8F0; text-align:center; font-size:11px; line-height:16px; color:#64748B;">
              &copy; 2027 AWS Student Builder Group, Chandigarh University – Uttar Pradesh. All rights reserved.
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function renderScdSponsorshipConfirmationEmailText(
  vars: ScdSponsorshipConfirmationVars
): string {
  const sponsorshipContactEmail = (
    vars.contactEmail ||
    process.env.SPONSORSHIP_CONTACT_EMAIL ||
    'awssbgchandigarhuniversity@gmail.com'
  ).trim();
  const websiteUrl = sanitizeHttpUrl(
    vars.websiteUrl,
    'https://www.awssbgcuup.tech/sponsorship'
  );

  return [
    SCD_CONFIRMATION_EMAIL_SUBJECT,
    '====================================================================',
    '',
    `Dear ${vars.contactName || 'Partner'},`,
    '',
    `Thank you for submitting your collaboration request for ${vars.eventName || 'AWS Student Community Day 2027'}, organized by AWS Student Builder Group, Chandigarh University – Uttar Pradesh.`,
    '',
    'Your request has been successfully received.',
    '',
    "Our team will review your organization's submitted information and contribution proposal. We will contact you regarding further discussions and possible collaboration.",
    '',
    'REFERENCE DETAILS',
    `Reference ID: ${vars.referenceId}`,
    `Organization: ${vars.organizationName}`,
    `Event: ${vars.eventName || 'AWS Student Community Day 2027'}`,
    `Event Date: ${vars.eventDate || 'March 2027'}`,
    `Expected Attendance: ${vars.attendance || '200–300 Students'}`,
    `Format: ${vars.eventFormat || 'Offline (On-Campus)'}`,
    '',
    'WHAT HAPPENS NEXT?',
    '1. Review - Our team will review your submission.',
    '2. Discussion - We will contact you for further details.',
    '3. Collaboration - We will discuss the proposed contribution and next steps.',
    '',
    `View Event Details: ${websiteUrl}`,
    '',
    'We truly appreciate your support in empowering student learning, innovation and real-world skill development.',
    '',
    'Regards,',
    'AWS Student Builder Group',
    'Chandigarh University – Uttar Pradesh',
    `Email: ${sponsorshipContactEmail}`,
    'Website: https://www.awssbgcuup.tech/',
  ].join('\n');
}
