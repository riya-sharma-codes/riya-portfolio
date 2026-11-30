/**
 * Project records.
 *
 * Evidence is explicit rather than inferred. A record either declares available
 * screenshots or declares its imagery withheld with a reason the UI can show —
 * `resolveImagery` is the single place that decision is made, so no call site has
 * to guess what an empty `screens` array means (R1.1, R1.2).
 *
 * Deployment reachability is likewise explicit: `deployment.isPublic` is the only
 * source of truth for whether a URL may be shown, so a stale or aspirational
 * `url` string can never be presented as a live address (R3.4).
 */
import { HeartPulse, LayoutDashboard, MapPin, ScanText, Stethoscope } from "lucide-react";

/**
 * @typedef {Object} Deployment
 * @property {boolean} isPublic   Explicit reachability — never inferred from `url` (R3.4)
 * @property {string}  label      Shown in BrowserChrome, e.g. "Internal tool · SAS Techstudio"
 * @property {?string} url        Absolute URL when `isPublic`, otherwise null
 *
 * @typedef {Object} Imagery
 * @property {"available"|"withheld"} status
 * @property {?string} reason     Required when status is "withheld" (R1.2)
 *
 * @typedef {Object} Screen
 * @property {string} src  Path under /public
 * @property {string} alt
 *
 * @typedef {Object} OpenGraph
 * @property {string} image        Path under /public, 1200×630 (R6.3)
 * @property {string} title
 * @property {string} description
 *
 * @typedef {Object} Project
 * @property {string} id
 * @property {string} title
 * @property {string} subtitle
 * @property {"mobile"|"web"} type
 * @property {Function} icon
 * @property {string} [badge]
 * @property {string} description
 * @property {string[]} highlights
 * @property {string[]} tech
 * @property {Deployment} deployment
 * @property {Imagery} imagery
 * @property {Screen[]} screens
 * @property {OpenGraph} og
 */

/**
 * Shown whenever a record resolves to Cover_Art without carrying its own reason,
 * which keeps the Cover_Art branch's reason non-empty by construction (R1.2).
 */
export const WITHHELD_REASON = "Screens withheld for client confidentiality";

/** @type {Project[]} */
export const PROJECTS = [
  {
    id: "aiqa",
    title: "aiqa Corporate App",
    subtitle: "Employee Health & Wellness Platform",
    type: "mobile",
    icon: HeartPulse,
    badge: "Launching soon",
    description:
      "Leading frontend on a corporate health companion: OTP auth, a multi-section Health Risk Assessment with dynamic scoring, annual health-check booking, wearable sync and an in-app AI chat assistant.",
    highlights: [
      "React Navigation (native stack + bottom tabs), domain-scoped Zustand stores and TanStack React Query caching",
      "Strict TypeScript and design-token standard — no hardcoded colours, spacing or `any` types",
      "Reusable modal, skeleton-loading and progress-indicator system adopted on every screen",
    ],
    tech: ["React Native CLI", "TypeScript", "Zustand", "TanStack Query", "React Navigation", "Apple Health / Health Connect"],
    deployment: { isPublic: false, label: "Corporate app · launching soon", url: null },
    imagery: { status: "available", reason: null },
    screens: [
      { src: "/images/aiqa-intro.jpg", alt: "Aiqa onboarding — Smarter care starts here" },
      { src: "/images/aiqa-home.jpg", alt: "Aiqa home dashboard with services and plan benefits" },
      { src: "/images/aiqa-ai-coach.jpg", alt: "Aiqa AI health coach conversation" },
    ],
    og: {
      image: "/og/aiqa.png",
      title: "aiqa Corporate App — Riya Sharma",
      description: "Employee health and wellness platform: health risk assessment, check-up booking, wearable sync and an in-app AI coach.",
    },
  },
  {
    id: "telehealth",
    title: "Healthcare Services, Claims & Telemedicine Platform",
    subtitle: "Customer-Facing Healthcare App",
    type: "mobile",
    icon: Stethoscope,
    description:
      "A customer-facing healthcare app for benefit access, telemedicine consultations, audio/video calls, lab bookings and coupon management.",
    highlights: [
      "End-to-end claims and reimbursement system with multi-step workflows, document uploads and approval flows",
      "API-driven form auto-population to cut manual input across the user journey",
    ],
    tech: ["React Native", "Audio / Video Calls", "React Hook Form", "Zod", "REST APIs"],
    deployment: { isPublic: false, label: "Client app · not publicly distributed", url: null },
    imagery: { status: "available", reason: null },
    screens: [
      { src: "/images/telehealth-doctor.jpg", alt: "Doctor profile with video and audio consultation booking" },
      { src: "/images/telehealth-lab-tests.jpg", alt: "Diagnostics hub for booking lab tests at home" },
      { src: "/images/telehealth-pharmacy.jpg", alt: "Pharmacy ordering from a doctor's prescription" },
      { src: "/images/telehealth-specialists.jpg", alt: "Online consultation across medical specialities" },
    ],
    og: {
      image: "/og/telehealth.png",
      title: "Healthcare Claims & Telemedicine Platform — Riya Sharma",
      description: "Telemedicine consultations, audio and video calls, lab bookings and an end-to-end claims and reimbursement flow.",
    },
  },
  {
    id: "crm",
    title: "CRM Sales Management App",
    subtitle: "Field Sales Activity Tracker",
    type: "mobile",
    icon: MapPin,
    description: "A CRM app for field sales teams covering lead management, meeting tracking and customer engagement workflows.",
    highlights: [
      "Live location tracking to monitor on-site client meetings and real-time field activity",
      "Push notifications and deep linking for real-time engagement",
    ],
    tech: ["React Native", "Live Location Tracking", "FCM Push", "Deep Linking"],
    deployment: { isPublic: false, label: "Internal tool · SAS Techstudio", url: null },
    imagery: { status: "withheld", reason: WITHHELD_REASON },
    screens: [],
    og: {
      image: "/og/crm.png",
      title: "CRM Sales Management App — Riya Sharma",
      description: "Field sales tracker with lead management, live location meeting tracking, push notifications and deep linking.",
    },
  },
  {
    id: "business-ops",
    title: "Business Operations & Management Platform",
    subtitle: "Care, Reseller & Doctor Management",
    type: "web",
    icon: LayoutDashboard,
    description:
      "Care Management, Reseller Management and Doctor Management panels covering onboarding, appointments, prescriptions, claims and customer service.",
    highlights: ["Responsive, workflow-driven interfaces for complex operational requirements, built with backend and stakeholder teams"],
    tech: ["React.js", "React Native", "Role-Based Panels", "REST APIs"],
    deployment: { isPublic: false, label: "Internal tool · SAS Techstudio", url: null },
    imagery: { status: "withheld", reason: WITHHELD_REASON },
    screens: [],
    og: {
      image: "/og/business-ops.png",
      title: "Business Operations Platform — Riya Sharma",
      description: "Care, reseller and doctor management panels covering onboarding, appointments, prescriptions, claims and support.",
    },
  },
  {
    id: "ocr-vision",
    title: "AI Vision & OCR Processing Platform",
    subtitle: "SAS Tech Hackathon 2024",
    type: "web",
    icon: ScanText,
    badge: "1st place",
    description:
      "Won 1st place among 5+ teams with a facial-recognition module that scores image similarity and an OCR extraction system for the reseller claims workflow.",
    highlights: ["OCR extraction wired into reseller claims to reduce manual data entry"],
    tech: ["React.js", "OCR", "Facial Recognition"],
    deployment: { isPublic: false, label: "Internal tool · SAS Techstudio", url: null },
    imagery: { status: "withheld", reason: WITHHELD_REASON },
    screens: [],
    og: {
      image: "/og/ocr-vision.png",
      title: "AI Vision & OCR Platform — Riya Sharma",
      description: "Hackathon-winning facial-recognition similarity scoring and OCR extraction wired into a reseller claims workflow.",
    },
  },
];

/**
 * @typedef {{ kind: "screenshot", screen: Screen }} ScreenshotImagery
 * @typedef {{ kind: "coverArt", reason: string }} CoverArtImagery
 * @typedef {ScreenshotImagery|CoverArtImagery} ResolvedImagery
 */

/**
 * Decide what a project shows inside the device frame.
 *
 * Exactly one branch is returned — a screenshot to render, or a Cover_Art
 * descriptor whose non-empty `reason` is the label the placeholder displays
 * (R1.1, R1.2). Withheld status wins over any declared `screens`, so a record
 * can never leak imagery it has been marked as holding back.
 *
 * @param {Project} project
 * @param {number} [index]  Carousel position; out-of-range falls back to Cover_Art
 * @returns {ResolvedImagery}
 */
export function resolveImagery(project, index = 0) {
  const available = project.imagery?.status === "available";
  const screen = available ? project.screens?.[index] : undefined;
  if (screen) return { kind: "screenshot", screen };

  const reason = project.imagery?.reason?.trim();
  return { kind: "coverArt", reason: reason || WITHHELD_REASON };
}
