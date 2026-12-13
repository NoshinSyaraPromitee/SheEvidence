import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { bn2, en2 } from "./strings";
import { ur } from "./ur";

export type Lang = "en" | "bn" | "ur";

export const LANGS: { code: Lang; label: string }[] = [
  { code: "en", label: "English" },
  { code: "bn", label: "বাংলা" },
  { code: "ur", label: "اردو، پاکستان" },
];

export const en = {
  appName: "SheEvidence",
  tagline: "Private notes and records, organised by you.",
  quickExit: "Quick exit",
  signOut: "Sign out",
  incidents: "My records",
  resources: "Help & resources",
  demoBanner: "Demo mode: data stays in this browser. Use synthetic files only.",
  // auth
  signIn: "Sign in",
  signUp: "Create account",
  email: "Email",
  password: "Password",
  continueDemo: "Continue with demo account",
  haveAccount: "Already have an account? Sign in",
  noAccount: "New here? Create an account",
  checkEmail: "Check your email to confirm your account, then sign in.",
  // incidents
  newIncident: "New record",
  noIncidents: "No records yet. Everything you add here is private to you.",
  title: "Discreet title",
  titleHint: "Use something neutral, e.g. “Notes – Nov”.",
  category: "Category",
  occurredAt: "When did it happen?",
  precision: "Date accuracy",
  narrative: "What happened, in your own words",
  narrativeHint: "Optional. You can skip this and come back later.",
  save: "Save",
  cancel: "Cancel",
  saving: "Saving…",
  created: "Created",
  open: "Open",
  // categories
  cat_harassment: "Harassment",
  cat_threats: "Threats or coercion",
  cat_digital_abuse: "Digital abuse",
  cat_fraud: "Fraud or scam",
  cat_workplace: "Workplace or institution",
  cat_other: "Other",
  // precision
  prec_exact: "Exact",
  prec_approximate: "Approximate",
  prec_unknown: "Unknown",
  // evidence
  evidence: "Evidence",
  dropHere: "Drag files here or click to choose",
  dropHint: "PNG, JPG, WEBP or PDF · up to 10 MB · originals are never changed",
  hashing: "Computing fingerprint…",
  uploading: "Uploading…",
  fileType: "Type",
  fileSize: "Size",
  uploadedAt: "Uploaded",
  hashBrowser: "SHA-256 (your browser)",
  hashServer: "SHA-256 (server)",
  hashMatch: "Fingerprints match",
  hashMismatch: "Fingerprints do not match",
  hashNote: "A fingerprint helps show a stored file has not changed since upload. It does not prove when it was created.",
  badType: "This file type is not allowed.",
  tooBig: "File is larger than 10 MB.",
  viewOriginal: "View original",
  // processing
  organize: "Organise my evidence",
  organizing: "Organising…",
  organizeHint: "Extracts text and suggests a timeline. You review everything.",
  ocrReview: "Review extracted text",
  timeline: "Timeline",
  report: "Report",
  noEvidence: "Add at least one file first.",
  // consent
  consentTitle: "Before AI processing",
  consentBody1: "Your files will be sent to an AI text-extraction service through our server to read text and suggest dates.",
  consentBody2: "AI output is a draft. It can be wrong and is shown separately from your originals. Nothing is shared with anyone else.",
  consentBody3: "Your files are not used to train AI models.",
  consentAgree: "I agree, continue",
  consentDecline: "Not now",
  // ocr
  aiGenerated: "AI-generated · needs your review",
  reviewed: "Reviewed by you",
  original: "Original",
  extractedText: "Extracted text (editable)",
  approve: "Approve",
  approved: "Approved",
  quotedSource: "Source quote for the selected event",
  // timeline
  rejectedEvents: "suggested event(s) were blocked because their quote was not found in your files.",
  source: "Source",
  remove: "Remove",
  restore: "Restore",
  approveAll: "Approve remaining",
  summary: "Neutral summary",
  summaryHint: "Draft only. Edit freely; no conclusions about any person.",
  saveChanges: "Save changes",
  saved: "Saved",
  noTimeline: "No timeline yet. Organise your evidence first.",
  eventDate: "Date",
  eventText: "Event",
  // report
  reportTitle: "Incident record",
  preview: "Preview",
  exportPdf: "Export PDF",
  jurisdiction: "Country",
  onlyApproved: "Only approved events and your reviewed summary are included.",
  nothingApproved: "No approved events yet. Approve events on the Timeline page first.",
  userAccount: "Account in the user's own words",
  chronology: "Chronology",
  evidenceIndex: "Evidence index",
  reviewNote: "Review note",
  reviewNoteText:
    "Sections marked as AI-assisted were drafted from the user's own files and reviewed/edited by the user before export. This is a user-prepared document, not an official police report or legal opinion, and is not guaranteed to be accepted as evidence.",
  preparedOn: "Prepared on",
  confidential: "Confidential – prepared by the user",
  // delete
  deleteIncident: "Delete record",
  deleteConfirm: "Delete this record and all its files permanently?",
  deleteYes: "Yes, delete",
  // resources
  resourcesIntro: "Official and support contacts. Check the source link; numbers can change.",
  verified: "Last verified",
  sourceLink: "Source",
  pkPending: "Pakistan entries are being verified and will appear here.",
  notEmergency: "This app is not an emergency service. If you are in immediate danger, call your local emergency number.",
  res_emergency: "Emergency",
  res_police: "Police",
  res_cybercrime: "Cybercrime",
  res_legal_aid: "Legal aid",
  res_support: "Support",
  // misc
  loading: "Loading…",
  error: "Something went wrong",
  back: "Back",
  footer: "Demo uses synthetic data only. Not legal advice.",
  ...en2,
};

export type Key = keyof typeof en;

const bn: Record<Key, string> = {
  appName: "SheEvidence",
  tagline: "আপনার ব্যক্তিগত নোট ও রেকর্ড, আপনার নিয়ন্ত্রণে।",
  quickExit: "দ্রুত বের হন",
  signOut: "সাইন আউট",
  incidents: "আমার রেকর্ড",
  resources: "সহায়তা ও তথ্য",
  demoBanner: "ডেমো মোড: তথ্য শুধু এই ব্রাউজারে থাকে। শুধু কৃত্রিম (সিনথেটিক) ফাইল ব্যবহার করুন।",
  signIn: "সাইন ইন",
  signUp: "অ্যাকাউন্ট খুলুন",
  email: "ইমেইল",
  password: "পাসওয়ার্ড",
  continueDemo: "ডেমো অ্যাকাউন্ট দিয়ে চালিয়ে যান",
  haveAccount: "অ্যাকাউন্ট আছে? সাইন ইন করুন",
  noAccount: "নতুন? অ্যাকাউন্ট খুলুন",
  checkEmail: "ইমেইল দেখে অ্যাকাউন্ট নিশ্চিত করুন, তারপর সাইন ইন করুন।",
  newIncident: "নতুন রেকর্ড",
  noIncidents: "এখনো কোনো রেকর্ড নেই। এখানে যা যোগ করবেন তা শুধু আপনিই দেখতে পাবেন।",
  title: "সাধারণ শিরোনাম",
  titleHint: "নিরপেক্ষ কিছু লিখুন, যেমন “নোট – নভেম্বর”।",
  category: "ধরন",
  occurredAt: "কখন ঘটেছে?",
  precision: "তারিখ কতটা নিশ্চিত",
  narrative: "কী ঘটেছে, আপনার নিজের ভাষায়",
  narrativeHint: "ঐচ্ছিক। এখন বাদ দিয়ে পরে লিখতে পারেন।",
  save: "সংরক্ষণ",
  cancel: "বাতিল",
  saving: "সংরক্ষণ হচ্ছে…",
  created: "তৈরি",
  open: "খুলুন",
  cat_harassment: "হয়রানি",
  cat_threats: "হুমকি বা জবরদস্তি",
  cat_digital_abuse: "ডিজিটাল নির্যাতন",
  cat_fraud: "প্রতারণা",
  cat_workplace: "কর্মক্ষেত্র বা প্রতিষ্ঠান",
  cat_other: "অন্যান্য",
  prec_exact: "নির্দিষ্ট",
  prec_approximate: "আনুমানিক",
  prec_unknown: "অজানা",
  evidence: "প্রমাণ",
  dropHere: "ফাইল এখানে টেনে আনুন বা ক্লিক করে বেছে নিন",
  dropHint: "PNG, JPG, WEBP বা PDF · সর্বোচ্চ ১০ MB · মূল ফাইল কখনো বদলানো হয় না",
  hashing: "ফিঙ্গারপ্রিন্ট তৈরি হচ্ছে…",
  uploading: "আপলোড হচ্ছে…",
  fileType: "ধরন",
  fileSize: "আকার",
  uploadedAt: "আপলোডের সময়",
  hashBrowser: "SHA-256 (আপনার ব্রাউজার)",
  hashServer: "SHA-256 (সার্ভার)",
  hashMatch: "ফিঙ্গারপ্রিন্ট মিলেছে",
  hashMismatch: "ফিঙ্গারপ্রিন্ট মেলেনি",
  hashNote: "ফিঙ্গারপ্রিন্ট দেখায় আপলোডের পর ফাইলটি বদলায়নি। ফাইলটি কবে তৈরি হয়েছে তা প্রমাণ করে না।",
  badType: "এই ধরনের ফাইল অনুমোদিত নয়।",
  tooBig: "ফাইলটি ১০ MB-এর বেশি।",
  viewOriginal: "মূল ফাইল দেখুন",
  organize: "প্রমাণ গুছিয়ে নিন",
  organizing: "গোছানো হচ্ছে…",
  organizeHint: "লেখা বের করে একটি সময়রেখা প্রস্তাব করে। সবকিছু আপনি যাচাই করবেন।",
  ocrReview: "বের করা লেখা যাচাই",
  timeline: "সময়রেখা",
  report: "রিপোর্ট",
  noEvidence: "আগে অন্তত একটি ফাইল যোগ করুন।",
  consentTitle: "AI প্রক্রিয়াকরণের আগে",
  consentBody1: "লেখা পড়া ও তারিখ প্রস্তাবের জন্য আপনার ফাইল আমাদের সার্ভারের মাধ্যমে একটি AI সেবায় পাঠানো হবে।",
  consentBody2: "AI-এর ফলাফল একটি খসড়া। এতে ভুল থাকতে পারে এবং তা মূল ফাইল থেকে আলাদা দেখানো হয়। অন্য কারো সাথে কিছু শেয়ার করা হয় না।",
  consentBody3: "আপনার ফাইল দিয়ে AI মডেল প্রশিক্ষণ দেওয়া হয় না।",
  consentAgree: "আমি সম্মত, চালিয়ে যান",
  consentDecline: "এখন না",
  aiGenerated: "AI-তৈরি · আপনার যাচাই প্রয়োজন",
  reviewed: "আপনি যাচাই করেছেন",
  original: "মূল ফাইল",
  extractedText: "বের করা লেখা (সম্পাদনযোগ্য)",
  approve: "অনুমোদন",
  approved: "অনুমোদিত",
  quotedSource: "নির্বাচিত ঘটনার উৎস উদ্ধৃতি",
  rejectedEvents: "টি প্রস্তাবিত ঘটনা বাদ দেওয়া হয়েছে, কারণ উদ্ধৃতিটি আপনার ফাইলে পাওয়া যায়নি।",
  source: "উৎস",
  remove: "বাদ দিন",
  restore: "ফিরিয়ে আনুন",
  approveAll: "বাকিগুলো অনুমোদন",
  summary: "নিরপেক্ষ সারাংশ",
  summaryHint: "শুধু খসড়া। ইচ্ছেমতো বদলান; কারো সম্পর্কে কোনো সিদ্ধান্ত নয়।",
  saveChanges: "পরিবর্তন সংরক্ষণ",
  saved: "সংরক্ষিত",
  noTimeline: "এখনো সময়রেখা নেই। আগে প্রমাণ গুছিয়ে নিন।",
  eventDate: "তারিখ",
  eventText: "ঘটনা",
  reportTitle: "ঘটনার রেকর্ড",
  preview: "প্রিভিউ",
  exportPdf: "PDF এক্সপোর্ট",
  jurisdiction: "দেশ",
  onlyApproved: "শুধু অনুমোদিত ঘটনা ও আপনার যাচাই করা সারাংশ অন্তর্ভুক্ত হয়।",
  nothingApproved: "এখনো কোনো অনুমোদিত ঘটনা নেই। আগে সময়রেখা পাতায় অনুমোদন দিন।",
  userAccount: "ব্যবহারকারীর নিজের ভাষায় বিবরণ",
  chronology: "ঘটনাক্রম",
  evidenceIndex: "প্রমাণের তালিকা",
  reviewNote: "যাচাই নোট",
  reviewNoteText:
    "AI-সহায়তায় তৈরি অংশগুলো ব্যবহারকারীর নিজের ফাইল থেকে খসড়া করা এবং এক্সপোর্টের আগে ব্যবহারকারী যাচাই/সম্পাদনা করেছেন। এটি ব্যবহারকারীর প্রস্তুত করা নথি, কোনো সরকারি পুলিশ রিপোর্ট বা আইনি মতামত নয়, এবং প্রমাণ হিসেবে গৃহীত হওয়ার নিশ্চয়তা নেই।",
  preparedOn: "প্রস্তুতের তারিখ",
  confidential: "গোপনীয় – ব্যবহারকারীর প্রস্তুত করা",
  deleteIncident: "রেকর্ড মুছুন",
  deleteConfirm: "এই রেকর্ড ও এর সব ফাইল স্থায়ীভাবে মুছবেন?",
  deleteYes: "হ্যাঁ, মুছুন",
  resourcesIntro: "সরকারি ও সহায়তা যোগাযোগ। উৎস লিংক দেখে নিন; নম্বর বদলাতে পারে।",
  verified: "সর্বশেষ যাচাই",
  sourceLink: "উৎস",
  pkPending: "পাকিস্তানের তথ্য যাচাই চলছে, শিগগিরই এখানে দেখা যাবে।",
  notEmergency: "এটি জরুরি সেবা নয়। তাৎক্ষণিক বিপদে থাকলে স্থানীয় জরুরি নম্বরে কল করুন।",
  res_emergency: "জরুরি",
  res_police: "পুলিশ",
  res_cybercrime: "সাইবার অপরাধ",
  res_legal_aid: "আইনি সহায়তা",
  res_support: "সহায়তা",
  loading: "লোড হচ্ছে…",
  error: "কিছু একটা সমস্যা হয়েছে",
  back: "ফিরে যান",
  footer: "ডেমোতে শুধু কৃত্রিম তথ্য ব্যবহার করা হয়েছে। এটি আইনি পরামর্শ নয়।",
  ...bn2,
};

const dicts: Record<Lang, Record<Key, string>> = { en, bn, ur };

interface I18n {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: Key) => string;
}

const Ctx = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem("lang") as Lang | null;
      return saved && saved in dicts ? saved : "en";
    } catch {
      return "en";
    }
  });
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ur" ? "rtl" : "ltr";
    try {
      localStorage.setItem("lang", lang);
    } catch {
      /* ignore */
    }
  }, [lang]);
  return <Ctx.Provider value={{ lang, setLang, t: (k) => dicts[lang][k] }}>{children}</Ctx.Provider>;
}

export function useT() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useT outside I18nProvider");
  return c;
}
