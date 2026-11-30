/**
 * Page copy and résumé content.
 *
 * Kept apart from the view layer so the command palette, sitemap generator and
 * prerender script can read the same records the page renders.
 */
import {
  Award,
  ClipboardCheck,
  Code2,
  Database,
  Globe,
  GraduationCap,
  Navigation,
  Plug,
  Smartphone,
  Trophy,
  Watch,
  Wrench,
} from "lucide-react";

/**
 * `github` is null until the owner supplies the profile URL. Consumers must
 * treat null as "no link to render" rather than falling back to a guess — an
 * invented URL would be a broken credibility claim, which is exactly what this
 * field exists to fix.
 */
export const PROFILE = {
  name: "Riya Sharma",
  role: "React Native & React.js Engineer",
  experience: "3+ years experience",
  company: "Eleven Bay · SAS Techstudio",
  tenure: "Apr 2023 – Present",
  location: "India · Open to relocation",
  summary:
    "I design, build and ship production mobile and web applications across healthcare, corporate wellness, CRM and business operations. I've delivered 3 React Native apps to the App Store and Play Store and 4 production React.js web apps, and I'm currently leading frontend development on a TypeScript employee-health platform built on Zustand, TanStack React Query and React Navigation.",
  email: "riya.sharma.aboutme@gmail.com",
  linkedin: "https://www.linkedin.com/in/riyaa-sharmaa/",
  /** @type {?string} Pending owner content — see tasks.md "Owner Content Tasks". */
  github: null,
  coreStack: ["React Native CLI", "TypeScript", "Zustand", "TanStack Query", "MMKV", "Apple Health / Health Connect"],
};

/** Resume version, `yyyy-mm`. Bump this when a new PDF is supplied. */
const RESUME_VERSION = "2025-05";

/** `riya-sharma` — the name as it appears in file paths. */
const NAME_SLUG = PROFILE.name.toLowerCase().replace(/\s+/g, "-");

/**
 * The resume download (R5.2, R5.3).
 *
 * `path` is root-relative so the PDF is served from the site origin rather than
 * a file host, and both strings are built from one name and one version so the
 * served path and the saved filename can never drift apart. The binary itself is
 * pending owner content — see tasks.md "Owner Content Tasks". The path is
 * declared regardless, on the same reasoning as `SITE_CARD.image`: a missing
 * file is a smaller deficiency than missing markup, and it is obvious the moment
 * anyone follows the link.
 */
export const RESUME = Object.freeze({
  version: RESUME_VERSION,
  path: `/resume-${NAME_SLUG}-${RESUME_VERSION}.pdf`,
  /** Saved filename: profile name then version date, so it sorts by owner. */
  filename: `${NAME_SLUG}-resume-${RESUME_VERSION}.pdf`,
});

export const STATS = [
  { value: "3", label: "Mobile Apps Shipped", detail: "App Store & Play Store, full release pipeline", icon: Smartphone },
  { value: "4", label: "Production Web Apps", detail: "Healthcare, CRM & business operations", icon: Globe },
  { value: "1st", suffix: "Place", label: "SAS Tech Hackathon 2024", detail: "Out of 5+ competing teams", icon: Trophy },
];

export const EXPERIENCE = {
  role: "React Native & React.js Developer",
  company: "Eleven Bay | SAS Techstudio",
  period: "Apr 2023 – Present",
  summary:
    "Full-stack mobile and web development across healthcare, corporate wellness, CRM and business-operations platforms — end-to-end ownership from design to production.",
  highlights: [
    "Owned the complete release pipeline for 3 React Native apps — build generation, code signing, testing and production rollouts on iOS and Android.",
    "Built a shared component library (buttons, cards, modals, skeleton loaders, progress indicators) reused across every screen.",
    "Connected Apple Health / Health Connect and synced steps, heart rate and sleep telemetry to backend APIs for real-time health insights.",
    "Implemented multi-step forms, document uploads, API-driven auto-fill and OTP authentication with React Hook Form and Zod.",
    "Integrated Firebase — FCM push notifications, Analytics and Crashlytics — to improve engagement tracking and production stability.",
    "Managed complex data flows with Redux, Zustand and Context API, standardising error handling and loading states.",
  ],
};

export const EDUCATION = [
  { title: "BSc (Hons) Computer Science", detail: "Birmingham City University, UK · 2:1", period: "2018 – 2021", icon: GraduationCap },
  { title: "Be10x Certification", detail: "Professional certification", period: "Certificate", icon: Award },
];

export const SKILLS = [
  { category: "Mobile", icon: Smartphone, items: ["React Native CLI", "Android Studio", "Xcode", "App Store & Play Store releases", "Reanimated", "react-native-svg"] },
  { category: "Frontend", icon: Code2, items: ["React.js", "TypeScript", "JavaScript (ES6+)", "NativeWind / Tailwind CSS", "HTML5 & CSS3", "Responsive Design"] },
  { category: "State Management", icon: Database, items: ["Zustand", "TanStack React Query", "Redux", "Context API"] },
  { category: "Wearables & Native", icon: Watch, items: ["Apple Health / Health Connect", "Native Modules", "MMKV (encrypted storage)"] },
  { category: "APIs & Data", icon: Plug, items: ["REST APIs", "Axios", "Firebase Auth", "FCM / APNs", "Analytics & Crashlytics"] },
  { category: "Forms & Validation", icon: ClipboardCheck, items: ["React Hook Form", "Zod", "Multi-step Forms"] },
  { category: "Navigation & UX", icon: Navigation, items: ["React Navigation", "Deep Linking", "Component Libraries", "Figma"] },
  { category: "Tooling & Delivery", icon: Wrench, items: ["Git / GitHub / Bitbucket", "Jira", "Postman", "Performance Optimisation", "Agile / Scrum"] },
];

export const DISCLAIMER =
  "Screenshots reflect production systems engineered during my tenure at Eleven Bay / SAS Techstudio; the Aiqa Corporate App is pre-release. Trademarks belong to the respective brand owners.";
