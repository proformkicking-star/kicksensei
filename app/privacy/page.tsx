export default function Privacy() {
  const s = {
    wrap: { maxWidth: 720, margin: '0 auto', padding: '48px 24px', fontFamily: 'var(--font-body)', color: 'var(--text)', background: 'var(--bg)', minHeight: '100vh' },
    back: { fontSize: 13, color: 'var(--primary-alt)', textDecoration: 'none', display: 'inline-block', marginBottom: 32 } as React.CSSProperties,
    h1: { fontFamily: 'var(--font-display)', fontSize: 40, fontWeight: 900, lineHeight: 1.05, marginBottom: 8 },
    date: { fontSize: 13, color: 'var(--text-tertiary)', marginBottom: 40 },
    section: { marginBottom: 36 },
    h2: { fontSize: 14, fontWeight: 700, marginBottom: 12, color: 'var(--gold)', textTransform: 'uppercase' as const, letterSpacing: 2.5 },
    h3: { fontSize: 15, fontWeight: 600, marginBottom: 8, color: 'var(--text)' },
    p: { fontSize: 15, lineHeight: 1.75, color: 'var(--text-secondary)', marginBottom: 12 },
    ul: { fontSize: 15, lineHeight: 1.75, color: 'var(--text-secondary)', paddingLeft: 24, marginTop: 8, marginBottom: 12 },
    li: { marginBottom: 6 },
    link: { color: 'var(--primary-alt)' },
    box: { background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 8, padding: '16px 20px', fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.7 },
    table: { width: '100%', borderCollapse: 'collapse' as const, fontSize: 14, marginTop: 12 },
    th: { textAlign: 'left' as const, padding: '10px 12px', background: 'var(--surface-2)', fontWeight: 600, borderBottom: '1px solid rgba(255,255,255,0.14)' },
    td: { padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.08)', verticalAlign: 'top' as const, color: 'var(--text-secondary)' },
  }

  return (
    <div style={s.wrap}>
      <a href="/login" style={s.back}>← Back to login</a>
      <h1 style={s.h1}>Privacy Policy</h1>
      <p style={s.date}>Last updated: December 27, 2026</p>

      <div style={s.box}>
        <strong>Summary:</strong> ProForm AI Lab collects your email, performance data, and optional video uploads to power kicking analysis. We use Supabase, Stripe, Anthropic, and Vercel. We do not sell your data. You can delete your account anytime. Specific rights for California residents (CCPA) and EU/UK residents (GDPR) are described below.
      </div>
      <br />

      <section style={s.section}>
        <h2 style={s.h2}>1. Who We Are</h2>
        <p style={s.p}>
          ProForm AI Lab ("we," "us," or "our") operates the ProForm AI Lab mobile and web application — a football kicking analytics platform that uses AI to analyze technique, track progress, and support recruiting for athletes and coaches.
        </p>
        <p style={s.p}>
          For privacy inquiries, contact us at: <a href="mailto:support@proformailab.app" style={s.link}>support@proformailab.app</a>
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>2. Information We Collect</h2>

        <h3 style={s.h3}>2a. Information You Provide Directly</h3>
        <ul style={s.ul}>
          <li style={s.li}><strong>Account information:</strong> Email address and password (stored encrypted by Supabase), or third-party authentication tokens (e.g., Google OAuth)</li>
          <li style={s.li}><strong>Profile information:</strong> Display name, position (kicker, punter, etc.), school or team, and any other details you choose to add</li>
          <li style={s.li}><strong>Kick data:</strong> Kick type, technique scores, notes and the videos you upload. If you choose to add them, whether a kick was made or missed and its distance: these are optional, shown on your recruiting profile, and never used in your scores or coaching feedback. New kicks no longer collect hang time; kicks you logged earlier may still have it stored.</li>
          <li style={s.li}><strong>Videos and images:</strong> Video uploads you submit for AI analysis (Pro plan)</li>
          <li style={s.li}><strong>Referral information:</strong> Your personal invite code and, if you joined through a teammate&rsquo;s invite, who invited you (see section 4e)</li>
          <li style={s.li}><strong>Communications:</strong> Messages you send us via email or in-app support</li>
          <li style={s.li}><strong>Payment information:</strong> Billing details handled by Stripe — we do not store your full card number on our servers</li>
        </ul>

        <h3 style={s.h3}>2b. Information Collected Automatically</h3>
        <ul style={s.ul}>
          <li style={s.li}><strong>Usage data:</strong> Pages viewed, features used, analyses requested, timestamps, and interaction patterns</li>
          <li style={s.li}><strong>Device and technical data:</strong> Device type, operating system, browser type and version, app version, and IP address</li>
          <li style={s.li}><strong>Log data:</strong> Server logs generated when you access the Service, including error logs and performance metrics</li>
          <li style={s.li}><strong>Session data:</strong> Authentication tokens and session identifiers managed by Supabase</li>
        </ul>

        <h3 style={s.h3}>2c. Information From Third Parties</h3>
        <ul style={s.ul}>
          <li style={s.li}><strong>Google (if you sign in with Google):</strong> Your Google account email and profile name as provided by Google's OAuth service</li>
          <li style={s.li}><strong>Stripe:</strong> Subscription status, billing cycle, and payment confirmation (not your full card details)</li>
        </ul>

        <h3 style={s.h3}>2d. Information We Do Not Collect</h3>
        <p style={s.p}>
          We do not collect Social Security numbers, government ID numbers, or sensitive health information. We do not use third-party advertising trackers or sell advertising on the platform.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>3. How We Use Your Information</h2>
        <table style={s.table}>
          <thead>
            <tr>
              <th style={s.th}>Purpose</th>
              <th style={s.th}>Data Used</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={s.td}>Provide and operate the Service (analysis, progress tracking, AI Coach Chat)</td>
              <td style={s.td}>Account info, kick data, videos, usage data</td>
            </tr>
            <tr>
              <td style={s.td}>Process payments and manage subscriptions</td>
              <td style={s.td}>Email, Stripe payment data</td>
            </tr>
            <tr>
              <td style={s.td}>Authenticate your identity and secure your account</td>
              <td style={s.td}>Email, password hash, session tokens, IP address</td>
            </tr>
            <tr>
              <td style={s.td}>Power recruiting profiles (opt-in feature)</td>
              <td style={s.td}>Username, performance stats, recruiting assessment</td>
            </tr>
            <tr>
              <td style={s.td}>Send transactional emails (account confirmation, password reset, billing)</td>
              <td style={s.td}>Email address</td>
            </tr>
            <tr>
              <td style={s.td}>Improve and develop the Service (analyze usage patterns, fix bugs)</td>
              <td style={s.td}>Aggregated and anonymized usage data</td>
            </tr>
            <tr>
              <td style={s.td}>Enforce our Terms of Service and protect against fraud or abuse</td>
              <td style={s.td}>Account info, usage data, IP address</td>
            </tr>
            <tr>
              <td style={s.td}>Comply with legal obligations</td>
              <td style={s.td}>As required by applicable law</td>
            </tr>
          </tbody>
        </table>
        <p style={{ ...s.p, marginTop: 16 }}>
          We do not use your data to train AI models or share it with Anthropic for training purposes. Video frames submitted for analysis are processed in real-time and are not retained by Anthropic beyond the API request lifecycle.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>4. How We Share Your Information</h2>
        <p style={s.p}>We do not sell your personal information. We share your data only in the following circumstances:</p>

        <h3 style={s.h3}>4a. Service Providers</h3>
        <p style={s.p}>We share data with trusted third-party providers who process data on our behalf:</p>
        <ul style={s.ul}>
          <li style={s.li}><strong>Supabase</strong> — stores your account information, kick data, and profile data in a PostgreSQL database. Data is stored on Supabase-managed infrastructure (AWS). <a href="https://supabase.com/privacy" style={s.link}>Supabase Privacy Policy</a></li>
          <li style={s.li}><strong>Stripe, Inc.</strong> — processes subscription payments. Stripe stores your billing information under PCI-DSS compliance. <a href="https://stripe.com/privacy" style={s.link}>Stripe Privacy Policy</a></li>
          <li style={s.li}><strong>Anthropic, PBC</strong> — receives video frames and kick data via API to generate AI analysis. Anthropic processes this data under their API usage policies and does not use API data to train models. <a href="https://www.anthropic.com/privacy" style={s.link}>Anthropic Privacy Policy</a></li>
          <li style={s.li}><strong>Vercel, Inc.</strong> — hosts the ProForm AI Lab application. Your requests route through Vercel's infrastructure. <a href="https://vercel.com/legal/privacy-policy" style={s.link}>Vercel Privacy Policy</a></li>
        </ul>

        <h3 style={s.h3}>4b. Public Features</h3>
        <p style={s.p}>
          If you enable a public recruiting profile, that profile is accessible to anyone with the link. You control these settings in your account.
        </p>

        <h3 style={s.h3}>4c. Legal Requirements</h3>
        <p style={s.p}>
          We may disclose your information if we believe in good faith that disclosure is necessary to: comply with a legal obligation or government request; protect and defend our rights or property; prevent or investigate possible wrongdoing in connection with the Service; protect the personal safety of users or the public; or protect against legal liability.
        </p>

        <h3 style={s.h3}>4d. Business Transfers</h3>
        <p style={s.p}>
          If ProForm AI Lab is involved in a merger, acquisition, reorganization, or sale of assets, your information may be transferred as part of that transaction. We will notify you of any such change via email or a prominent notice in the Service.
        </p>
      
        <h3 style={s.h3}>4e. Referral Program (&ldquo;Invite a Teammate&rdquo;)</h3>
        <p style={s.p}>
          If you join through a teammate&rsquo;s invite link or code, we record that link: who invited you, when you joined, whether you completed a first analysis, and whether and for how long you were a paying Pro member. We use this only to give the referral rewards described in our Terms of Service and to prevent misuse. The person who invited you sees only counts (for example, &ldquo;2 of 3 paid referrals&rdquo;), never your name, email address or payment details. We never ask you for a friend&rsquo;s phone number or email address; you choose who to share your link with.
        </p>
        <p style={s.p}>
          If you earn a training session and choose to book it, the email you send us includes your name and contact email and, for athletes under 18, confirmation that a parent or guardian has agreed. We use it only to arrange the session.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>5. Cookies and Similar Technologies</h2>
        <p style={s.p}>
          We use cookies and similar technologies to operate the Service. These include:
        </p>
        <ul style={s.ul}>
          <li style={s.li}><strong>Essential / session cookies:</strong> Required for authentication. Supabase uses cookies to maintain your login session. You cannot opt out of these without losing access to your account.</li>
          <li style={s.li}><strong>Preference cookies:</strong> Store your in-app settings and preferences across sessions.</li>
          <li style={s.li}><strong>Analytics (if applicable):</strong> We may use aggregated, anonymous analytics to understand how users navigate the app. No advertising or third-party tracking cookies are used.</li>
        </ul>
        <p style={s.p}>
          Most browsers allow you to block or delete cookies through their settings. Blocking essential cookies will prevent you from logging in or using the Service properly.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>6. Data Retention</h2>
        <p style={s.p}>
          We retain your data for as long as your account is active or as needed to provide you with the Service. Specific retention periods:
        </p>
        <ul style={s.ul}>
          <li style={s.li}><strong>Account and profile data:</strong> Retained until you delete your account, then purged within 30 days</li>
          <li style={s.li}><strong>Kick logs and analysis results:</strong> Retained for the life of your account; deleted with your account</li>
          <li style={s.li}><strong>Video uploads:</strong> Processed in real-time for analysis; we do not store video files beyond what is needed to complete the analysis request</li>
          <li style={s.li}><strong>Payment records:</strong> Retained by Stripe as required by financial regulations (typically 7 years); we retain subscription history for tax and fraud-prevention purposes</li>
          <li style={s.li}><strong>Server logs:</strong> Retained for up to 90 days for security and debugging purposes</li>
        </ul>
        <p style={s.p}>
          After account deletion, anonymized or aggregated data (which cannot identify you) may be retained indefinitely for analytics and service improvement.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>7. Data Security</h2>
        <p style={s.p}>
          We implement reasonable technical and organizational measures to protect your data, including:
        </p>
        <ul style={s.ul}>
          <li style={s.li}>Encrypted data transmission via HTTPS/TLS</li>
          <li style={s.li}>Password hashing using industry-standard algorithms (managed by Supabase)</li>
          <li style={s.li}>Row-level security (RLS) in our database to ensure users can only access their own data</li>
          <li style={s.li}>Restricted access to production systems</li>
          <li style={s.li}>PCI-DSS compliant payment processing via Stripe (we never see or store your full card number)</li>
        </ul>
        <p style={s.p}>
          No system is 100% secure. In the event of a data breach that affects your rights or freedoms, we will notify you as required by applicable law.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>8. Your Privacy Rights (All Users)</h2>
        <p style={s.p}>Regardless of where you live, you have the following rights:</p>
        <ul style={s.ul}>
          <li style={s.li}><strong>Access:</strong> Request a copy of the personal data we hold about you</li>
          <li style={s.li}><strong>Correction:</strong> Request that we correct inaccurate data</li>
          <li style={s.li}><strong>Deletion:</strong> Delete your account and data via your profile settings, or by contacting us</li>
          <li style={s.li}><strong>Opt-out of public profile:</strong> Turn it off in your account settings at any time</li>
        </ul>
        <p style={s.p}>
          To exercise these rights, use the in-app settings or email <a href="mailto:support@proformailab.app" style={s.link}>support@proformailab.app</a>. We will respond within 30 days.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>9. California Residents — CCPA / CPRA Rights</h2>
        <p style={s.p}>
          If you are a California resident, the California Consumer Privacy Act (CCPA) as amended by the California Privacy Rights Act (CPRA) gives you additional rights.
        </p>
        <p style={s.p}><strong>Categories of personal information we collect:</strong> Identifiers (email, IP address); Internet or other network activity (usage data); Commercial information (subscription history); and Inferences (performance scores derived from your kicks).</p>
        <p style={s.p}><strong>Business or commercial purpose for collection:</strong> Operating and improving the Service, processing payments, communicating with you, and complying with legal obligations.</p>
        <p style={s.p}><strong>Do Not Sell or Share My Personal Information:</strong> We do not sell or share your personal information with third parties for cross-context behavioral advertising. You do not need to opt out because we do not engage in these practices.</p>
        <p style={s.p}><strong>Your CCPA/CPRA rights include:</strong></p>
        <ul style={s.ul}>
          <li style={s.li}>Right to know what personal information we collect and how it is used</li>
          <li style={s.li}>Right to delete your personal information (subject to certain exceptions)</li>
          <li style={s.li}>Right to correct inaccurate personal information</li>
          <li style={s.li}>Right to opt out of the sale or sharing of personal information (not applicable — we do not sell or share)</li>
          <li style={s.li}>Right to limit use of sensitive personal information (we do not process sensitive PI as defined by CPRA beyond what is necessary to provide the Service)</li>
          <li style={s.li}>Right to non-discrimination for exercising your rights</li>
        </ul>
        <p style={s.p}>
          To exercise your California rights, contact us at <a href="mailto:support@proformailab.app" style={s.link}>support@proformailab.app</a> with the subject line "California Privacy Rights." We will respond within 45 days, as required by law.
        </p>
        <p style={s.p}>
          You may also designate an authorized agent to submit requests on your behalf. We may require verification before processing the request.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>10. EU / UK Residents — GDPR Rights</h2>
        <p style={s.p}>
          If you are located in the European Union or United Kingdom, the General Data Protection Regulation (GDPR) / UK GDPR provides you with additional rights.
        </p>
        <p style={s.p}><strong>Legal basis for processing:</strong></p>
        <ul style={s.ul}>
          <li style={s.li}><strong>Contract performance:</strong> Processing necessary to provide the Service you signed up for (account management, analysis, payment processing)</li>
          <li style={s.li}><strong>Legitimate interests:</strong> Security, fraud prevention, improving the Service</li>
          <li style={s.li}><strong>Legal obligation:</strong> Tax records, compliance with court orders</li>
          <li style={s.li}><strong>Consent:</strong> Optional features like the public recruiting profile</li>
        </ul>
        <p style={s.p}><strong>Your GDPR rights include:</strong></p>
        <ul style={s.ul}>
          <li style={s.li}>Right of access to your personal data</li>
          <li style={s.li}>Right to rectification of inaccurate data</li>
          <li style={s.li}>Right to erasure ("right to be forgotten")</li>
          <li style={s.li}>Right to restriction of processing</li>
          <li style={s.li}>Right to data portability</li>
          <li style={s.li}>Right to object to processing based on legitimate interests</li>
          <li style={s.li}>Rights related to automated decision-making (we do not make solely automated decisions with legal or significant effects)</li>
        </ul>
        <p style={s.p}>
          <strong>International transfers:</strong> Your data is processed and stored on servers in the United States (via Supabase/AWS and Vercel). By using the Service, you acknowledge that your data will be transferred to the U.S., which may have different data protection standards than your country of residence. Where required, we rely on Standard Contractual Clauses (SCCs) or other lawful transfer mechanisms.
        </p>
        <p style={s.p}>
          To exercise your GDPR rights, email <a href="mailto:support@proformailab.app" style={s.link}>support@proformailab.app</a>. You also have the right to lodge a complaint with your local data protection authority (e.g., your national DPA in the EU, or the ICO in the UK).
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>11. Children's Privacy (COPPA)</h2>
        <p style={s.p}>
          ProForm AI Lab is not directed to children under 13 and we do not knowingly collect personal information from children under 13. If you are under 13, you may not use the Service.
        </p>
        <p style={s.p}>
          For users between 13 and 17, we require parental or guardian consent as described in our Terms of Service. Parents and guardians may contact us to review, correct, or delete information collected from their minor child, and to withdraw consent for further collection.
        </p>
        <p style={s.p}>
          If we discover that we have collected personal information from a child under 13 without verifiable parental consent, we will delete that information promptly. If you believe we have inadvertently collected such information, please contact us at <a href="mailto:support@proformailab.app" style={s.link}>support@proformailab.app</a> immediately.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>12. Do Not Track</h2>
        <p style={s.p}>
          Some browsers send a "Do Not Track" (DNT) signal. Because there is no industry standard for responding to DNT signals, ProForm AI Lab does not currently alter its data practices in response to DNT signals. We do not engage in third-party tracking for advertising purposes.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>13. Changes to This Policy</h2>
        <p style={s.p}>
          We may update this Privacy Policy from time to time. When we make material changes, we will notify you by email and/or by posting a prominent notice in the app at least 14 days before the changes take effect. The "Last updated" date at the top of this page reflects when the most recent changes were made.
        </p>
        <p style={s.p}>
          Your continued use of the Service after the effective date of the revised policy constitutes your acceptance of the updated terms.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>14. Contact Us</h2>
        <p style={s.p}>
          For privacy questions, data requests, or to exercise your rights, contact us:
        </p>
        <ul style={s.ul}>
          <li style={s.li}>Email: <a href="mailto:support@proformailab.app" style={s.link}>support@proformailab.app</a></li>
          <li style={s.li}>Website: <a href="https://proformailab.app" style={s.link}>proformailab.app</a></li>
        </ul>
        <p style={s.p}>
          We will respond to all verified requests within 30 days (or 45 days for California requests under CCPA).
        </p>
      </section>
    </div>
  )
}
