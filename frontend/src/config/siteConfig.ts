/**
 * Centralized public brand, creator identity, contact, pricing, and trust configuration.
 *
 * Security & truthfulness notes:
 * - Zero secrets, API keys, or private credentials belong here.
 * - Do not fabricate phone numbers, physical addresses, SLA response times, customer counts,
 *   testimonials, legal entity registrations, or certifications.
 * - Single verified LinkedIn profile URL (owner may switch to `davinpatelio` here if preferred).
 */

export const SITE_CONFIG = {
  brandName: "Scholia",
  productName: "Scholia Academic OS",
  headline: "Education, connected.",
  tagline: "Every classroom. Every learner. One connected workspace.",
  shortTagline: "The operating system for modern education.",
  canonicalOrigin: "https://student-management-system-hmt8.vercel.app",
  creator: {
    name: "Davin Patel",
    title: "Creator & Developer of Scholia Academic OS",
    monogram: "DP",
    email: "davinpatel.work@gmail.com",
    linkedinUrl: "https://www.linkedin.com/in/davin-patel-856a783b2/",
    linkedinLabel: "LinkedIn",
    headline: "Better tools. Better experiences.",
    summary:
      "Independent developer focused on thoughtful, reliable web software that respects the people using it every day—educators, administrators, learners, and families."
  },
  supportEmail: "davinpatel.work@gmail.com",
  privacyEmail: "davinpatel.work@gmail.com",
  securityEmail: "davinpatel.work@gmail.com"
} as const;

export interface ContactCategory {
  id: string;
  label: string;
  subject: string;
  summary: string;
  group: "enquiries" | "support" | "trust";
  guidance: string;
  isBugReport?: boolean;
  isSecurityReport?: boolean;
}

export const CONTACT_CATEGORIES: ContactCategory[] = [
  {
    id: "general",
    label: "General questions",
    subject: "Scholia — General Enquiry",
    summary: "Ask about how Scholia fits your school, college, or team.",
    group: "enquiries",
    guidance: "Share the type of institution and what you would like to explore."
  },
  {
    id: "onboarding",
    label: "School & college onboarding",
    subject: "Scholia — Institutional Enquiry",
    summary: "Request an administrator-led setup for a school or college deployment.",
    group: "enquiries",
    guidance: "Include whether your institution follows a school or college structure."
  },
  {
    id: "pricing",
    label: "Institutional pricing",
    subject: "Scholia — Institutional Pricing",
    summary: "Discuss capacity, deployment scope, and tailored institutional terms.",
    group: "enquiries",
    guidance: "Avoid sending student records or personal rosters over email."
  },
  {
    id: "enterprise",
    label: "Enterprise enquiries",
    subject: "Scholia — Enterprise Pricing",
    summary: "Multi-campus planning, custom integration discussions, and operational terms.",
    group: "enquiries",
    guidance: "Describe your anticipated scale, governance needs, and timeline."
  },
  {
    id: "support",
    label: "Technical support",
    subject: "Scholia — Technical Support",
    summary: "Help with access, MFA enrollment, invitations, or academic workflows.",
    group: "support",
    guidance: "Never include passwords, recovery codes, reset tokens, or student personal data."
  },
  {
    id: "bug",
    label: "Bug reporting",
    subject: "Scholia — Bug Report",
    summary: "Report unexpected behavior with reproducible steps.",
    group: "support",
    guidance: "Use fictional examples only—do not attach real student records or session tokens.",
    isBugReport: true
  },
  {
    id: "feature",
    label: "Feature suggestions",
    subject: "Scholia — Feature Suggestion",
    summary: "Propose a workflow improvement for educators, students, or guardians.",
    group: "support",
    guidance: "Describe the role affected and the problem the workflow should solve."
  },
  {
    id: "feedback",
    label: "Product feedback",
    subject: "Scholia — Product Feedback",
    summary: "Share observations on usability, accessibility, or interface clarity.",
    group: "support",
    guidance: "Device type and browser version help reproduce visual or keyboard issues."
  },
  {
    id: "collaboration",
    label: "Collaboration opportunities",
    subject: "Scholia — Collaboration Enquiry",
    summary: "Discuss product design, engineering, or educational partnerships.",
    group: "enquiries",
    guidance: "Briefly outline what you have in mind and the best way to follow up."
  },
  {
    id: "privacy",
    label: "Privacy enquiries",
    subject: "Scholia — Privacy Request",
    summary: "Questions about data handling, consent, correction, or deletion requests.",
    group: "trust",
    guidance: "Mention whether you are a student, guardian, staff member, or institutional admin."
  },
  {
    id: "security",
    label: "Responsible vulnerability reporting",
    subject: "Scholia — Security Report",
    summary: "Privately report a suspected security issue for responsible investigation.",
    group: "trust",
    guidance:
      "Do not publish vulnerability details publicly or test against live production accounts. Share minimal reproduction steps privately.",
    isSecurityReport: true
  }
];

export interface PricingPlan {
  id: "starter" | "institution" | "enterprise";
  name: string;
  priceLabel: string;
  billingNote: string;
  description: string;
  highlighted?: boolean;
  ctaLabel: string;
  ctaHref: string;
  availability: "Available" | "Proposed";
  features: string[];
}

/**
 * Commercial positioning tiers.
 * Fundamental security, MFA, RBAC, privacy, and accessibility are ALWAYS included
 * across every tier and are never paywalled. No fabricated numeric quotas or billing claims.
 */
export const PRICING_PLANS: PricingPlan[] = [
  {
    id: "starter",
    name: "Starter",
    priceLabel: "Free",
    billingNote: "For evaluation & small institutions",
    description:
      "Explore Scholia's core school and college workflows on a lean, self-hosted or starter deployment.",
    ctaLabel: "Try interactive demo",
    ctaHref: "/demo",
    availability: "Available",
    features: [
      "School & college configurable hierarchy",
      "Six role workspaces (Admin to Parent/Guardian)",
      "Attendance, timetables, assignments, notices & calendar",
      "Marks entry with approval & publication gating",
      "Essential reports & formula-safe CSV exports",
      "Full security included: OWASP scrypt, RBAC & TOTP MFA"
    ]
  },
  {
    id: "institution",
    name: "Institution",
    priceLabel: "Contact for pricing",
    billingNote: "Proposed · Tailored annual scope",
    description:
      "Dedicated institutional deployment for schools and colleges needing expanded capacity and guided onboarding.",
    highlighted: true,
    ctaLabel: "Request institutional access",
    ctaHref: "/contact?category=onboarding",
    availability: "Proposed",
    features: [
      "Everything in Starter",
      "Expanded student, faculty & concurrent session capacity",
      "Full analytics aggregations & print-ready academic reports",
      "Invitation-based onboarding & guardian consent setup",
      "Administrator-led configuration & migration planning",
      "Full security, MFA, privacy & WCAG-oriented accessibility"
    ]
  },
  {
    id: "enterprise",
    name: "Enterprise",
    priceLabel: "Custom quote",
    billingNote: "Proposed · Multi-campus & custom terms",
    description:
      "Designed for university groups and education trusts with custom operational or integration requirements.",
    ctaLabel: "Contact sales",
    ctaHref: "/contact?category=enterprise",
    availability: "Proposed",
    features: [
      "Everything in Institution",
      "Negotiated multi-campus & archival retention planning",
      "Custom integration & hosting architecture discussions",
      "Dedicated operational review & change-management terms",
      "Agreed support channels and escalation workflow",
      "Full security, auditability & privacy controls included"
    ]
  }
];

export const FAQ_ITEMS = [
  {
    question: "Can Scholia run both schools and colleges?",
    answer:
      "Yes. Institutions choose a School structure (Academic Year → Standard/Class → Section → Subject) or a College structure (Department → Programme → Academic Year → Semester → Batch → Subject) from a single configurable data model."
  },
  {
    question: "Does the public demo touch real student records?",
    answer:
      "No. The interactive demo at /demo runs strictly inside your browser using fictional school and college scenarios. It makes zero authenticated API calls and creates no server sessions."
  },
  {
    question: "How do users create an account?",
    answer:
      "Scholia is institution-controlled. Existing users sign in directly; new staff, students, and guardians join via a single-use invitation issued by their institution administrator at /register. Public self-registration for administrators is never allowed."
  },
  {
    question: "Are parents and guardians automatically shown student records?",
    answer:
      "No. Guardians only see students explicitly linked by an administrator, and adult students require documented consent where institutional policy applies. Revoking a link removes access immediately."
  },
  {
    question: "Are MFA and security controls restricted to paid plans?",
    answer:
      "Never. Role-based access control, HttpOnly sessions, CSRF protection, OWASP scrypt password hashing, encrypted TOTP MFA, and audit logging belong in every deployment tier."
  },
  {
    question: "Does Scholia require paid email or AI subscriptions?",
    answer:
      "No. Scholia uses a self-contained design without required paid add-ons?relying on in-app notifications, administrator-assisted single-use invitation/reset tokens, text and validated link submissions, and standard mailto support links."
  }
] as const;

export function buildMailtoHref(subject: string, body?: string): string {
  const params = new URLSearchParams();
  params.set("subject", subject);
  if (body && body.trim()) {
    params.set("body", body.trim());
  }
  return `mailto:${SITE_CONFIG.supportEmail}?${params.toString().replace(/\+/g, "%20")}`;
}
