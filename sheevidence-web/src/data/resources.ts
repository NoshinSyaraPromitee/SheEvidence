import type { Resource } from "../lib/types";

// Bangladesh entries checked on 2026-12-12 against the linked sources.
// Re-check each number before the demo; replace news sources with official pages where possible.
// Pakistan entries: Alisba adds these after verification (same shape).
export const MOCK_RESOURCES: Resource[] = [
  {
    id: "bd-999",
    country: "BD",
    category: "emergency",
    organization: "National Emergency Service 999",
    purpose:
      "Immediate danger. Violence, harassment or stalking against women and children is treated as an emergency.",
    contact: "Call 999 (toll-free, 24/7)",
    url: null,
    source_url:
      "https://www.thedailystar.net/supplements/16-days-activism-2025/news/when-danger-strikes-where-can-women-turn-4042526",
    verified_at: "2026-12-12",
  },
  {
    id: "bd-109",
    country: "BD",
    category: "support",
    organization: "National Helpline Centre for Violence Against Women & Children (Ministry of Women and Children Affairs)",
    purpose: "Complaints, information and referral to medical, legal, police and counselling support.",
    contact: "Call 109 (toll-free, 24/7)",
    url: null,
    source_url: "https://www.thedailystar.net/tags/109-helpline-services-bangladesh",
    verified_at: "2026-12-12",
  },
  {
    id: "bd-pcsw",
    country: "BD",
    category: "cybercrime",
    organization: "Police Cyber Support for Women (PCSW), Police Headquarters",
    purpose: "All-women police unit for online harassment, blackmail and other cybercrime against women.",
    contact: "Hotline 01320000888 · cybersupport.women@police.gov.bd",
    url: "https://www.facebook.com/PCSW.PHQ",
    source_url: "https://police.portal.gov.bd/site/page/e0c99d75-d7fc-4ccd-9023-a69df169c483",
    verified_at: "2026-12-12",
  },
  {
    id: "bd-16430",
    country: "BD",
    category: "legal_aid",
    organization: "National Legal Aid Services Organization (NLASO)",
    purpose: "Free government legal advice and aid for people who cannot afford a lawyer.",
    contact: "Call 16430 (toll-free)",
    url: null,
    source_url: "https://www.bssnews.net/others/325726",
    verified_at: "2026-12-12",
  },
  {
    id: "bd-phq-women",
    country: "BD",
    category: "police",
    organization: "Police Headquarters hotline for violence against women",
    purpose: "Harassment, assault, eve-teasing and sexual abuse; 24/7 (launched March 2025).",
    contact: "01320002001 · 01320002002 · 01320002222",
    url: null,
    source_url: "https://www.banglanews24.com/english/national/news/bd/169237.details",
    verified_at: "2026-12-12",
  },
];