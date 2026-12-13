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
  tagline: "Your private notes. Only you can see them.",
  quickExit: "Quick exit",
  signOut: "Sign out",
  incidents: "My records",
  resources: "Get help",
  demoBanner: "Test mode: your data stays on this device only.",
  // auth
  signIn: "Sign in",
  signUp: "Create account",
  email: "Email",
  password: "Password",
  continueDemo: "Continue",
  haveAccount: "Have an account? Sign in",
  noAccount: "New here? Create an account",
  checkEmail: "We sent you an email. Open it to confirm, then sign in.",
  // incidents
  newIncident: "New record",
  noIncidents: "No records yet. Only you can see what you add here.",
  title: "Title",
  titleHint: "Use a plain title that doesn't say what happened, like “Notes – Nov”.",
  category: "Type",
  occurredAt: "When did it happen?",
  precision: "How sure are you of the date?",
  narrative: "What happened? Write it your way.",
  narrativeHint: "You can skip this and write it later.",
  save: "Save",
  cancel: "Cancel",
  saving: "Saving…",
  created: "Made on",
  open: "Open",
  // categories
  cat_harassment: "Harassment",
  cat_threats: "Threats or pressure",
  cat_digital_abuse: "Online abuse",
  cat_fraud: "Scam or cheating",
  cat_workplace: "At work or school",
  cat_other: "Other",
  // precision
  prec_exact: "Sure",
  prec_approximate: "Not fully sure",
  prec_unknown: "Don't know",
  // evidence
  evidence: "Proof",
  dropHere: "Drop files here, or tap to choose",
  dropHint: "Photos or PDF · up to 10 MB · we never change your files",
  hashing: "Checking file…",
  uploading: "Uploading…",
  fileType: "Type",
  fileSize: "Size",
  uploadedAt: "Added on",
  hashBrowser: "File code (your device)",
  hashServer: "File code (our server)",
  hashMatch: "File not changed",
  hashMismatch: "File may have changed",
  hashNote: "The file code shows the file has not changed since you added it. It does not show when the file was made.",
  badType: "This kind of file can't be added.",
  tooBig: "This file is bigger than 10 MB.",
  viewOriginal: "See the file",
  // processing
  organize: "Sort my proof",
  organizing: "Sorting…",
  organizeHint: "Reads the text in your files and puts events in order. You check everything.",
  ocrReview: "Check the text",
  timeline: "What happened when",
  report: "Report",
  noEvidence: "Add at least one file first.",
  // consent
  consentTitle: "Before AI reads your files",
  consentBody1: "Your files go through our server to an AI tool. It reads the text and finds dates.",
  consentBody2: "What the AI gives is only a draft. It can be wrong. Your own files stay as they are. No one else sees them.",
  consentBody3: "Your files are not used to teach the AI.",
  consentAgree: "OK, go ahead",
  consentDecline: "Not now",
  // ocr
  aiGenerated: "Made by AI · please check",
  reviewed: "Checked by you",
  original: "Your file",
  extractedText: "Text from the file (you can fix it)",
  approve: "Looks right",
  approved: "Checked",
  quotedSource: "Where this event comes from",
  // timeline
  rejectedEvents: "event(s) were left out because we could not find them in your files.",
  source: "From",
  remove: "Remove",
  restore: "Bring back",
  approveAll: "Mark the rest as right",
  summary: "Short summary",
  summaryHint: "Only a draft. Change anything. It does not blame anyone.",
  saveChanges: "Save changes",
  saved: "Saved",
  noTimeline: "Nothing here yet. First tap “Sort my proof”.",
  eventDate: "Date",
  eventText: "What happened",
  // report
  reportTitle: "Record of what happened",
  preview: "Preview",
  exportPdf: "Save as PDF",
  jurisdiction: "Country",
  onlyApproved: "Only the parts you checked go in the report.",
  nothingApproved: "You haven't checked any events yet. Check them on the “What happened when” page.",
  userAccount: "In my own words",
  chronology: "Events in order",
  evidenceIndex: "List of files",
  reviewNote: "Please note",
  reviewNoteText:
    "Parts marked “AI” were drafted from the person's own files, then checked and fixed by them. This is not a police report or legal advice. It may or may not be accepted as proof.",
  preparedOn: "Made on",
  confidential: "Private – made by the user",
  // delete
  deleteIncident: "Delete record",
  deleteConfirm: "Delete this record and all its files forever?",
  deleteYes: "Yes, delete",
  // resources
  resourcesIntro: "Phone numbers and places that can help. Numbers can change, so check the source.",
  verified: "Checked on",
  sourceLink: "Source",
  pkPending: "Help numbers for Pakistan are being checked. They will be here soon.",
  notEmergency: "This app can't send help. If you are in danger now, call your emergency number.",
  res_emergency: "Emergency",
  res_police: "Police",
  res_cybercrime: "Online crime",
  res_legal_aid: "Free legal help",
  res_support: "Support",
  // misc
  loading: "Loading…",
  error: "Something went wrong",
  back: "Back",
  footer: "This is not legal advice.",
  ...en2,
};

export type Key = keyof typeof en;

const bn: Record<Key, string> = {
  appName: "SheEvidence",
  tagline: "আপনার গোপন নোট। শুধু আপনিই দেখতে পান।",
  quickExit: "দ্রুত বের হন",
  signOut: "বের হন",
  incidents: "আমার রেকর্ড",
  resources: "সাহায্য নিন",
  demoBanner: "পরীক্ষা মোড: আপনার তথ্য শুধু এই ডিভাইসেই থাকে।",
  signIn: "ঢুকুন",
  signUp: "অ্যাকাউন্ট খুলুন",
  email: "ইমেইল",
  password: "পাসওয়ার্ড",
  continueDemo: "চালিয়ে যান",
  haveAccount: "অ্যাকাউন্ট আছে? ঢুকুন",
  noAccount: "নতুন? অ্যাকাউন্ট খুলুন",
  checkEmail: "আপনাকে একটি ইমেইল পাঠানো হয়েছে। সেটা খুলে নিশ্চিত করুন, তারপর ঢুকুন।",
  newIncident: "নতুন রেকর্ড",
  noIncidents: "এখনো কোনো রেকর্ড নেই। এখানে যা রাখবেন, শুধু আপনিই দেখবেন।",
  title: "নাম",
  titleHint: "এমন নাম দিন যাতে কী হয়েছে বোঝা না যায়, যেমন “নোট – নভেম্বর”।",
  category: "ধরন",
  occurredAt: "কবে হয়েছে?",
  precision: "তারিখটা কতটা নিশ্চিত?",
  narrative: "কী হয়েছে? নিজের মতো করে লিখুন।",
  narrativeHint: "চাইলে এখন বাদ দিয়ে পরে লিখতে পারেন।",
  save: "রাখুন",
  cancel: "বাতিল",
  saving: "রাখা হচ্ছে…",
  created: "তৈরি",
  open: "খুলুন",
  cat_harassment: "হয়রানি",
  cat_threats: "হুমকি বা চাপ",
  cat_digital_abuse: "অনলাইনে হয়রানি",
  cat_fraud: "প্রতারণা",
  cat_workplace: "কাজের জায়গা বা স্কুল-কলেজ",
  cat_other: "অন্যান্য",
  prec_exact: "নিশ্চিত",
  prec_approximate: "পুরো নিশ্চিত না",
  prec_unknown: "জানি না",
  evidence: "প্রমাণ",
  dropHere: "ফাইল এখানে টেনে আনুন, বা চাপ দিয়ে বেছে নিন",
  dropHint: "ছবি বা PDF · ১০ MB পর্যন্ত · আপনার ফাইল কখনো বদলানো হয় না",
  hashing: "ফাইল যাচাই হচ্ছে…",
  uploading: "আপলোড হচ্ছে…",
  fileType: "ধরন",
  fileSize: "আকার",
  uploadedAt: "যোগ করা হয়েছে",
  hashBrowser: "ফাইল কোড (আপনার ডিভাইস)",
  hashServer: "ফাইল কোড (আমাদের সার্ভার)",
  hashMatch: "ফাইল বদলায়নি",
  hashMismatch: "ফাইল হয়তো বদলেছে",
  hashNote: "ফাইল কোড দেখায় যে যোগ করার পর ফাইলটি বদলায়নি। ফাইলটি কবে তৈরি হয়েছে তা দেখায় না।",
  badType: "এই ধরনের ফাইল যোগ করা যায় না।",
  tooBig: "ফাইলটি ১০ MB-এর চেয়ে বড়।",
  viewOriginal: "ফাইল দেখুন",
  organize: "প্রমাণ গুছিয়ে নিন",
  organizing: "গোছানো হচ্ছে…",
  organizeHint: "ফাইলের লেখা পড়ে ঘটনাগুলো ক্রমমতো সাজায়। সবকিছু আপনি যাচাই করবেন।",
  ocrReview: "লেখা মিলিয়ে নিন",
  timeline: "কবে কী হয়েছে",
  report: "রিপোর্ট",
  noEvidence: "আগে অন্তত একটি ফাইল যোগ করুন।",
  consentTitle: "AI আপনার ফাইল পড়ার আগে",
  consentBody1: "আপনার ফাইল আমাদের সার্ভার হয়ে একটি AI টুলে যাবে। সেটি লেখা পড়বে আর তারিখ খুঁজবে।",
  consentBody2: "AI যা দেয় তা শুধু খসড়া। ভুল হতে পারে। আপনার আসল ফাইল যেমন আছে তেমনই থাকে। আর কেউ দেখে না।",
  consentBody3: "আপনার ফাইল দিয়ে AI-কে শেখানো হয় না।",
  consentAgree: "ঠিক আছে, শুরু করুন",
  consentDecline: "এখন না",
  aiGenerated: "AI-এর তৈরি · একবার দেখে নিন",
  reviewed: "আপনি দেখেছেন",
  original: "আপনার ফাইল",
  extractedText: "ফাইলের লেখা (ঠিক করে নিতে পারেন)",
  approve: "ঠিক আছে",
  approved: "দেখা হয়েছে",
  quotedSource: "এই ঘটনা কোথা থেকে এসেছে",
  rejectedEvents: "টি ঘটনা বাদ দেওয়া হয়েছে, কারণ আপনার ফাইলে সেগুলো পাওয়া যায়নি।",
  source: "কোথা থেকে",
  remove: "বাদ দিন",
  restore: "ফিরিয়ে আনুন",
  approveAll: "বাকিগুলো ঠিক আছে",
  summary: "ছোট সারাংশ",
  summaryHint: "এটা শুধু খসড়া। যা খুশি বদলান। এতে কাউকে দোষ দেওয়া হয় না।",
  saveChanges: "বদল রাখুন",
  saved: "রাখা হয়েছে",
  noTimeline: "এখনো কিছু নেই। আগে “প্রমাণ গুছিয়ে নিন” চাপুন।",
  eventDate: "তারিখ",
  eventText: "কী হয়েছে",
  reportTitle: "যা ঘটেছে তার রেকর্ড",
  preview: "দেখে নিন",
  exportPdf: "PDF হিসেবে রাখুন",
  jurisdiction: "দেশ",
  onlyApproved: "শুধু আপনি যেগুলো দেখে ঠিক বলেছেন, সেগুলোই রিপোর্টে যাবে।",
  nothingApproved: "এখনো কোনো ঘটনা ঠিক বলা হয়নি। “কবে কী হয়েছে” পাতায় গিয়ে দেখে নিন।",
  userAccount: "আমার নিজের কথায়",
  chronology: "ঘটনাগুলো ক্রমমতো",
  evidenceIndex: "ফাইলের তালিকা",
  reviewNote: "খেয়াল রাখুন",
  reviewNoteText:
    "“AI” লেখা অংশগুলো ব্যবহারকারীর নিজের ফাইল থেকে খসড়া করা, পরে তিনি নিজে দেখে ঠিক করেছেন। এটি পুলিশ রিপোর্ট বা আইনি পরামর্শ নয়। প্রমাণ হিসেবে মানা হতেও পারে, না-ও হতে পারে।",
  preparedOn: "তৈরির তারিখ",
  confidential: "গোপন – ব্যবহারকারীর নিজের তৈরি",
  deleteIncident: "রেকর্ড মুছুন",
  deleteConfirm: "এই রেকর্ড আর এর সব ফাইল একেবারে মুছে ফেলবেন?",
  deleteYes: "হ্যাঁ, মুছুন",
  resourcesIntro: "যেসব নম্বর আর জায়গা থেকে সাহায্য পাবেন। নম্বর বদলাতে পারে, তাই উৎস দেখে নিন।",
  verified: "যাচাই করা হয়েছে",
  sourceLink: "উৎস",
  pkPending: "পাকিস্তানের সাহায্যের নম্বর যাচাই করা হচ্ছে। শিগগিরই এখানে থাকবে।",
  notEmergency: "এই অ্যাপ সাহায্য পাঠাতে পারে না। এখন বিপদে থাকলে জরুরি নম্বরে কল করুন।",
  res_emergency: "জরুরি",
  res_police: "পুলিশ",
  res_cybercrime: "অনলাইন অপরাধ",
  res_legal_aid: "বিনা খরচে আইনি সাহায্য",
  res_support: "পাশে থাকা",
  loading: "লোড হচ্ছে…",
  error: "কিছু একটা ভুল হয়েছে",
  back: "পেছনে",
  footer: "এটি আইনি পরামর্শ নয়।",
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
