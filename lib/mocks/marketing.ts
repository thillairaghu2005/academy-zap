export interface MarketingPlan {
  name: string;
  monthly: number;
  yearly: number;
  description: string;
  features: string[];
  highlighted?: boolean;
  cta: string;
}

export interface MarketingTestimonial {
  name: string;
  role: string;
  quote: string;
  initials: string;
  rating: number;
  featured?: boolean;
}

export interface MarketingFaq {
  question: string;
  answer: string;
}

export const MARKETING_PLANS: MarketingPlan[] = [
  {
    name: "Starter",
    monthly: 0,
    yearly: 0,
    description: "A focused way to begin building your practice.",
    features: ["Free foundational courses", "Public Judge problems", "Progress tracking"],
    cta: "Start free",
  },
  {
    name: "Pro",
    monthly: 24,
    yearly: 19,
    description: "The complete loop for serious, consistent learners.",
    features: ["All courses and labs", "Advanced assessments", "Certificates and mentor credits", "Hands-on guided practice"],
    highlighted: true,
    cta: "Choose Pro",
  },
  {
    name: "Teams",
    monthly: 39,
    yearly: 31,
    description: "Shared practice and visibility for growing teams.",
    features: ["Everything in Pro", "Team seats and reporting", "Guild study groups", "Priority support"],
    cta: "Talk to us",
  },
];

export const MARKETING_FAQ: MarketingFaq[] = [
  {
    question: "Is Zapsters Academy free to try?",
    answer: "Yes. The Starter plan provides access to foundational courses, public Judge problems, and basic progression tracking without requiring a credit card.",
  },
  {
    question: "Are the labs real environments?",
    answer: "In production deployments, Zapsters Academy provisions isolated sandbox lab environments for every session. This public preview runs in browser-based demo mode so you can explore the full lab workflow with zero local risk.",
  },
  {
    question: "Can I learn on mobile?",
    answer: "Yes. The app shell, course player, labs, assessments, and navigation are built for touch-sized controls and narrow viewports down to 375px.",
  },
  {
    question: "How does progression work?",
    answer: "Every completed lesson, Judge submission, and lab objective feeds into a tamper-resistant ledger, building your rank and momentum streak based on verified engineering effort.",
  },
];
