// Rule-based stand-ins for the AI features, used by the mock API.
// The real backend may use a model, but must keep the same rule:
// suggest and ask, never invent facts or judge a person.
import type {
  CustodyEvent,
  EvidenceItem,
  Gap,
  Incident,
  IntegrityManifest,
  Pattern,
  ScamFinding,
  ScamSignal,
  TimelineEvent,
  WitnessStatement,
} from "./types";

const has = (text: string, re: RegExp) => re.test(text);

const THREAT = /\b(threat\w*|blackmail\w*|leak\w*)\b|হুমকি|ভয় দেখা|ছবি.*(পাঠিয়ে|ছড়িয়ে)/i;
const WITNESS = /\b(witness\w*|saw it|was there|my (friend|colleague|sister|brother) saw)\b|সাক্ষী|দেখেছে/i;
const MONEY = /\b(taka|tk|bdt|money|payment|paid|send \d+|bkash|nagad|rocket|transfer\w*)\b|টাকা|বিকাশ|নগদ/i;
const RECEIPT = /\b(receipt|transaction|trx|txn)\b|রসিদ|লেনদেন/i;
const CONTACT = /\b(call\w*|messag\w*|text\w*|dm|inbox|follow\w*)\b|ফোন|মেসেজ|কল/i;

export function detectGaps(
  inc: Incident,
  evidence: EvidenceItem[],
  ocrText: string,
  events: TimelineEvent[],
  witness: WitnessStatement[],
): Gap[] {
  const gaps: Gap[] = [];
  const all = `${inc.narrative}\n${ocrText}`;
  if (evidence.length === 0) gaps.push({ kind: "no_evidence", detail: null });
  if (has(inc.narrative, THREAT) && evidence.length === 0) gaps.push({ kind: "threat_no_message", detail: null });
  if (inc.date_precision === "unknown" || !inc.occurred_at) gaps.push({ kind: "date_unclear", detail: null });
  if (has(inc.narrative, WITNESS) && witness.length === 0) gaps.push({ kind: "witness_no_account", detail: null });
  if (has(all, MONEY) && !has(all, RECEIPT)) gaps.push({ kind: "money_no_record", detail: null });

  const dates = events
    .filter((e) => e.review_status !== "removed" && e.date)
    .map((e) => e.date!.slice(0, 10))
    .sort();
  for (let i = 1; i < dates.length; i++) {
    const days = (Date.parse(dates[i]) - Date.parse(dates[i - 1])) / 86_400_000;
    if (days > 14) {
      gaps.push({ kind: "timeline_gap", detail: `${dates[i - 1]} → ${dates[i]}` });
      break; // one question is enough; the user can look at the rest
    }
  }
  return gaps;
}

export function findPatterns(incidents: Incident[], textById: Record<string, string>): Pattern[] {
  const text = (i: Incident) => `${i.narrative}\n${textById[i.id] ?? ""}`;
  const patterns: Pattern[] = [];

  const contact = incidents.filter((i) => has(text(i), CONTACT));
  if (contact.length >= 2) patterns.push({ kind: "repeated_contact", incident_ids: contact.map((i) => i.id), detail: String(contact.length) });

  const money = incidents.filter((i) => has(text(i), MONEY));
  if (money.length >= 2) patterns.push({ kind: "financial_requests", incident_ids: money.map((i) => i.id), detail: String(money.length) });

  // Threats per 30-day window: compare the latest window with the one before.
  const threatDates = incidents
    .filter((i) => i.category === "threats" || has(text(i), THREAT))
    .map((i) => ({ id: i.id, t: Date.parse(i.occurred_at ?? i.created_at) }));
  if (threatDates.length >= 3) {
    const latest = Math.max(...threatDates.map((d) => d.t));
    const recent = threatDates.filter((d) => d.t > latest - 30 * 86_400_000);
    const before = threatDates.filter((d) => d.t <= latest - 30 * 86_400_000 && d.t > latest - 60 * 86_400_000);
    if (recent.length > before.length) {
      patterns.push({ kind: "threats_increasing", incident_ids: threatDates.map((d) => d.id), detail: `${before.length} → ${recent.length}` });
    }
  }

  // Accounts are only ever the ones the user typed in; we never guess identities.
  const byAccount = new Map<string, string[]>();
  for (const i of incidents) {
    for (const a of i.involved_accounts ?? []) {
      const key = a.trim().toLowerCase();
      if (key) byAccount.set(key, [...(byAccount.get(key) ?? []), i.id]);
    }
  }
  for (const [account, ids] of byAccount) {
    if (ids.length >= 2) patterns.push({ kind: "same_account", incident_ids: ids, detail: account });
  }
  return patterns;
}

const SCAM_RULES: Record<ScamSignal, RegExp> = {
  advance_payment: /[^.\n]*\b(registration fee|processing fee|security deposit|training fee|pay (?:first|in advance|upfront)|advance payment)\b[^.\n]*|[^।\n]*(জামানত|অগ্রিম|রেজিস্ট্রেশন ফি)[^।\n]*/i,
  unclear_employer: /[^.\n]*\b(confidential (?:company|client)|reputed (?:company|organi[sz]ation)|multinational company|company name will be)\b[^.\n]*/i,
  unrealistic_pay: /[^.\n]*\b(earn|salary|income)\b[^.\n]*\b(\d{2,3},?000|lakh|per day|daily|from home)\b[^.\n]*/i,
  sensitive_documents: /[^.\n]*\b(nid|national id|passport|bank (?:details|account)|otp|pin|photo of (?:you|yourself))\b[^.\n]*|[^।\n]*(এনআইডি|জাতীয় পরিচয়পত্র|পাসপোর্ট|ওটিপি)[^।\n]*/i,
  pressure: /[^.\n]*\b(today only|within 24 hours|limited seats|urgent(?:ly)?|last chance|immediately)\b[^.\n]*/i,
  off_platform: /[^.\n]*\b(whatsapp|telegram|imo|gmail\.com|yahoo\.com)\b[^.\n]*/i,
};

export function explainScam(text: string): ScamFinding[] {
  const out: ScamFinding[] = [];
  for (const [signal, re] of Object.entries(SCAM_RULES) as [ScamSignal, RegExp][]) {
    const m = text.match(re);
    if (m) out.push({ signal, quote: m[0].trim().slice(0, 200) });
  }
  return out;
}

export function buildManifest(incident: Incident, evidence: EvidenceItem[], custody: CustodyEvent[]): IntegrityManifest {
  return {
    manifest_version: "1",
    generated_at: new Date().toISOString(),
    incident_ref: incident.id.slice(0, 8),
    hash_algorithm: "SHA-256",
    files: evidence.map((e) => ({
      evidence_id: e.id,
      original_filename: e.original_filename,
      mime: e.mime,
      size_bytes: e.size,
      sha256: e.sha256_server ?? e.sha256_client,
      uploaded_at: e.uploaded_at,
      history: custody
        .filter((c) => c.evidence_id === e.id)
        .sort((a, b) => a.at.localeCompare(b.at))
        .map(({ action, at, detail }) => ({ action, at, detail })),
    })),
    how_to_verify:
      "Compute the SHA-256 of the received file (Windows: certutil -hashfile FILE SHA256; macOS/Linux: shasum -a 256 FILE) and compare it with the sha256 value here. Equal values mean the file is byte-for-byte the one stored at upload.",
    limitations:
      "A matching hash shows the file has not changed since it was uploaded to SheEvidence. It does not prove the file is genuine or when it was originally created.",
  };
}
