export default function Terms() {
  const s = {
    wrap: { maxWidth: 720, margin: '0 auto', padding: '48px 24px', fontFamily: 'var(--font-body)', color: 'var(--text)', background: 'var(--bg)', minHeight: '100vh' },
    back: { fontSize: 13, color: 'var(--primary-alt)', textDecoration: 'none', display: 'inline-block', marginBottom: 32 } as React.CSSProperties,
    h1: { fontFamily: 'var(--font-display)', fontSize: 40, fontWeight: 900, lineHeight: 1.05, marginBottom: 8 },
    date: { fontSize: 13, color: 'var(--text-tertiary)', marginBottom: 40 },
    section: { marginBottom: 36 },
    h2: { fontSize: 14, fontWeight: 700, marginBottom: 12, color: 'var(--gold)', textTransform: 'uppercase' as const, letterSpacing: 2.5 },
    p: { fontSize: 15, lineHeight: 1.75, color: 'var(--text-secondary)', marginBottom: 12 },
    ul: { fontSize: 15, lineHeight: 1.75, color: 'var(--text-secondary)', paddingLeft: 24, marginTop: 8, marginBottom: 12 },
    li: { marginBottom: 6 },
    link: { color: 'var(--primary-alt)' },
    box: { background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 8, padding: '16px 20px', fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.7 },
  }

  return (
    <div style={s.wrap}>
      <a href="/login" style={s.back}>← Back to login</a>
      <h1 style={s.h1}>Terms of Service</h1>
      <p style={s.date}>Last updated: December 27, 2026</p>

      <div style={s.box}>
        <strong>Summary:</strong> ProForm AI Lab is a football kicking analytics platform. By using it you agree to these terms. Key points: you must be 13+, subscriptions auto-renew, AI analysis is not medical or professional coaching advice, and your uploaded content belongs to you. Read the full terms below.
      </div>
      <br />

      <section style={s.section}>
        <h2 style={s.h2}>1. Acceptance of Terms</h2>
        <p style={s.p}>
          These Terms of Service ("Terms") constitute a legally binding agreement between you ("User," "you," or "your") and ProForm AI Lab ("Company," "we," "us," or "our") governing your access to and use of the ProForm AI Lab application, website, and all related services (collectively, the "Service").
        </p>
        <p style={s.p}>
          By creating an account, clicking "I agree," or otherwise accessing or using the Service, you confirm that you have read, understood, and agree to be bound by these Terms and our Privacy Policy. If you do not agree to these Terms in their entirety, you must not access or use the Service.
        </p>
        <p style={s.p}>
          If you are using the Service on behalf of an organization (e.g., a school, club, or team), you represent that you have authority to bind that organization to these Terms.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>2. Eligibility and Age Requirements</h2>
        <p style={s.p}>
          You must be at least 13 years of age to use the Service. By using the Service, you represent and warrant that you meet this requirement.
        </p>
        <p style={s.p}>
          If you are between 13 and 17 years of age (or the applicable age of majority in your jurisdiction), you represent that your parent or legal guardian has reviewed these Terms and the Privacy Policy, consents to your use of the Service, and accepts these Terms on your behalf. Parents and guardians who consent on behalf of a minor accept full responsibility for that minor's use of the Service.
        </p>
        <p style={s.p}>
          We do not knowingly collect information from children under 13. If we learn that a user is under 13, we will promptly delete their account and data. If you believe a child under 13 has created an account, please contact us immediately at <a href="mailto:support@proformailab.app" style={s.link}>support@proformailab.app</a>.
        </p>
        <p style={s.p}>
          The Service is intended for users located in the United States. We make no representation that the Service is appropriate or available in other locations.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>3. Account Registration and Security</h2>
        <p style={s.p}>
          To access most features of the Service, you must register for an account. You agree to:
        </p>
        <ul style={s.ul}>
          <li style={s.li}>Provide accurate, current, and complete information during registration</li>
          <li style={s.li}>Maintain and promptly update your account information to keep it accurate</li>
          <li style={s.li}>Maintain the security and confidentiality of your password</li>
          <li style={s.li}>Notify us immediately of any unauthorized access to or use of your account</li>
          <li style={s.li}>Accept responsibility for all activities that occur under your account</li>
        </ul>
        <p style={s.p}>
          You may not share your account credentials, allow others to access your account, or create multiple accounts. We reserve the right to disable any account at our sole discretion if we believe you have violated these Terms.
        </p>
        <p style={s.p}>
          If you register using a third-party authentication provider (e.g., Google), your use of that provider is subject to their terms and privacy policy in addition to ours.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>4. Subscription Plans and Billing</h2>
        <p style={s.p}>
          ProForm AI Lab offers the following subscription tiers:
        </p>
        <ul style={s.ul}>
          <li style={s.li}><strong>Free:</strong> 5 AI analyses per month, text-only feedback</li>
          <li style={s.li}><strong>Pro:</strong> $19.99/month or $17.39/month (billed annually) — unlimited analyses including video frame analysis, AI Coach Chat, and recruiting profile</li>
        </ul>
        <p style={s.p}>
          All prices are in U.S. dollars and are subject to change with reasonable notice. Paid subscriptions are processed through Stripe, Inc. By subscribing, you authorize us to charge your payment method on a recurring basis. You represent that you are authorized to use the payment method provided.
        </p>
        <p style={s.p}>
          <strong>Auto-Renewal:</strong> Subscriptions automatically renew at the end of each billing period (monthly or annual) unless you cancel before the renewal date. Cancellation takes effect at the end of the current paid period — you will not receive a prorated refund for unused time.
        </p>
        <p style={s.p}>
          <strong>Annual Plans:</strong> Annual subscriptions are billed upfront for the full year. If you cancel an annual subscription, you retain access through the end of the paid year but will not receive a refund for the remaining months, except where required by applicable law.
        </p>
        <p style={s.p}>
          <strong>Free Trials:</strong> If we offer a free trial, it will convert to a paid subscription at the end of the trial unless cancelled before the trial ends.
        </p>
        <p style={s.p}>
          <strong>Failed Payments:</strong> If a payment fails, we may suspend your access to paid features until payment is resolved. We are not responsible for any loss of data or access resulting from a failed payment.
        </p>
        <p style={s.p}>
          <strong>Taxes:</strong> You are responsible for any applicable taxes (e.g., sales tax, VAT) in your jurisdiction. We may collect and remit taxes as required by law.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>5. Refund Policy</h2>
        <p style={s.p}>
          All subscription fees are non-refundable except as expressly stated here or required by applicable law.
        </p>
        <p style={s.p}>
          We may, at our sole discretion, issue a refund or credit in cases where: (a) there was a verified billing error on our part; (b) the Service was materially unavailable for an extended period due to our fault; or (c) you are entitled to a refund under applicable consumer protection law.
        </p>
        <p style={s.p}>
          To request a refund, contact us within 14 days of the charge at <a href="mailto:support@proformailab.app" style={s.link}>support@proformailab.app</a> with your account email and the reason for the request. Refund requests are evaluated on a case-by-case basis.
        </p>
        <p style={s.p}>
          If you purchased a subscription through the Apple App Store or Google Play Store, refunds are subject to their respective policies and must be requested through those platforms.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>6. Acceptable Use and Prohibited Conduct</h2>
        <p style={s.p}>
          You agree to use the Service only for its intended purpose of personal athletic development and coaching. You agree not to:
        </p>
        <ul style={s.ul}>
          <li style={s.li}>Use the Service for any unlawful purpose or in violation of any applicable law or regulation</li>
          <li style={s.li}>Upload content that is obscene, defamatory, threatening, harassing, or that infringes any third-party intellectual property rights</li>
          <li style={s.li}>Upload content depicting minors in a sexual or inappropriate manner</li>
          <li style={s.li}>Attempt to gain unauthorized access to our systems, other users' accounts, or any part of the Service not intended for you</li>
          <li style={s.li}>Reverse engineer, decompile, disassemble, or attempt to extract the source code of the Service</li>
          <li style={s.li}>Use automated bots, scrapers, or other tools to access, scrape, or extract data from the Service</li>
          <li style={s.li}>Interfere with, disrupt, or overburden our servers or networks</li>
          <li style={s.li}>Circumvent or attempt to circumvent any subscription restrictions or usage limits</li>
          <li style={s.li}>Resell or sublicense access to the Service without our written permission</li>
          <li style={s.li}>Impersonate any person or entity, or falsely represent your affiliation with any person or entity</li>
          <li style={s.li}>Upload malicious code, viruses, or any other harmful software</li>
          <li style={s.li}>Use the Service in any manner that could expose us or third parties to liability</li>
        </ul>
        <p style={s.p}>
          We reserve the right to investigate and take appropriate action against anyone who violates these prohibitions, including removing content, suspending or terminating accounts, and reporting to law enforcement.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>7. User Content</h2>
        <p style={s.p}>
          "User Content" means any videos, images, statistics, text, or other material you upload, submit, or transmit through the Service.
        </p>
        <p style={s.p}>
          <strong>Ownership:</strong> You retain full ownership of your User Content. We do not claim ownership of anything you upload.
        </p>
        <p style={s.p}>
          <strong>License to Us:</strong> By uploading User Content, you grant ProForm AI Lab a non-exclusive, royalty-free, worldwide license to store, process, display, and transmit your User Content solely for the purpose of providing and improving the Service to you. This license terminates when you delete the content or your account.
        </p>
        <p style={s.p}>
          <strong>Your Representations:</strong> You represent and warrant that: (a) you own or have the necessary rights to upload the User Content; (b) the User Content does not violate any third-party rights; (c) you have obtained any necessary consents from individuals appearing in videos or images (including, for minors, consent from a parent or guardian); and (d) the User Content complies with these Terms and all applicable laws.
        </p>
        <p style={s.p}>
          <strong>Content Removal:</strong> We reserve the right to remove User Content at our discretion if we determine it violates these Terms or applicable law, without prior notice.
        </p>
        <p style={s.p}>
          <strong>Videos of Minors:</strong> If you upload videos containing minors, you represent that you have obtained all required parental or guardian consents and that the content is appropriate and used solely for athletic training purposes.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>8. AI Analysis — Important Disclaimer</h2>
        <p style={s.p}>
          ProForm AI Lab uses artificial intelligence to analyze kicking technique and provide performance feedback. You acknowledge and agree that:
        </p>
        <ul style={s.ul}>
          <li style={s.li}>AI analysis is provided for <strong>informational and training reference purposes only</strong> and does not constitute professional sports coaching, athletic training, or medical advice</li>
          <li style={s.li}>AI-generated feedback may be inaccurate, incomplete, or not applicable to your specific situation</li>
          <li style={s.li}>AI analysis is not a substitute for guidance from qualified coaches, trainers, or medical professionals</li>
          <li style={s.li}>ProForm AI Lab is not liable for any injury, harm, loss of performance, or adverse outcome resulting from reliance on AI-generated analysis or recommendations</li>
          <li style={s.li}>You are solely responsible for how you use or apply the feedback provided by the Service</li>
          <li style={s.li}>Analysis results may vary based on video quality, lighting, angle, and other factors outside our control</li>
          <li style={s.li}>The AI models used to power analysis may be updated or changed at any time, which may affect result consistency</li>
        </ul>
        <p style={s.p}>
          Always consult a qualified coach, trainer, or physician before making significant changes to your training regimen, especially if you have a pre-existing injury or medical condition.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>9. Recruiting Profile</h2>
        <p style={s.p}>
          Pro plan users may generate a recruiting profile. By making it public, you consent to your name, performance stats, and recruiting profile being visible to any person with the link.
        </p>
        <p style={s.p}>
          ProForm AI Lab does not guarantee that any recruiting profile will be viewed by college programs, scouts, or coaches, nor does it guarantee any athletic opportunity or outcome. Recruiting profiles are tools for self-promotion only; we make no warranty as to their effectiveness.
        </p>
        <p style={s.p}>
          You may set your recruiting profile to private at any time through your account settings.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>10. Referral Program (&ldquo;Invite a Teammate&rdquo;)</h2>
        <p style={s.p}>
          <strong>Eligibility.</strong> Any registered user in good standing may share their personal invite link or code. A referral counts only when a new person creates a new ProForm AI Lab account with that link or code within 7 days of signing up and before their first analysis. Self-referrals, duplicate or fake accounts, and accounts created mainly to earn rewards do not count. We never ask you for a friend&rsquo;s phone number or email address; you choose who to share your link with.
        </p>
        <p style={s.p}>
          <strong>Rewards.</strong> The Captain card frame unlocks when your first referred friend signs up and completes their first analysis. A free 60-minute ProForm virtual training session with Mike Hollis unlocks when three referred friends have each been paying Pro members for at least 30 days (free trials do not count). Each reward is given once per person, and the training session is limited to one per athlete, ever.
        </p>
        <p style={s.p}>
          <strong>No cash value.</strong> Rewards have no cash value and cannot be exchanged for money, credit, discounts, plan time or analyses, or transferred or sold. The program does not change any prices, plans or billing.
        </p>
        <p style={s.p}>
          <strong>Training sessions.</strong> An earned session must be booked within 6 months of being earned, or it expires. Sessions are held online at a time agreed by email. Athletes under 18 need a parent or guardian&rsquo;s confirmation to book, and a parent or guardian should be aware of the session.
        </p>
        <p style={s.p}>
          <strong>Changes and misuse.</strong> We may change, pause or end the referral program at any time. We may withhold or remove a reward if we believe the program has been misused.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>11. Intellectual Property</h2>
        <p style={s.p}>
          The Service, including its design, software, AI models, algorithms, text, graphics, logos, and all other content created by us, is owned by ProForm AI Lab and protected by U.S. and international intellectual property laws.
        </p>
        <p style={s.p}>
          We grant you a limited, non-exclusive, non-transferable, revocable license to access and use the Service for your personal, non-commercial use, subject to these Terms.
        </p>
        <p style={s.p}>
          You may not copy, reproduce, distribute, create derivative works from, publicly display, or exploit any portion of the Service without our prior written permission.
        </p>
        <p style={s.p}>
          The ProForm AI Lab name, logo, and related marks are trademarks of ProForm AI Lab. You may not use our trademarks without our prior written consent.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>12. Third-Party Services and Links</h2>
        <p style={s.p}>
          The Service integrates with third-party services including Supabase (database and authentication), Stripe (payments), Anthropic (AI analysis), and Vercel (hosting). Your use of these services through ProForm AI Lab is subject to their respective terms of service and privacy policies, in addition to these Terms.
        </p>
        <p style={s.p}>
          The Service may contain links to third-party websites. We do not endorse, control, or assume responsibility for the content or practices of any third-party sites. Visiting external links is at your own risk.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>13. Disclaimer of Warranties</h2>
        <p style={s.p}>
          THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND, EITHER EXPRESS OR IMPLIED. TO THE FULLEST EXTENT PERMITTED BY LAW, PROFORM AI LAB EXPRESSLY DISCLAIMS ALL WARRANTIES, INCLUDING BUT NOT LIMITED TO IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, TITLE, AND NON-INFRINGEMENT.
        </p>
        <p style={s.p}>
          WE DO NOT WARRANT THAT: (A) THE SERVICE WILL BE UNINTERRUPTED, TIMELY, SECURE, OR ERROR-FREE; (B) ANY ERRORS WILL BE CORRECTED; (C) THE RESULTS OBTAINED FROM USE OF THE SERVICE WILL BE ACCURATE OR RELIABLE; OR (D) THE SERVICE WILL MEET YOUR REQUIREMENTS OR EXPECTATIONS.
        </p>
        <p style={s.p}>
          Some jurisdictions do not allow the exclusion of implied warranties, so the above exclusions may not apply to you.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>14. Limitation of Liability</h2>
        <p style={s.p}>
          TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, IN NO EVENT SHALL PROFORM AI LAB, ITS OFFICERS, DIRECTORS, EMPLOYEES, AGENTS, OR LICENSORS BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, PUNITIVE, OR EXEMPLARY DAMAGES, INCLUDING BUT NOT LIMITED TO LOSS OF PROFITS, LOSS OF DATA, LOSS OF GOODWILL, PERSONAL INJURY, OR PROPERTY DAMAGE, ARISING OUT OF OR RELATED TO YOUR USE OF OR INABILITY TO USE THE SERVICE, EVEN IF WE HAVE BEEN ADVISED OF THE POSSIBILITY OF SUCH DAMAGES.
        </p>
        <p style={s.p}>
          IN ANY EVENT, PROFORM AI LAB'S TOTAL CUMULATIVE LIABILITY TO YOU FOR ANY AND ALL CLAIMS ARISING OUT OF OR RELATED TO THESE TERMS OR THE SERVICE SHALL NOT EXCEED THE GREATER OF: (A) THE TOTAL AMOUNT YOU PAID TO PROFORM AI LAB IN THE TWELVE (12) MONTHS IMMEDIATELY PRECEDING THE CLAIM; OR (B) ONE HUNDRED U.S. DOLLARS ($100.00).
        </p>
        <p style={s.p}>
          These limitations apply regardless of the theory of liability (contract, tort, statute, or otherwise) and even if a limited remedy fails of its essential purpose. Some jurisdictions do not allow certain liability limitations, so these may not apply to you in full.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>15. Indemnification</h2>
        <p style={s.p}>
          You agree to indemnify, defend, and hold harmless ProForm AI Lab and its officers, directors, employees, and agents from and against any claims, liabilities, damages, losses, and expenses (including reasonable attorneys' fees) arising out of or in any way related to:
        </p>
        <ul style={s.ul}>
          <li style={s.li}>Your use of or access to the Service</li>
          <li style={s.li}>Your User Content</li>
          <li style={s.li}>Your violation of these Terms</li>
          <li style={s.li}>Your violation of any third-party rights, including intellectual property or privacy rights</li>
          <li style={s.li}>Any claim that your User Content caused damage to a third party</li>
        </ul>
        <p style={s.p}>
          We reserve the right to assume exclusive control of any matter otherwise subject to indemnification by you, in which case you agree to cooperate with our defense of that claim.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>16. Termination</h2>
        <p style={s.p}>
          <strong>By Us:</strong> We may suspend or terminate your access to the Service immediately, without prior notice or liability, for any reason, including if we reasonably believe you have violated these Terms, engaged in fraudulent conduct, or if required by law. Upon termination, your right to use the Service ceases immediately.
        </p>
        <p style={s.p}>
          <strong>By You:</strong> You may delete your account at any time through your profile settings. Account deletion removes your personal data in accordance with our Privacy Policy. Deleting your account does not entitle you to a refund of any prepaid subscription fees.
        </p>
        <p style={s.p}>
          <strong>Effect of Termination:</strong> The following sections survive termination: User Content (license granted prior to termination), AI Analysis Disclaimer, Intellectual Property, Disclaimer of Warranties, Limitation of Liability, Indemnification, Governing Law, Dispute Resolution, and all other provisions that by their nature should survive.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>17. Modifications to the Service and Terms</h2>
        <p style={s.p}>
          <strong>Service Changes:</strong> We reserve the right to modify, suspend, or discontinue any aspect of the Service at any time with or without notice. We will not be liable to you or any third party for any modification, suspension, or discontinuation of the Service.
        </p>
        <p style={s.p}>
          <strong>Terms Changes:</strong> We may update these Terms from time to time. When we make material changes, we will notify you by email or through a prominent notice within the Service at least 14 days before the changes take effect (or immediately if required by law). Your continued use of the Service after the effective date of the revised Terms constitutes your acceptance of the changes.
        </p>
        <p style={s.p}>
          If you do not agree to the revised Terms, you must stop using the Service and may cancel your subscription before the changes take effect.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>18. Governing Law and Jurisdiction</h2>
        <p style={s.p}>
          These Terms shall be governed by and construed in accordance with the laws of the State of Florida, United States, without regard to its conflict of law provisions.
        </p>
        <p style={s.p}>
          Subject to the dispute resolution section below, you agree to submit to the personal and exclusive jurisdiction of the state and federal courts located in Florida for any disputes not subject to arbitration.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>19. Dispute Resolution and Arbitration</h2>
        <p style={s.p}>
          <strong>Informal Resolution First:</strong> Before initiating any formal proceeding, you agree to contact us at <a href="mailto:support@proformailab.app" style={s.link}>support@proformailab.app</a> and give us 30 days to attempt informal resolution of any dispute.
        </p>
        <p style={s.p}>
          <strong>Binding Arbitration:</strong> If informal resolution fails, any dispute, claim, or controversy arising out of or relating to these Terms or the Service shall be resolved by binding arbitration administered by the American Arbitration Association (AAA) under its Consumer Arbitration Rules, rather than in court. The arbitration shall take place in Florida or remotely.
        </p>
        <p style={s.p}>
          <strong>Class Action Waiver:</strong> YOU AND PROFORM AI LAB AGREE THAT EACH MAY BRING CLAIMS AGAINST THE OTHER ONLY IN YOUR OR ITS INDIVIDUAL CAPACITY, AND NOT AS A PLAINTIFF OR CLASS MEMBER IN ANY PURPORTED CLASS OR REPRESENTATIVE PROCEEDING. This waiver applies to both arbitration and court proceedings where arbitration does not apply.
        </p>
        <p style={s.p}>
          <strong>Exceptions:</strong> Either party may seek injunctive or other equitable relief in court to prevent irreparable harm, and small claims court matters remain available. The Federal Arbitration Act governs the interpretation and enforcement of this section.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>20. General Provisions</h2>
        <p style={s.p}>
          <strong>Entire Agreement:</strong> These Terms, together with our Privacy Policy, constitute the entire agreement between you and ProForm AI Lab regarding the Service and supersede all prior agreements, representations, or understandings.
        </p>
        <p style={s.p}>
          <strong>Severability:</strong> If any provision of these Terms is found to be invalid or unenforceable, that provision will be modified to the minimum extent necessary to make it enforceable, and the remaining provisions will continue in full force and effect.
        </p>
        <p style={s.p}>
          <strong>Waiver:</strong> Our failure to enforce any right or provision of these Terms shall not constitute a waiver of that right or provision.
        </p>
        <p style={s.p}>
          <strong>Assignment:</strong> You may not assign or transfer these Terms or any rights hereunder without our prior written consent. We may assign these Terms freely, including in connection with a merger, acquisition, or sale of assets.
        </p>
        <p style={s.p}>
          <strong>Force Majeure:</strong> We will not be liable for any delay or failure to perform resulting from causes outside our reasonable control, including natural disasters, pandemics, government actions, internet outages, or failures of third-party service providers.
        </p>
        <p style={s.p}>
          <strong>No Third-Party Beneficiaries:</strong> These Terms do not confer any rights or remedies on any third parties.
        </p>
      </section>

      <section style={s.section}>
        <h2 style={s.h2}>21. Contact Us</h2>
        <p style={s.p}>
          If you have questions about these Terms, please contact us:
        </p>
        <ul style={s.ul}>
          <li style={s.li}>Email: <a href="mailto:support@proformailab.app" style={s.link}>support@proformailab.app</a></li>
          <li style={s.li}>Website: <a href="https://proformailab.app" style={s.link}>proformailab.app</a></li>
        </ul>
      </section>
    </div>
  )
}
