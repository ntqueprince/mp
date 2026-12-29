/* =========================================================
   PB MAIL HELPER PRO � script.js
   Vanilla JS. No frameworks.
   ========================================================= */

/* ---------- APP STATE ---------- */
const appState = {
  activeTemplateId: null,
  searchQuery: "",
  fieldValues: {},          // { fieldKey: value }
  sectionSelections: {},    // { sectionKey: boolean }
  documents: [],            // for RF template
  nameCorrectionDocs: [],   // for Ownership Transfer Name Correction
  workingMode: false,       // RF
  workingDays: 5,           // RF working mode default
  tatDays: 10,              // RF
  updateDateOffset: 10,     // RF default (+10 calendar days)
  manualText: "",           // REQUEST CLOSURE
  manualTextVisible: false, // REQUEST CLOSURE
  previewEditing: false,
  manualPreviewOverride: null, // if user edits preview directly
  showUpdateDateOptions: false, // RF: reveal exact-date/working-day controls
  showTatOptions: false,        // RF: reveal TAT day controls
  insurerException: false,
  extraNoteActive: false,       // toggle for appending extra note at bottom of any mail
  extraNoteText: "",            // text content for extra note
  extraConcerns: {},
  extraConcernOptions: {},
  concernManagerOpen: false,
  miniPos: null,
  isFloating: false,
  isPiPActive: false,
  emailFolderOpen: false
};

/* =========================================================
   DOCUMENT NAME NORMALIZATION MAP (for RF template)
   ========================================================= */
const CUSTOMER_FORM = "CUSTOMER OPTION FORM";
const DOC_MAP = [
  { keys: ["cof", "customer option form"], out: CUSTOMER_FORM },
  { keys: ["rc", "registration certificate"], out: "REGISTRATION CERTIFICATE" },
  { keys: ["aadhar", "aadhaar", "adhar", "aadhr", "adhaar", "aadhar card", "aadhaar card"], out: "AADHAAR CARD" },
  { keys: ["pan", "pan card"], out: "PAN CARD" },
  { keys: ["dl", "driving license", "driving licence"], out: "DRIVING LICENSE" },
  { keys: ["pyp", "previous year policy"], out: "PREVIOUS YEAR POLICY" },
  { keys: ["cng", "cng invoice"], out: "CNG INVOICE" },
  { keys: ["noc"], out: "NOC" },
  { keys: ["fitness", "fitness certificate"], out: "FITNESS CERTIFICATE" },
  { keys: ["form35", "form 35"], out: "FORM 35" },
  { keys: ["pf", "proposal form", "prosal form", "proposal", "prosal"], out: "PROPOSAL FORM" },
  { keys: ["end", "endt", "endts", "endorsement form", "endt form", "endts form", "endorsement"], out: "ENDORSEMENT FORM" },
  { keys: ["ncb confirmation letter", "ncb confirmation", "ncb letter", "ncb", "no claim bonus"], out: "NO CLAIM BONUS CONFIRMATION LETTER FROM PREVIOUS INSURER" },
  { keys: ["ncb certificate", "no claim bonus certificate"], out: "NO CLAIM BONUS CERTIFICATE" },
  { keys: ["rto", "rto receipt", "rto receipt copy"], out: "RTO RECEIPT" },
  { keys: ["gst", "gst invoice", "gst bill", "gst i"], out: "GST INVOICE" },
  { keys: ["gst certificate", "gst cert", "gst copy", "insured gst", "gst c"], out: "GST CERTIFICATE IN THE NAME OF INSURED" },
  { keys: ["tp", "third party", "third party policy"], out: "THIRD PARTY POLICY" },
  { keys: ["saod", "od", "stand alone own damage", "stand alone own damage policy", "own damage policy"], out: "STAND ALONE OWN DAMAGE (SAOD) POLICY" },
  { keys: ["comp", "compre", "comprehensive", "comprehensive policy"], out: "COMPREHENSIVE POLICY" },
  { keys: ["bund", "bundle", "bundle policy"], out: "BUNDLE POLICY" },
  { keys: ["idv", "insured declared value"], out: "IDV (INSURED DECLARED VALUE)" },
  { keys: ["address", "address proof", "addr", "address proof copy"], out: "ADDRESS PROOF REFLECTING THE EXACT SAME ADDRESS TO BE UPDATED" },
  { keys: ["neft", "bank details", "bank detail", "cancelled cheque", "cheque", "passbook", "bank passbook", "neft details", "cancel"], out: "A CANCELLED CHEQUE OR BANK PASSBOOK OF THE INSURED PERSON AS PER POLICY" },
  { keys: ["zd", "zero dep", "zero depreciation"], out: "ZERO DEPRECIATION" },
  { keys: ["alt", "alt policy", "alternate", "alternate policy", "alternative policy"], out: "ALTERNATE POLICY FOR SAME VEHICLE" },
  { keys: ["cc", "cubic capacity"], out: "CUBIC CAPACITY" },
  { keys: ["mmv", "mv", "make model variant", "model variant", "make model"], out: "MAKE, MODEL & VARIANT DETAILS" }
];

const EXTRA_CONCERN_OPTIONS = [
  { key: "correction", label: "Correction Process" },
  { key: "cancellation", label: "Cancellation" },
  { key: "unnamedPassenger", label: "Unnamed Passenger" }
];

const EXTRA_CONCERN_DEFAULTS = {
  cancellation: {
    documents: false,
    documentList: [],
    details: false,
    detailsText: "",
    consent: false,
    alternate: true,
    includeBundle: false,
    alternateMayBe: false,
    neft: false,
    exactDate: false,
    irdaiNote: false
  },
  correction: {
    chargesInspection: true,
    originalCopy: false,
    ncbNote: false
  },
  unnamedPassenger: {
    option50: true,
    option100: true
  }
};

function documentTitle(text) {
  return text.replace(/\bNO CLAIM BONUS CERTIFICATE\b/gi, "Ncb Certificate")
    .replace(/\S+[@.]\S+|\b[A-Za-z]+\b/g, (word, index) => {
      if (/[.@]/.test(word)) return word;
      if (index && /^(and|or|with|of|the|in|to|for|from|as|per|on|by|a|an)$/i.test(word)) {
        return word.toLowerCase();
      }
      return word[0].toUpperCase() + word.slice(1).toLowerCase();
    });
}

function normalizeDocument(raw) {
  if (!raw) return "";
  // Keep each separator in place so alternatives remain optional in mixed lists.
  const parts = raw.trim().split(/(\band\b|\bor\b|[,;/&])/i);
  let result = "";
  let separator = "";
  for (let i = 0; i < parts.length; i += 2) {
    const doc = normalizeSingleDocument(parts[i].trim());
    if (doc) {
      result += (result ? separator : "") + doc;
      separator = "";
    }
    const token = parts[i + 1];
    if (token) separator += /[,;]/.test(token) ? token + " " : " " + token.toUpperCase() + " ";
  }
  return result.replace(/ +/g, " ");
}

function normalizeSingleDocument(raw) {
  if (!raw) return "";
  const original = raw.trim();
  const key = original.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();

  for (const item of DOC_MAP) {
    if (item.keys.includes(key)) return item.out;
  }

  for (const item of DOC_MAP) {
    for (const docKey of item.keys) {
      if (docKey === "rto" && /\brto stamp(?:ed)?\b/.test(key)) continue;
      const normalizedDocKey = docKey.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
      if (!normalizedDocKey) continue;
      const pattern = new RegExp(`(^|\\s)${escapeRegExp(normalizedDocKey)}(\\s|$)`);
      if (pattern.test(key)) {
        // Expand secondary vehicle fields in combined requests such as "RC with MMV".
        return key.replace(pattern, (_, before, after) => before + item.out + after)
          .replace(/\b(?:cc|mmv|mv)\b/gi, field =>
            DOC_MAP.find(entry => entry.keys.includes(field.toLowerCase())).out)
          .replace(/\s+/g, " ").trim().toUpperCase();
      }
    }
  }

  return original.toUpperCase();
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
/* =========================================================
   INDIAN NUMBER FORMATTING
   ========================================================= */
function cleanAmount(raw) {
  if (raw === null || raw === undefined) return "";
  // Remove Rs, /-, commas, spaces
  let s = String(raw).replace(/rs\.?/ig, "").replace(/\/-/g, "").replace(/,/g, "").trim();
  // Extract first number-like sequence (allow decimal)
  const m = s.match(/[\d]+(?:\.\d+)?/);
  return m ? m[0] : "";
}

function formatIndianNumber(numStr, decimals) {
  if (!numStr) return "";
  const n = parseFloat(numStr);
  if (isNaN(n)) return "";
  let fixed;
  if (decimals !== undefined) {
    fixed = n.toFixed(decimals);
  } else {
    fixed = String(n);
  }
  const parts = fixed.split(".");
  let intPart = parts[0];
  const decPart = parts[1];
  // Indian grouping: last 3 digits, then groups of 2
  const negative = intPart.startsWith("-");
  if (negative) intPart = intPart.slice(1);
  let out;
  if (intPart.length <= 3) {
    out = intPart;
  } else {
    const last3 = intPart.slice(-3);
    const rest = intPart.slice(0, -3);
    const restFmt = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",");
    out = restFmt + "," + last3;
  }
  if (negative) out = "-" + out;
  return decPart !== undefined ? out + "." + decPart : out;
}

/* =========================================================
   DATE HELPERS
   ========================================================= */
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function formatDateDDMonthYYYY(date) {
  const d = String(date.getDate()).padStart(2, "0");
  const m = MONTHS[date.getMonth()];
  const y = date.getFullYear();
  return `${d}-${m}-${y}`;
}
function addDays(base, days) {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

/* =========================================================
   TEMPLATE DEFINITIONS
   ========================================================= */
const mailTemplates = [
  /* ---------- BLANK MAIL ---------- */
  {
    id: "blank_mail",
    header: "BLANK MAIL",
    description: "Compose custom mail with default greeting and reference",
    keywords: ["blank", "custom", "manual", "write", "empty", "compose", "blank mail"],
    type: "dynamic"
  },
  {
    id: "national_double_deduction_email",
    header: "NATIONAL DOUBLE DEDUCTION",
    category: "EMAIL",
    description: "Refund approval mail with settlement sheet attachment",
    keywords: ["national double deduction", "double deduction", "settlement sheet", "duplicate payment", "refund approval"],
    type: "dynamic"
  },
  {
    id: "four_w_order_id_email",
    header: "4W ORDER ID - CHANDAN",
    category: "EMAIL",
    description: "Request issued booking confirmation with BMS PG screenshot",
    keywords: ["4w order id", "chandan", "bms pg", "tech pendency", "issued booking", "policy issued"],
    type: "dynamic"
  },
  {
    id: "sbi_policy_issuance_email",
    header: "SBI POLICY ISSUANCE",
    category: "EMAIL",
    description: "SBI policy issuance request with Aadhaar, PAN, RC and feed file",
    keywords: ["sbi policy issuance", "sbi issuance", "aadhar pan rc feedfile", "aadhaar pan rc feed file", "pb pendency", "sbi policy"],
    type: "dynamic"
  },
  {
    id: "bajaj_excess_refund_email",
    header: "BAJAJ EXCESS REFUND",
    category: "EMAIL",
    description: "Bajaj excess amount approval with settlement sheet",
    keywords: ["bajaj", "bajaj excess refund", "excess refund", "settlement sheet", "excess amount approval", "policy number", "vehicle number"],
    type: "dynamic"
  },
  {
    id: "national_excess_refund_email",
    header: "NATIONAL EXCESS REFUND",
    category: "EMAIL",
    description: "Excess refund approval with settlement details",
    keywords: ["national excess", "excess refund approval", "utr", "settlement date", "premium"],
    type: "dynamic"
  },
  {
    id: "bajaj_double_deduction_email",
    header: "BAJAJ DOUBLE DEDUCTION",
    category: "EMAIL",
    description: "Bajaj double deduction refund approval with settlement sheet",
    keywords: ["bajaj double deduction", "double deduction refund", "same policy refund", "bajaj refund"],
    type: "dynamic"
  },
  /* ---------- DOCS ONLY ---------- */
  {
    id: "docs_only",
    header: "DOCS ONLY",
    description: "Request documents only with optional custom details",
    keywords: ["docs only", "document only", "pending documents", "docs", "request docs"],
    type: "hybrid",
    defaultSelections: {
      greeting: true,
      reference: true,
      docRequestHeader: true,
      documents: true,
      detailsSection: false
    }
  },
  /* ---------- GATEPASS / NATIONAL CANCELLATION ---------- */
  {
    id: "gatepass_national_cancellation",
    header: "GATEPASS / NATIONAL CANCELLATION",
    description: "New vehicle cancellation deductions & gate pass rules builder",
    keywords: ["gatepass", "national cancellation", "gate pass", "deduction", "old policy date", "national", "cancellation", "alternative policy"],
    type: "selectable",
    defaultSelections: {
      dateType: "same",
      gatepassStatus: "not_provided"
    }
  },
  /* ---------- DOCS REQUIRED ---------- */
  {
    id: "docs_required",
    header: "DOCS REQUIRED",
    description: "Request specific documents from customer",
    keywords: ["docs required", "document request", "documents required", "pending documents", "docs", "request documents"],
    type: "hybrid",
    defaultSelections: {
      tat: true,
      charges: true,
      originalCopy: true
    }
  },
  /* ---------- 1. RF ---------- */
  {
    id: "rf",
    header: "RF",
    description: "Request forwarded / endorsement processing mail builder",
    keywords: ["rf", "request forwarded", "forwarded request", "endorsement request", "status update", "tat mail", "forwarded"],
    type: "hybrid",
    defaultSelections: {
      greeting: true,
      reference: true,
      forwarded: false,
      documents: false,
      updateDate: true,
      tat: true,
      charges: true,
      originalCopy: true
    }
  },

  /* ---------- 2. ENDORSEMENT DONE ---------- */
  {
    id: "endts_done",
    header: "ENDORSEMENT DONE",
    description: "Share completed endorsed policy copy",
    keywords: ["endts done", "endorsement copy", "endorsement done", "endorsement completed", "endorsed copy", "endorsement complete", "endts"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request.",
      "",
      "Please find attached the Endorsed soft copy of your policy.",
      "",
      "We request you to kindly keep the Endorsed copy along with your original policy copy for future reference."
    ].join("\n")
  },

  /* ---------- BAJAJ NCB CERTIFICATE ---------- */
  {
    id: "bajaj_ncb_certificate",
    header: "BAJAJ NCB CERTIFICATE",
    description: "Request documents for a Bajaj No Claim Bonus certificate",
    keywords: ["bajaj ncb", "ncb certificate", "bajaj ncb certificate", "ncb retention", "ncb recovery", "ncb transfer", "no claim bonus certificate", "ncb documents"],
    type: "selectable",
    defaultSelections: {
      vehicle: "sold", policy: "ask", tat: true, charges: true
    }
  },
  /* ---------- NCB CONFIRMATION RECEIVED ---------- */
  {
    id: "ncb_received",
    header: "NCB CONFIRMATION LETTER",
    description: "Share received No Claim Bonus confirmation letter",
    keywords: ["ncb received", "ncb confirmation", "ncb letter", "ncb confirmation letter", "ncb letter received", "no claim bonus"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is in reference to your request.",
      "",
      "Please find attached the No Claim Bonus confirmation letter, as requested."
    ].join("\n")
  },

  /* ---------- GST ADDITION NOT POSSIBLE ---------- */
  {
    id: "gst_not_possible",
    header: "GST ADDITION NOT POSSIBLE",
    description: "Informing customer that GST addition/update is not allowed by the insurer post policy issuance",
    keywords: ["gst addition not possible", "gst", "gst update", "gst addition", "gst details", "not possible", "gst mismatch"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request regarding the addition of GST details to your active insurance policy.",
      "",
      "We forwarded your request to the insurance provider for processing. However, the insurer has informed us that as per their guidelines, they do not allow the addition or endorsement of GST details once the policy has been generated and issued. Since this constraint is enforced directly by the insurer, we are unable to make any changes to the tax invoice at this stage.",
      "",
      "We sincerely regret the inconvenience this may cause and appreciate your understanding and cooperation."
    ].join("\n")
  },

  /* ---------- INSURER PORTAL UPDATED ---------- */
  {
    id: "pucc_status",
    header: "PUCC STATUS",
    description: "Explain PUCC status displayed in the app and direct customers to the official portal",
    keywords: ["pucc", "puc", "pucc status", "puc status", "pollution certificate", "pollution under control"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is in reference to your request regarding your vehicle's Pollution Under Control Certificate (PUCC).",
      "",
      "Your PUCC status may appear in the Policybazaar app for reference. Policybazaar does not issue, renew, or update PUCCs. Please check your vehicle's current PUCC status on the official PUCC portal."
    ].join("\n")
  },
  {
    id: "insurer_portal_updated",
    header: "INSURER PORTAL UPDATED",
    description: "Informing customer that their policy is successfully updated on the insurer portal",
    keywords: ["insurer portal updated", "portal update", "insurer portal", "portal", "update check", "updated"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request.",
      "",
      "We are pleased to inform you that your policy has been successfully updated on the insurer's official portal.",
      "",
      "We request you to kindly check the portal to verify the updated status of your policy."
    ].join("\n")
  },

  /* ---------- 3. SF PAYMENT ---------- */
  {
    id: "sf_payment",
    header: "SF PAYMENT",
    description: "Premium shortfall payment link mail",
    keywords: ["sf mail", "sf link", "shortfall", "short fall", "premium shortfall", "payment shortfall", "sf", "idv", "idv confirmation", "new idv"],
    type: "selectable",
    defaultSelections: { confirmIdv: false }
  },

  /* ---------- 4. REFUND DONE ---------- */
  {
    id: "refund_done",
    header: "REFUND DONE",
    description: "Refund processed successfully",
    keywords: ["refund done", "refund successful", "refund sucessful", "refund completed", "refund processed", "refund success", "refund"],
    type: "hybrid",
    defaultSelections: { workingDays: 7, neftRefund: false },
    fields: [
      { key: "amount", label: "Refund Amount", placeholder: "e.g. 5000 or Rs 5000", type: "text" }
    ]
  },

  /* ---------- PAYMENT FAILED REFUND ---------- */
  {
    id: "payment_failed_refund",
    header: "PAYMENT FAILED REFUND",
    description: "Inform customer that failed payment will be refunded within 7 working days",
    keywords: ["payment failed", "failed payment", "payment fail", "payment failure", "refund in 7 days", "same source refund", "source account refund", "refund"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request.",
      "",
      "We would like to inform you that the payment has failed. The amount, if debited, will be refunded to the same source account/payment method within 7 working days."
    ].join("\n")
  },

  /* ---------- 2W VIDEO INSPECTION ---------- */
  {
    id: "two_w_video_inspection",
    header: "2W VIDEO INSPECTION",
    description: "Two-wheeler self-video inspection instructions",
    keywords: ["2w inspection", "2w video", "bike video", "bike inspection", "two wheeler video", "two wheeler inspection", "2 wheeler inspection", "2 wheeler video", "scooter inspection", "self video inspection", "pb inspect"],
    type: "selectable",
    defaultSelections: { reinspection: false, rcNote: false }
  },
  /* ---------- 5. 4W VIDEO INSPECTION ---------- */
  {
    id: "video_inspection",
    header: "4W VIDEO INSPECTION",
    description: "Four-wheeler self-video inspection instructions",
    keywords: ["video", "inspection", "4w video", "video inspection", "inspection video", "4w inspection", "car inspection", "self video", "vehicle video"],
    type: "selectable",
    defaultSelections: { reinspection: false }
  },

  /* ---------- 6. CANCELLATION ---------- */
  {
    id: "cancellation",
    header: "CANCELLATION",
    description: "Post-issuance policy cancellation process",
    keywords: ["cancellation", "cancel", "post issuance cancel", "post issuance cancellation", "post issunce cancel", "post issunce cancellation", "118", "alt policy", "alternate policy", "alternative policy", "alternative", "neft", "refund details", "bank details", "written consent", "cancelled cheque", "bank passbook", "package policy", "documents", "docs", "rc", "pyp", "aadhar", "pan", "dl", "noc", "cng"],
    type: "selectable",
    defaultSelections: { irdaiNote: false, consent: false, nationalSaod: false, alternate: true, alternateMayBe: false, neft: false, documents: false, cancellationExactDate: true }
  },

  {
    id: "duplicate_policy_cancellation",
    header: "DUPLICATE POLICY CANCELLATION",
    description: "Share the insurer's cancellation and refund update when two policies cover the same vehicle",
    keywords: ["duplicate policy cancellation", "duplicate policy", "two policies", "same vehicle", "double insurance", "duplicate policy refund", "shriram"],
    type: "dynamic"
  },

  /* ---------- 7. CHARGEBACK REVERSAL ---------- */
  {
    id: "chargeback",
    header: "CHARGEBACK REVERSAL",
    description: "Request customer to reverse bank chargeback",
    keywords: ["chargeback", "charge back", "reverse chargeback", "chargeback reverse", "bank chargeback", "cb request", "reverse cb"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request.",
      "",
      "We request you to kindly reverse the chargeback request with your respective bank and share the confirmation with us, so that we can process the refund from our end."
    ].join("\n")
  },

  /* ---------- POLICY START PENDING ---------- */
  {
    id: "policy_start_pending",
    header: "POLICY START PENDING",
    description: "Endorsement request can be raised after policy start date",
    keywords: ["policy start", "policy not started", "start date", "before policy start", "endorsement after start", "endorsement not allowed", "request after start", "policy start pending", "endorsement pending", "insurer not allow"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request.",
      "",
      "We would like to inform you that your endorsement request cannot be processed before the policy start date, as the insurance company allows such endorsement requests only after the policy has started.",
      "",
      "We request you to kindly raise the endorsement request once the policy is active.",
      "",
      "We would like to apprise you that the turnaround time for getting the changes made in your policy copy can take up to 10 days.",
      "",
      "We would like to update you that there may be charges and inspection applicable, which shall be communicated to you in future communication.",
      "",
      "If any documents are applicable, we will update you accordingly.",
      "",
      "We request you to kindly keep the Endorsed copy along with your original policy copy for future reference."
    ].join("\n")
  },
  /* ---------- BAJAJ OT ---------- */
  {
    id: "insured_person_change",
    header: "BAJAJ OT",
    description: "Request RC and PF form for new insured person details",
    keywords: ["insured person", "new insured", "insured person change", "new insured person", "rc", "pf", "rc pf", "rc and form", "pf form", "proposal form", "bajaj ot", "bajaj pf", "bajaj proposal form", "ot", "registration certificate", "name transfer"],
    type: "selectable",
    defaultSelections: { rc: true, pf: true }
  },
  /* ---------- CLAIM QUERY ---------- */
  {
    id: "claim_query",
    header: "CLAIM QUERY",
    description: "Share claims department contact details",
    keywords: ["claim", "claims", "claim query", "claims query", "claim department", "claims department", "spotclaims", "spotclaims email", "toll free claim", "claim contact"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is in reference to your request.",
      "",
      "Please share your concern with our claims department at Spotclaims@policybazaar.com or contact us at our toll-free number 1800-258-5881."
    ].join("\n")
  },
  /* ---------- 8. CALL NOT ANSWERED ---------- */
  {
    id: "call_not_answered",
    header: "CALL NOT ANSWERED",
    description: "Request customer to share suitable callback timing",
    keywords: ["call not answered", "not answered", "call unanswered", "callback", "call back", "suitable", "suitable timing", "pending concern", "registered mobile"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "We tried reaching you on the registered mobile no. however, the call was not answered.",
      "",
      "This is with the reference to your request.",
      "",
      "We request you to kindly share the suitable timing to connect with you on your pending concern. Alternatively, you can also reach us at 1800-258-5970."
    ].join("\n")
  },
  /* ---------- POLICY NOT VISIBLE ---------- */
  {
    id: "policy_registered_mobile_login",
    header: "POLICY NOT VISIBLE - REGISTERED MOBILE LOGIN",
    description: "View policy details using the mobile number registered for that policy",
    keywords: ["login", "log in", "registered mobile", "registered mobile number", "registered number", "rmn", "policy details", "policy not showing", "policy not visible", "policy missing", "wrong number", "different mobile number", "other number", "policy nahi dikh rahi"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "We request you to kindly log in using your registered mobile number to access your policy details."
    ].join("\n")
  },
  /* ---------- SHARE YOUR CONCERN ---------- */
  {
    id: "share_your_concern",
    header: "SHARE YOUR CONCERN",
    description: "Request the customer to share complete concern details",
    keywords: ["share concern", "share your concern", "complete concern", "incomplete concern", "concern details", "details of concern", "query details"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your email.",
      "",
      "We request you to kindly share the complete details of your concern so that we may assist you further."
    ].join("\n")
  },
  /* ---------- 8. COMPLETE MISMATCH ---------- */
  {
    id: "complete_mismatch",
    header: "COMPLETE MISMATCH",
    description: "Registration, chassis and engine details all mismatched",
    keywords: ["complete mismatch", "complete miss match", "total mismatch", "total miss match", "mismatch", "missmatch", "miss match", "all details mismatch", "details mismatch", "reg chassis engine mismatch", "complete details mismatch", "multiple mismatch", "multiple miss match"],
    type: "selectable",
    defaultSelections: { includeCancellation: true, correctionCancellationNotPossible: false }
  },

  /* ---------- 9. OD VAHAN ---------- */
  {
    id: "od_vahan",
    header: "OD VAHAN",
    description: "Own Damage policy details do not reflect on M-Parivahan",
    keywords: ["od vahan", "saod vahan", "od mparivahan", "od m parivahan", "mparivahan od", "m parivahan od", "own damage vahan", "own damage mparivahan", "saod mparivahan", "saod m parivahan", "third party vahan", "parivahan od", "m pariavahn", "maparivahan od"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request.",
      "",
      "We would like to inform you that Own Damage (OD) policy details cannot be updated or reflected on M-Parivahan. Only Third-Party policy details are reflected on M-Parivahan.",
      "",
      "We request you to kindly refer to your Third-Party policy details on M-Parivahan."
    ].join("\n")
  },

  /* ---------- 10. VAHAN 7WD ---------- */
  {
    id: "vahan_7wd",
    header: "VAHAN 7WD",
    description: "M-Parivahan / VAHAN update may take up to 7 working days",
    keywords: ["vahan 7wd", "parivahan update", "mparivahan update", "m parivahan update", "parivahan pending", "vahan pending", "vahan update", "tp update", "third party update", "7 working days vahan", "7wd vahan"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request.",
      "",
      "We would like to inform you that the policy update on the M-Parivahan/VAHAN portal may take up to 7 working days from the policy start date. Please note that the processing time is calculated from the policy start date and not from the purchase date.",
      "",
      "Meanwhile, post the policy start date, you may use the soft copy (PDF) of your insurance policy as valid proof of insurance, if required by any concerned authority.",
      "",
      "We appreciate your patience and understanding."
    ].join("\n")
  },

  /* ---------- 11. VAHAN UPDATED ---------- */
  {
    id: "vahan_updated",
    header: "VAHAN UPDATED",
    description: "Policy details already updated on M-Parivahan",
    keywords: ["vahan updated", "mparivahan updated", "m parivahan updated", "policy updated vahan", "vahan done", "mparivahan done", "nextgen mparivahan", "vahan reflect", "policy reflect", "updated parivahan"],
    type: "selectable",
    defaultSelections: { screenshot: true }
  },

  {
    id: "send_document",
    header: "SEND DOCUMENT",
    description: "Share an attached document with the customer",
    keywords: ["send document", "send doc", "attachment", "attach document", "please find attached", "please find an attachment", "share document", "send file"],
    type: "dynamic"
  },
  /* ---------- 12. PA NOMINEE ---------- */
  {
    id: "cpa_purchase",
    header: "CPA PURCHASE",
    description: "Share a purchase link for Compulsory Personal Accident cover",
    keywords: ["cpa purchase", "cpa policy", "cpa link", "buy cpa", "compulsory personal accident cover"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request for Compulsory Personal Accident (CPA) cover.",
      "",
      "You can purchase CPA cover using the link below. Charges apply."
    ].join("\n")
  },
  {
    id: "cpa_already_purchased",
    header: "CPA ALREADY PURCHASED",
    description: "Confirm the existing CPA purchase and attach the policy copy before sending",
    keywords: ["cpa already purchased", "cpa copy", "cpa policy copy", "cpa purchased", "already bought cpa", "existing cpa"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "You have already taken Compulsory Personal Accident (CPA) cover.",
      "",
      "Please find attached a copy of your CPA policy for your reference."
    ].join("\n")
  },
  {
    id: "pa_nominee",
    header: "PA NOMINEE",
    description: "Standalone PA cover nominee details explanation",
    keywords: ["pa nominee", "standalone pa", "stand alone pa", "pa policy", "nominee pa", "nominee details", "separate pa", "pa copy", "personal accident nominee", "sa pa nominee", "cpa", "cpa correction", "cpa nominee", "cpa in progress"],
    type: "selectable",
    defaultSelections: { cpaCorrectionInProgress: false, cpaNomineeAlreadyUpdated: false }
  },

  /* ---------- 13. RENEWAL CONTACT ---------- */
  /* ---------- NOMINEE NOT REQUIRED ---------- */
  {
    id: "nominee_not_required",
    header: "NOMINEE NOT REQUIRED",
    description: "Nominee details not required when no Stand-Alone PA policy is applicable",
    keywords: ["nominee not required", "pa not required", "no pa", "pa nominee not required", "standalone pa not available", "stand alone pa not available", "pa not applicable", "nominee details not required", "nominee not applicable"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request.",
      "",
      "We would like to inform you that there is no Stand-Alone Personal Accident (PA) policy applicable with your vehicle insurance policy.",
      "",
      "Therefore, nominee details are not required and do not impact the vehicle insurance policy.",
      "",
      "We appreciate your understanding in this regard."
    ].join("\n")
  },
  {
    id: "renewal_contact",
    header: "RENEWAL CONTACT",
    description: "Vehicle policy renewal contact details",
    keywords: ["renewal", "renew", "2w renewal", "4w renewal", "two wheeler renewal", "car renewal", "renewal number", "renewal contact", "renewal team", "policy renewal"],
    type: "selectable",
    defaultSelections: { twoW: true, fourW: true }
  },

  /* ---------- 14. DIGILOCKER UPDATE ---------- */
  {
    id: "digilocker",
    header: "DIGILOCKER UPDATE",
    description: "Policy details on DigiLocker or another third-party platform",
    keywords: ["digilocker", "digi locker", "dig locker", "carinfo", "car info", "policy active valid", "active policy", "third party website", "third party platform", "digilocker update", "digi locker update", "policy not showing digilocker", "policy missing digilocker"],
    type: "dynamic",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request.",
      "",
      "Please note that we do not have a provision to update or modify policy details on third-party platforms such as DigiLocker. Therefore, for any concern related to the display, availability, or update of policy details on DigiLocker, we request you to kindly contact DigiLocker Support for further assistance."
    ].join("\n")
  },

  /* ---------- UNNAMED PASSENGER COVER ---------- */
  {
    id: "commercial_passenger_coverage",
    header: "UNNAMED PASSENGER COVER - COMMERCIAL VEHICLE",
    description: "Explain third-party passenger coverage as confirmed by the insurer",
    keywords: ["commercial passenger", "commercial vehicle", "pcv", "unnamed passenger", "third party", "third-party", "tp cover", "passenger carrying vehicle"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request for the addition of unnamed passenger cover.",
      "",
      "We would like to inform you that, as per the insurer, since your vehicle is a commercial passenger-carrying vehicle, the legal liability towards passengers travelling in the vehicle is covered under the applicable Third-Party insurance policy, subject to its terms and conditions.",
      "",
      "In case you have purchased a Standalone Own Damage (SAOD) policy, the aforementioned liability falls under your separate Third-Party insurance policy and is not covered under the SAOD policy.",
      "",
      "Please note that the standard unnamed passenger personal accident cover applicable to private cars is not applicable to commercial passenger-carrying vehicles."
    ].join("\n")
  },
  {
    id: "unnamed_passenger_cover",
    header: "UNNAMED PASSENGER COVER",
    description: "Ask customer to confirm PA cover option for unnamed passengers",
    keywords: ["unnamed passenger cover", "unnamed passenger", "pa unnamed", "pa cover unnamed", "passenger cover", "pa passenger", "sum insured passenger", "50", "100"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "We have received your request for making changes in your policy.",
      "",
      "We request you to kindly confirm the PA cover for unnamed passengers that you wish to opt for:",
      "",
      "1. PA cover for unnamed passengers of Rs. 50/- (excluding GST) for a sum insured value of Rs. 1,00,000/-",
      "",
      "2. PA cover for unnamed passengers of Rs. 100/- (excluding GST) for a sum insured value of Rs. 2,00,000/-",
      "",
      "We would like to apprise you that the turnaround time for getting the changes made in your policy copy can take up to 10 days.",
      "",
      "We would like to update you that there may be charges and inspection applicable, which shall be communicated to you in future communication.",
      "",
      "We request you to kindly keep the Endorsed copy along with your original policy copy for future reference."
    ].join("\n")
  },
  /* ---------- 15. 24HR TAT MAIL ---------- */
  {
    id: "tat_24hr",
    header: "24HR TAT MAIL",
    description: "Apology and status update TAT mail with 24 hours, 24-48 hours, 5 days exact date, and custom options",
    keywords: ["24hr", "24 hr", "24 hours", "24-48hr", "24-48 hours", "5 days", "10 days", "tat mail", "delay", "apology", "apologize", "status update", "working days", "2wd", "5wd", "10wd", "2 working days", "5 working days"],
    type: "dynamic"
  },

  /* ---------- TAT ALREADY SHARED ---------- */
  {
    id: "tat_already_shared",
    header: "TAT ALREADY SHARED",
    description: "Status update mail for received requirements or expedited follow-up",
    keywords: ["tat already shared", "already shared", "earlier communication", "wait tat", "ongoing concern", "already raised", "request processing", "follow up", "followup", "tat wait", "docs received", "expedited", "priority"],
    type: "selectable",
    defaultSelections: {
      mailMode: "docs_received",
      docsReceived: true,
      expedited: false,
      waitTat: true,
      trackingAssurance: false
    }
  },
  /* ---------- CHANGES NOT POSSIBLE ---------- */
  {
    id: "change_not_possible",
    header: "CHANGES NOT POSSIBLE",
    description: "Informing customer that their requested endorsement (IDV, POI, Name, PYP active, Running Claim) cannot be processed",
    keywords: ["changes not possible", "not possible", "idv not possible", "poi not possible", "idv endorsement", "poi change", "rejected", "pyp active", "active pyp", "after expiry", "previous policy active", "pre start", "running claim", "active claim", "claim pending", "claim closure letter"],
    type: "selectable",
    defaultSelections: {
      pypActiveMode: false,
      previousPolicyActiveMode: false,
      idvNotPossible: true,
      reasonThirdParty: true,
      poiNotPossible: false,
      reasonPrevTP: false,
      reasonExpired: false
    }
  },
  /* ---------- 16. ADDRESS CHANGE ---------- */
  {
    id: "address_change",
    header: "ADDRESS CHANGE",
    description: "Request valid address proof for address update",
    keywords: ["address change", "address proof", "new address", "address update", "address correction", "address endorsement", "address modification"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request for an address change in your insurance policy.",
      "",
      "To process the requested endorsement, we kindly request you to share a valid address proof reflecting the exact same address that needs to be updated in the policy.",
      "",
      "Once we receive the correct document matching the requested new address, we will proceed further with your update request.",
      "",
      "We would like to apprise you that the turnaround time for getting the changes made in your policy copy can take up to 10 days.",
      "",
      "We request you to kindly keep the Endorsed copy along with your original policy copy for future reference."
    ].join("\n")
  },

  /* ---------- AS PER RC NO CORRECTION ---------- */
  {
    id: "as_per_rc_no_correction",
    header: "AS PER RC NO CORRECTION",
    description: "Details are already correct as per RC/details available",
    keywords: ["as per rc", "no correction", "already correct", "name correction", "details correct", "updated rc", "supporting documents", "rc correct", "correction not required"],
    type: "selectable",
    defaultSelections: { updatedDocs: false }
  },
  /* ---------- 17. OWNERSHIP TRANSFER ---------- */
  {
    id: "ownership_transfer",
    header: "OWNERSHIP TRANSFER",
    description: "Request documents and new owner details for ownership transfer",
    keywords: ["ownership transfer", "owner transfer", "transfer ownership", "name transfer", "new owner", "ownership", "rc holder", "name correction", "pyp rc holder", "transfer request", "OT", "ot"],
    type: "dynamic"
  },
  /* ---------- 17. REQUEST CLOSURE ---------- */
  {
    id: "request_closure",
    header: "REQUEST CLOSURE",
    description: "Close request after telephonic conversation",
    keywords: ["close request", "request close", "closing request", "closure", "close ticket", "ticket close", "call discussion", "telephonic conversation", "as discussed", "case close", "request closure", "temporary closure", "documents pending", "docs pending", "reopen"],
    type: "dynamic"
  },
  /* ---------- DUPLICATE MAIL ---------- */
  {
    id: "duplicate_mail",
    header: "DUPLICATE MAIL",
    description: "Close request due to duplication under active request",
    keywords: ["duplicate mail", "duplicate request", "duplicate", "already included", "active request", "duplicate processing", "close duplicate", "request close"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request.",
      "",
      "We would like to inform you that the concern raised through this request is already included in an existing active request and is currently under process.",
      "",
      "To ensure efficient handling and avoid duplicate processing, all related concerns will be addressed under the existing active request.",
      "",
      "Accordingly, this request is being closed, and the existing active request will continue to be processed until all applicable concerns are resolved.",
      "",
      "We appreciate your patience and understanding."
    ].join("\n")
  },
  /* ---------- GOOD FEEDBACK ---------- */
  {
    id: "good_feedback",
    header: "GOOD FEEDBACK",
    description: "Thank customer for positive feedback",
    keywords: ["good feedback", "positive feedback", "happy customer", "satisfied", "thank you feedback", "appreciation", "feedback", "good", "positive"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "Thank you for your valuable feedback! We truly appreciate your kind words and your trust in PolicyBazaar.",
      "",
      "Should you need any assistance in the future, please feel free to reach out. We are always happy to help!"
    ].join("\n")
  },
  /* ---------- PAYMENT FAILED ---------- */
  {
    id: "payment_failed",
    header: "PAYMENT FAILED",
    description: "Inform customer about failed transaction and 7 working days refund to source account",
    keywords: ["payment failed", "paymenet falaid", "payment fail", "failed payment", "payment failure", "transaction failed", "payment refund", "failed", "fail", "7 days", "7 working days"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is in reference to your recent transaction.",
      "",
      "Upon checking your payment details, we observed that the transaction has failed.",
      "",
      "We would like to inform you that if any amount has been debited from your account, it will be refunded back to the same source account within 7 working days.",
      "",
      "We appreciate your understanding in this regard."
    ].join("\n")
  },
  /* ---------- CHALLAN / VAHAN UPDATE ---------- */
  {
    id: "challan_vahan_update",
    header: "CHALLAN / VAHAN UPDATE",
    description: "Request RC, Aadhaar, PAN for Vahan update and challan contest/reimbursement process",
    keywords: ["challan", "challan mail", "challan reimbursement", "vahan challan", "traffic challan", "challan update", "challan claim", "upi reimbursement", "challan vahan", "mparivahan challan"],
    type: "selectable",
    defaultSelections: { showExactDate: false }
  },
  /* ---------- BANK STATEMENT ---------- */
  {
    id: "bank_statement",
    header: "BANK STATEMENT",
    description: "Request bank/credit card statement for processed refund confirmation",
    keywords: ["bank statement", "statement", "credit card statement", "refund details", "refund not received", "refund reflection", "statement request", "refund pending", "insurer refund"],
    type: "selectable",
    defaultSelections: { useSharedAccount: false, tatType: "24-48hr" }
  },
  /* ---------- VAS VOUCHER ---------- */
  {
    id: "vas_voucher",
    header: "VAS VOUCHER",
    description: "Share Value Added Service (VAS) voucher and helpline details",
    keywords: ["vas", "value added service", "voucher", "vas voucher", "helpline", "vas number", "service voucher", "avail vas", "gift voucher"],
    type: "selectable",
    defaultSelections: {}
  },
  /* ---------- RUNNING CLAIM ---------- */
  {
    id: "running_claim",
    header: "RUNNING CLAIM",
    description: "Endorsement rejected due to an active running claim on policy",
    keywords: ["running claim", "active claim", "claim pending", "claim settlement", "claim closure letter", "endorsement claim", "claim settlement letter", "claim process"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request regarding the endorsement of your insurance policy.",
      "",
      "We would like to inform you that your request cannot be processed at this stage due to an active, ongoing claim on your policy. The insurance company can process endorsement requests only after the current claim is closed.",
      "",
      "We kindly request you to raise a fresh endorsement request once your claim is closed, along with a copy of the Claim Closure Letter (if applicable).",
      "",
      "We sincerely regret any inconvenience caused and appreciate your understanding in this regard."
    ].join("\n")
  },
  /* ---------- DND ACTIVATED ---------- */
  {
    id: "dnd_activated",
    header: "DND ACTIVATED",
    description: "Informing customer that DND service has been activated within 24 hours upon request for data deletion",
    keywords: ["dnd", "do not disturb", "data deletion", "delete data", "delete personal data", "erase data", "dnd activated", "dnd service"],
    type: "fixed",
    body: [
      "Greetings from Policybazaar.com!",
      "",
      "This is in reference to your request regarding the deletion of personal data.",
      "",
      "While we are unable to erase all personal data as it is necessary for our records, we have successfully initiated the Do Not Disturb (DND) service for your mobile number.",
      "",
      "The DND service will be activated within the next 24 hours."
    ].join("\n")
  },
  /* ---------- SBI OT ---------- */
  {
    id: "sbi_ot",
    header: "SBI OT",
    description: "SBI Ownership Transfer with PA Cover declaration and shortfall payment options",
    keywords: ["sbi ot", "sbi ownership transfer", "sbi", "pa declaration", "shortfall 50", "pa cover owner driver", "sbi shortfall"],
    type: "hybrid",
    defaultSelections: {
      clarification: false,
      docsDetailsSection: true,
      newOwnerDetails: true,
      paCoverSection: true,
      ownershipDeclaration: true,
      shortfallPayment: false,
      tat: true,
      charges: true,
      inspection: true,
      originalCopy: true
    }
  },
  /* ---------- BAJAJ ZERO DEP ---------- */
  {
    id: "bajaj_zero_dep",
    header: "BAJAJ ZERO DEP",
    description: "Zero Depreciation cover mentioned as Eco Assure - Repair Protection",
    keywords: ["bajaj zero dep", "zd included", "zd", "zero depreciation", "zero dep", "eco assure", "eco repair", "repair protection", "bajaj repair", "preferred repair workshop", "preferred workshop", "zd query", "claim assistance", "service assistance"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request.",
      "",
      "We would like to inform you that the Zero Depreciation cover is included in your policy and is referred to as \"Eco Assure - Repair Protection\".",
      "",
      "Please note that the Eco Repair cover is applicable only at Bajaj General Preferred Repair Workshops with refurbished parts.",
      "",
      "For any further service-related assistance, you may contact our service team at 1800-258-5970 or write to us at CARE@POLICYBAZAAR.COM.",
      "",
      "For any claim-related assistance, you may contact our claims department at Spotclaims@policybazaar.com or call our toll-free number 1800-258-5881."
    ].join("\n")
  },
  /* ---------- ZD VIDEO ---------- */
  {
    id: "zd_video",
    header: "ZD VIDEO",
    description: "Video inspection approved for validation",
    keywords: ["zd video", "zd video inspection", "zero dep video", "video approved", "inspection approved", "zd approved", "zero depreciation video"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your recent request.",
      "",
      "We are pleased to inform you that your video inspection has been successfully approved for validation."
    ].join("\n")
  },
  /* ---------- M PARIVAHAN MAIL ---------- */
  {
    id: "m_parivahan_mail",
    header: "M PARIVAHAN MAIL",
    description: "M-Parivahan / VAHAN policy update request builder with documents & TAT options",
    keywords: ["m parivahan mail", "mparivahan mail", "parivahan mail", "m parivahan", "vahan mail", "mparivahan", "parivahan update", "vahan update", "parivahan status", "tp parivahan"],
    type: "hybrid",
    defaultSelections: {
      greeting: true,
      reference: true,
      forwarded: false,
      documents: false,
      tat: true,
      showExactDate: true
    }
  },
  /* ---------- RSA REIMBURSEMENT ---------- */
  {
    id: "rsa_reimbursement",
    header: "RSA REIMBURSEMENT",
    description: "Roadside Assistance (RSA) reimbursement case escalation update mail",
    keywords: ["rsa reimbursement", "rsa", "roadside assistance", "reimbursement", "rsa claim", "rsa status", "roadside assistance reimbursement", "rsa escalation"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request regarding your Roadside Assistance (RSA) reimbursement.",
      "",
      "We have escalated your case to the concerned department for review. Our team is actively processing it, and you will receive an update within the next 24 to 48 hours.",
      "",
      "We appreciate your patience while we work on resolving this for you."
    ].join("\n")
  },
  /* ---------- TOPUP NOT POSSIBLE ---------- */
  {
    id: "topup_not_possible",
    header: "TOPUP NOT POSSIBLE",
    description: "Top-up not possible, plan can be changed from Limited Kilometer to regular plan",
    keywords: ["topup not possible", "top up not possible", "topup", "top up", "payd", "payd to regular", "limited kilometer", "limited kilometer to regular", "plan change", "topup change", "top up change", "payd plan", "regular plan"],
    type: "selectable",
    defaultSelections: { showExactDate: false, odometerPhoto: false }
  },
  /* ---------- KM TOP UP REQUEST ---------- */
  {
    id: "km_topup_request",
    header: "KM TOP UP REQUEST",
    description: "Kilometer top-up confirmation (2k to 6k KM), TAT, charges & inspection",
    keywords: ["km top up", "km topup", "top up request", "topup request", "kilometer top up", "top up", "topup", "2000 km", "3000 km", "4000 km", "5000 km", "6000 km", "shriram top up", "payd top up", "payd km"],
    type: "selectable",
    defaultSelections: {
      showExactDate: false,
      tat: true,
      charges: true,
      originalCopy: true,
      odometerPhoto: false
    }
  },
  /* ---------- ENDORSEMENT TAT ---------- */
  {
    id: "endorsement_tat",
    header: "ENDORSEMENT TAT",
    description: "Endorsement turnaround time and charges/inspection notice",
    keywords: ["endorsement tat", "tat mail", "turnaround time", "charges and inspection", "under process", "10 days", "endorsement under process", "tat"],
    type: "fixed",
    body: [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request.",
      "",
      "We would like to apprise you that the turnaround time for getting the changes made in your policy copy can take up to 10 days.",
      "",
      "We would like to update you that there may be charges and inspection applicable, which shall be communicated to you in future communication.",
      "",
      "We request you to kindly keep the Endorsed copy along with your original policy copy for future reference."
    ].join("\n")
  },
  /* ---------- VEHICLE SUBTYPE CONFIRMATION ---------- */
  {
    id: "vehicle_subtype_confirmation",
    header: "VEHICLE SUBTYPE CONFIRMATION",
    description: "Request customer to confirm correct vehicle subtype / variant from attached snapshot",
    keywords: ["variant", "mmv", "correct mmv", "subtype", "vehicle subtype", "vehicle subtype confirmation", "confirm variant", "confirm subtype", "snapshot", "make model variant", "vehicle variant", "variant confirmation", "correct variant"],
    type: "hybrid",
    defaultSelections: {
      documents: true,
      tat: true,
      charges: true,
      originalCopy: true
    }
  }
];

/* =========================================================
   SEARCH ENGINE
   ========================================================= */
function normalizeSearch(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function searchTemplates(query) {
  const q = normalizeSearch(query);
  if (!q) return [];

  const results = [];
  for (const tpl of mailTemplates) {
    let score = 0;
    const categoryNorm = normalizeSearch(tpl.category || "");
    const headerNorm = normalizeSearch(tpl.header);
    const descNorm = normalizeSearch(tpl.description);

    if (categoryNorm === q) score += 800;
    if (categoryNorm.startsWith(q)) score += 250;
    // Exact header match
    if (headerNorm === q) score += 1000;
    // Header starts with
    if (headerNorm.startsWith(q)) score += 400;
    // Header contains
    if (headerNorm.includes(q)) score += 200;

    // Keyword exact
    for (const kw of tpl.keywords) {
      const kNorm = normalizeSearch(kw);
      if (kNorm === q) score += 500;
      else if (kNorm.startsWith(q)) score += 150;
      else if (kNorm.includes(q)) score += 80;
      else if (q.includes(kNorm) && kNorm.length >= 3) score += 40;
    }

    // Description contains
    if (descNorm.includes(q)) score += 30;

    // Word-by-word matching (each query word must appear somewhere)
    const qWords = q.split(" ").filter(w => w.length >= 2);
    if (qWords.length > 1) {
      const haystack = normalizeSearch(tpl.category || "") + " " + headerNorm + " " + descNorm + " " + tpl.keywords.map(normalizeSearch).join(" ");
      let allWordsMatch = true;
      for (const w of qWords) {
        if (!haystack.includes(w)) { allWordsMatch = false; break; }
      }
      if (allWordsMatch) score += 60;
    }

    // Common typo tolerance for very short queries (single character difference)
    if (score === 0 && q.length >= 4) {
      const haystack = normalizeSearch(tpl.category || "") + " " + headerNorm + " " + tpl.keywords.map(normalizeSearch).join(" ");
      if (fuzzyContains(haystack, q)) score += 20;
    }

    if (score > 0) results.push({ tpl, score });
  }

  results.sort((a, b) => b.score - a.score);
  return results.map(r => r.tpl);
}

function fuzzyContains(haystack, needle) {
  // simple 1-edit tolerance check per word
  const words = haystack.split(" ");
  for (const w of words) {
    if (Math.abs(w.length - needle.length) > 2) continue;
    if (levenshtein(w, needle) <= 1) return true;
  }
  return false;
}

function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  const dp = Array(n + 1).fill(0).map((_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0]; dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev : Math.min(prev + 1, dp[j] + 1, dp[j - 1] + 1);
      prev = tmp;
    }
  }
  return dp[n];
}

/* =========================================================
   TEMPLATE RENDERERS (BUILD PREVIEW TEXT)
   ========================================================= */
const EXCEPTION_NOTE = "Please note that your request is being raised as an exception and is subject to the insurer\u2019s approval.";

function withExceptionNote(text) {
  if (!appState.insurerException || text.includes(EXCEPTION_NOTE)) return text;
  return [text.trimEnd(), EXCEPTION_NOTE].filter(Boolean).join("\n\n");
}

function buildPreview() {
  if (appState.manualPreviewOverride !== null) {
    return appState.manualPreviewOverride;
  }
  const tpl = getActiveTemplate();
  if (!tpl) return "";

  let baseText = "";
  if (tpl.type === "fixed") {
    baseText = tpl.body;
    if (tpl.id === "unnamed_passenger_cover") {
      const s = appState.sectionSelections;
      const docDetails = buildDocumentsAndDetailsText({
        includeDocs: s.documents,
        includeDetails: s.details,
        formattedDocs: getFormattedDocuments(),
        detailsText: appState.manualText,
        proposalFormNote: true
      });
      baseText = [baseText, ...docDetails].join("\n\n");
    }
  } else {
    switch (tpl.id) {
      case "blank_mail": baseText = buildBlankMail(); break;
      case "send_document": {
        const { showDocumentName, documentName } = appState.fieldValues;
        const name = showDocumentName === false ? "" : documentName?.trim();
        baseText = "Greetings from PolicyBazaar.com!\n\n" + (name
          ? `Please find your ${documentTitle(name)} attached for your reference.`
          : "Please find the attached document for your reference.");
        break;
      }
      case "digilocker": {
        const { useCustomPlatform, platformName } = appState.fieldValues;
        const customName = useCustomPlatform ? platformName?.trim() : "";
        baseText = customName ? tpl.body.replaceAll("DigiLocker", () => customName) : tpl.body;
        break;
      }
      case "national_double_deduction_email": baseText = buildNationalDoubleDeductionEmail(); break;
      case "four_w_order_id_email": baseText = buildFourWOrderIdEmail(); break;
      case "sbi_policy_issuance_email": baseText = buildSbiPolicyIssuanceEmail(); break;
      case "bajaj_excess_refund_email": baseText = buildBajajExcessRefundEmail(); break;
      case "national_excess_refund_email": baseText = buildNationalExcessRefundEmail(); break;
      case "bajaj_double_deduction_email": baseText = buildBajajDoubleDeductionEmail(); break;
      case "double_deduction_email": baseText = buildDoubleDeductionEmail(); break;
      case "excess_amount_email": baseText = buildExcessAmountEmail(); break;
      case "docs_only": baseText = buildDocsOnly(); break;
      case "bajaj_ncb_certificate": baseText = buildBajajNcbCertificate(); break;
      case "gatepass_national_cancellation": baseText = buildGatepassNationalCancellation(); break;
      case "docs_required": baseText = buildDocsRequired(); break;
      case "rf": baseText = buildRF(); break;
      case "sf_payment": baseText = buildSF(); break;
      case "refund_done": baseText = buildRefund(); break;
      case "cancellation": baseText = buildCancellation(); break;
      case "duplicate_policy_cancellation": baseText = buildDuplicatePolicyCancellation(); break;
      case "insured_person_change": baseText = buildInsuredPersonChange(); break;
      case "vahan_updated": baseText = buildVahanUpdated(); break;
      case "renewal_contact": baseText = buildRenewal(); break;
      case "tat_24hr": baseText = buildTat24Hr(); break;
      case "tat_already_shared": baseText = buildTatAlreadyShared(); break;
      case "ownership_transfer": baseText = buildOwnershipTransfer(); break;
      case "video_inspection": baseText = buildVideoInspection(); break;
      case "two_w_video_inspection": baseText = buildTwoWVideoInspection(); break;
      case "as_per_rc_no_correction": baseText = buildAsPerRcNoCorrection(); break;
      case "pa_nominee": baseText = buildPaNominee(); break;
      case "request_closure": baseText = buildClosure(); break;
      case "complete_mismatch": baseText = buildCompleteMismatch(); break;
      case "m_parivahan_mail": baseText = buildMParivahanMail(); break;
      case "bank_statement": baseText = buildBankStatement(); break;
      case "vas_voucher": baseText = buildVasVoucher(); break;
      case "change_not_possible": baseText = buildChangeNotPossible(); break;
      case "sbi_ot": baseText = buildSbiOt(); break;
      case "topup_not_possible": baseText = buildTopupNotPossible(); break;
      case "km_topup_request": baseText = buildKmTopupRequest(); break;
      case "vehicle_subtype_confirmation": baseText = buildVehicleSubtypeConfirmation(); break;
      case "challan_vahan_update": baseText = buildChallanVahanUpdate(); break;
      default: baseText = tpl.body || ""; break;
    }
  }

  if (appState.extraNoteActive && (appState.extraNoteText || "").trim()) {
    let extraText = expandAbbreviations(appState.extraNoteText.trim());
    if (!/^note[\s:-]/i.test(extraText)) {
      extraText = "Note: " + extraText;
    }
    if (baseText) {
      baseText += "\n\n" + extraText;
    } else {
      baseText = extraText;
    }
  }

  return withExceptionNote(baseText);
}

function getActiveTemplate() {
  return mailTemplates.find(t => t.id === appState.activeTemplateId) || null;
}

/* ---------- BLANK MAIL ---------- */
function buildBlankMail() {
  const manual = (appState.manualText || "").trim();
  const parts = [
    "Greetings from PolicyBazaar.com!",
    "",
    "This is with reference to your request.",
  ];

  if (manual) {
    parts.push("", `We would like to inform you that ${expandAbbreviations(manual)}`);
  } else {
    parts.push("", "We would like to inform you that");
  }

  return parts.join("\n");
}

function buildNationalDoubleDeductionEmail() {
  const f = appState.fieldValues;
  const amount = (f.ndAmount || "").trim();
  const orderId = (f.ndOrderId || "").trim();
  const policyNumber = (f.ndPolicyNumber || "").trim();
  const bookingId = (f.ndBookingId || "").trim();
  const signature = (f.ndSignature || "Shivang Jaiswal").trim();
  return [
    "To: Rajendra Sir",
    "CC: Subhan Sir, Meraj Babu",
    `Subject: Double Deduction : ${policyNumber} :: ${bookingId}`,
    "",
    "Hi Rajendra Sir,",
    "",
    `Kindly help with the approval of Rs. ${amount}/- because the payment was deducted twice.`,
    `Policy Number: ${policyNumber}`,
    `Order Id: ${orderId}`,
    `Booking ID: ${bookingId}`,
    "",
    "PFA",
    "Attachment: Settlement Sheet (Required)",
    "Internal Status: PB Pendency",
    "",
    "Regards",
    signature
  ].join("\n");
}

function buildFourWOrderIdEmail() {
  const f = appState.fieldValues;
  const policyNumber = (f.fwPolicyNumber || "").trim();
  const bookingId = (f.fwBookingId || "").trim();
  const signature = (f.fwSignature || "Shivang Jaiswal").trim();
  return [
    "To: Chandan Singh Adhikari",
    "CC: Subhan Sir",
    `Subject: Double Deduction : ${policyNumber} :: ${bookingId}`,
    "",
    "Hi Chandan Sir,",
    "",
    "Please confirm the order ID against which the policy has been issued.",
    `Policy Number: ${policyNumber}`,
    `Booking ID: ${bookingId}`,
    "",
    "PFA",
    "Attachment: BMS PG Screenshot (Required)",
    "Internal Status: Tech Pendency",
    "",
    "Regards",
    signature
  ].join("\n");
}

function buildSbiPolicyIssuanceEmail() {
  const f = appState.fieldValues;
  const registrationNumber = (f.sbiRegistrationNumber || "").trim();
  const policyNumber = (f.sbiPolicyNumber || "").trim();
  const signature = (f.sbiSignature || "Shivang Jaiswal").trim();
  return [
    "To: Vasudev",
    "CC: Tajmohammad, Subhan Sir",
    `Subject: Policy Issuance : ${policyNumber}`.trim(),
    "",
    "Hi Team,",
    "",
    "Please issue this policy.",
    policyNumber ? `Policy Number: ${policyNumber}` : "",
    registrationNumber ? `Registration Number: ${registrationNumber}` : "",
    "",
    "PFA Aadhaar, PAN, RC and Feedfile.",
    "Attachment: Aadhaar, PAN, RC and Feedfile (Required)",
    "Internal Status: PB Pendency",
    "",
    "Regards,",
    signature
  ].filter((line, index, lines) => line || index === 0 || lines[index - 1] !== "").join("\n");
}

function buildBajajExcessRefundEmail() {
  const f = appState.fieldValues;
  const to = (f.bjTo || "Shweta").trim();
  const amount = (f.bjAmount || "").trim();
  const bookingId = (f.bjBookingId || "").trim();
  const policyNumber = (f.bjPolicyNumber || "").trim();
  const vehicleNumber = (f.bjVehicleNumber || "").trim();
  const signature = (f.bjSignature || "Shivang Jaiswal").trim();

  let subject;
  if (bookingId && policyNumber) {
    subject = `Excess amount for Booking ID: ${bookingId} :: Policy No: ${policyNumber}`;
  } else if (policyNumber) {
    subject = `Excess amount :: Policy No: ${policyNumber}`;
  } else {
    subject = `Excess amount for Booking ID: ${bookingId}`;
  }

  return [
    `To: ${to}`,
    "CC: Subhan Sir",
    `Subject: ${subject}`,
    "",
    `Hi ${to},`,
    "",
    `Could you please approve the excess amount of Rs. ${amount} for Booking ID ${bookingId}?`,
    `Policy Number: ${policyNumber}`,
    `Vehicle Number: ${vehicleNumber}`,
    "",
    "PFA",
    "Attachment: Settlement Sheet (Required)",
    "Internal Status: PB Pendency",
    "",
    "Regards,",
    signature
  ].join("\n");
}

function buildNationalExcessRefundEmail() {
  const f = appState.fieldValues;
  const amount = (f.neAmount || "").trim();
  const premium = refundInputText(f.nePremium);
  const totalPremium = refundInputText(f.neTotalPremium);
  const orderNo = (f.neOrderNo || "").trim();
  const settlementDate = (f.neSettlementDate || "").trim();
  const utr = (f.neUtr || "").trim();
  const bookingId = (f.neBookingId || "").trim();
  const signature = (f.neSignature || "Shivang Jaiswal").trim();
  return [
    "To: Rajendra Sir",
    "CC: Subhan Sir, Geetanjali",
    `Subject: Excess Refund Approval Required : ${orderNo}`,
    "",
    "Hi Rajendra Sir,",
    "",
    `Please process the excess refund of Rs. ${amount}/- as the policy has been issued with premium amount Rs. ${premium}/- and total premium paid by the customer is Rs. ${totalPremium}/-.`,
    "",
    `Excess Refund Amount: Rs. ${amount}`,
    `Order No.: ${orderNo}`,
    `Settlement Date: ${settlementDate}`,
    `UTR No.: ${utr}`,
    `Booking ID: ${bookingId}`,
    "",
    "PFA",
    "Attachment: Settlement Sheet (Required)",
    "Internal Status: PB Pendency",
    "",
    "Regards",
    signature
  ].join("\n");
}

function buildBajajDoubleDeductionEmail() {
  const f = appState.fieldValues;
  const policyNumber = (f.bdPolicyNumber || "").trim();
  const bookingId = (f.bdBookingId || "").trim();
  const amount = (f.bdAmount || "").trim();
  const orderNo = (f.bdOrderNo || "").trim();
  const signature = (f.bdSignature || "Shivang Jaiswal").trim();
  return [
    "To: Shweta, Bajaj General Insurance",
    "CC: Subhan Sir",
    `Subject: Double Deduction :: ${policyNumber} :: ${bookingId}`,
    "",
    "Hi Shweta Ma'am,",
    "",
    `Please approve the refund of Rs. ${amount}.00 due to a double deduction on the same policy.`,
    `Policy Number: ${policyNumber}`,
    `Booking ID: ${bookingId}`,
    `Order No.: ${orderNo}`,
    "",
    "PFA",
    "Attachment: Settlement Sheet (Required)",
    "Internal Status: PB Pendency",
    "",
    "Regards,",
    signature
  ].join("\n");
}

/* ---------- EMAIL / DOUBLE DEDUCTION ---------- */
function buildDoubleDeductionEmail() {
  const f = appState.fieldValues;
  const value = key => (f[key] || "").trim();
  const mode = f.doubleDeductionMode || "approval";
  const to = value("ddTo") || (mode === "proposal_request" ? "Chandan Singh Adhikari" : "Rajendra Sir");
  const cc = mode === "proposal_request" ? "Subhan Sir" : "Subhan Sir, Meraj Babu";
  const bookingId = value("ddBookingId");
  const policyNumber = value("ddPolicyNumber");
  const amount = value("ddAmount");
  const orderId = value("ddOrderId");
  const signature = value("ddSignature");

  const subject = `Double Deduction : ${policyNumber} :: ${bookingId}`;
  if (mode === "proposal_request") {
    return [
      `To: ${to}`,
      `CC: ${cc}`,
      `Subject: ${subject}`,
      "",
      "Hi Chandan Sir,",
      "",
      "Please confirm the booking ID against which the policy has been issued.",
      `Policy Number: ${policyNumber}`,
      `Booking ID: ${bookingId}`,
      "",
      "PFA",
      "",
      "Regards",
      signature
    ].join("\n");
  }

  return [
    `To: ${to}`,
    `CC: ${cc}`,
    `Subject: ${subject}`,
    "",
    "Hi Rajendra Sir,",
    "",
    `Kindly help with the approval of Rs. ${amount}/- as the payment was deducted twice.`,
    `Policy Number: ${policyNumber}`,
    `Booking ID: ${bookingId}`,
    `Order Id: ${orderId}`,
    "",
    "PFA",
    "",
    "Regards",
    signature
  ].join("\n");
}

function buildExcessAmountEmail() {
  const f = appState.fieldValues;
  const to = (f.exTo || "Shweta").trim();
  const amount = (f.exAmount || "").trim();
  const bookingId = (f.exBookingId || "").trim();
  const signature = (f.exSignature || "Shivang Jaiswal").trim();
  return [
    `To: ${to}`,
    "CC: Subhan Sir",
    `Subject: Excess amount for Booking ID: ${bookingId}`,
    "",
    `Hi ${to},`,
    "",
    `Could you please approve the excess amount of Rs. ${amount} for Booking ID ${bookingId}?`,
    "",
    "Regards,",
    signature
  ].join("\n");
}

/* ---------- GATEPASS / NATIONAL CANCELLATION ---------- */
function buildGatepassNationalCancellation() {
  const s = appState.sectionSelections;
  const dateType = s.dateType || "same";
  const gpStatus = s.gatepassStatus || "not_provided";

  const parts = [
    "Dear Customer,",
    "Greetings from Policybazaar.com!",
    "",
    "We appreciate your patience. This is in reference to your request regarding the cancellation of your Car Insurance."
  ];

  if (dateType === "same") {
    parts.push(
      "As per the insurer guidelines, since your alternate policy starts on the same date as your old policy, there will be a deduction of only \u20B9118 administrative fee from your refund.",
      "Please confirm to proceed with the cancellation."
    );
  } else {
    // Different Date
    if (gpStatus === "provided_valid") {
      parts.push(
        "As per the latest update from the insurer, since you have provided a valid gate pass proving the vehicle was delivered on the new policy date, only a \u20B9118 administrative fee will be deducted.",
        "Please confirm to proceed with the cancellation."
      );
    } else if (gpStatus === "ask_gp") {
      parts.push(
        "An administrative fee of \u20B9118 will be deducted from your refund. Since the two policies have different start dates, certain additional deductions may also apply.",
        "To avoid these additional deductions, please share a copy of the gate pass or delivery receipt showing that the vehicle was delivered on the start date of the new policy.",
        "Please share the gate pass or confirm if we should proceed with the deductions."
      );
    } else {
      // not_provided or old date gatepass
      parts.push(
        "The two policies have different start dates, and the gate pass either shows the old policy date or has not been provided. The insurer therefore considers the vehicle to have been delivered under the old policy.",
        "An administrative fee of \u20B9118 and certain additional deductions will apply to your refund.",
        "Please confirm to proceed with this adjustment."
      );
    }
  }

  return parts.join("\n\n");
}

/* ---------- BAJAJ NCB CERTIFICATE ---------- */
function buildBajajNcbCertificate() {
  const { vehicle, policy, tat, charges } = appState.sectionSelections;
  const parts = ["Greetings from PolicyBazaar.com!"];
  const request = "For your No Claim Bonus certificate, please share ";
  const rc = "a copy of your vehicle's Registration Certificate";
  const cancellation = "On cancellation, the insurer will refund the Own Damage (OD) premium after deducting a certain amount as per policy usage, and retain the Third-Party (TP) premium.";
  const continuation = "The insurer will recover the No Claim Bonus discount and require a vehicle inspection.";

  const cancelling = vehicle === "sold" && policy === "cancel";
  if (vehicle !== "sold") {
    parts.push(request + rc + ", a vehicle video and your written request for the certificate.");
    parts.push("A vehicle video is required, and you will need to pay the No Claim Bonus recovery amount as the insurer will recover the No Claim Bonus discount and require a vehicle inspection.");
  } else if (cancelling) {
    parts.push(request + rc + ", the sale letter (required for policy cancellation) and a cancellation declaration.");
    parts.push(cancellation);
  } else {
    parts.push(request + rc + " and the sale letter (required for policy cancellation).");
    if (policy === "ask") {
      parts.push("Please confirm whether you wish to cancel or continue your policy.\n" +
        "• Cancel – Please also share a cancellation declaration. " + cancellation +
        "\n• Continue – " + continuation);
    } else {
      parts.push(continuation);
    }
  }
  parts.push("(Sell letter will be required in case of OT)");

  const notes = [];
  if (charges) {
    notes.push(cancelling
      ? "Charges or deductions may apply, and the insurer may require a vehicle inspection."
      : "Charges or deductions may apply.");
  }
  if (tat) notes.push("Processing may take up to 10 days.");
  if (notes.length) parts.push(notes.join(" "));
  return parts.join("\n\n");
}

/* ---------- DOCS ONLY ---------- */
function buildDocsOnly() {
  const s = appState.sectionSelections;
  const parts = [];

  if (s.greeting !== false) {
    parts.push("Greetings from PolicyBazaar.com!");
  }
  if (s.reference !== false) {
    parts.push("This is with reference to your request.");
  }

  const formattedDocs = getFormattedDocuments();
  const docDetails = buildDocumentsAndDetailsText({
    includeDocs: s.documents !== false,
    includeDetails: s.details || s.detailsSection,
    formattedDocs,
    detailsText: appState.manualText,
    plainDocList: s.docRequestHeader === false
  });
  if (docDetails.length > 0) {
    parts.push(...docDetails);
  }

  return parts.join("\n\n");
}

/* ---------- BUILD DOCUMENTS & DETAILS HELPER ---------- */
function formatDetailsList(raw) {
  if (!raw) return "";
  const lines = raw
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return "";

  let items = [];
  if (lines.length === 1 && lines[0].includes(",") && !lines[0].toLowerCase().includes("e.g.")) {
    items = lines[0].split(",").map(s => s.trim()).filter(Boolean);
  } else {
    items = lines;
  }

  return items.map(item => {
    let clean = item
      .replace(/^[\u2022\u25cf\-\*]\s*/, "")
      .replace(/^\d+[\.\)]\s*/, "")
      .trim();
    clean = expandAbbreviations(clean);
    return "\u2022 " + documentTitle(clean);
  }).join("\n");
}

function buildDocumentsAndDetailsText({
  includeDocs,
  includeDetails,
  formattedDocs,
  detailsText,
  proposalFormNote = false,
  plainDocList = false
}) {
  const hasDocs = !!includeDocs && formattedDocs && formattedDocs.length > 0;
  const cleanDetails = (detailsText || "").trim();
  const hasDetails = !!includeDetails && cleanDetails.length > 0;
  const formattedDetails = hasDetails ? formatDetailsList(cleanDetails) : "";
  const parts = [];

  if (plainDocList && hasDocs) {
    let docBlock = "";
    for (let i = 0; i < formattedDocs.length; i++) {
      docBlock += (i > 0 ? "\n" : "") + "\u2022 " + formattedDocs[i];
    }
    parts.push(docBlock);
    if (hasDetails) {
      parts.push("Please also share/provide the following details:\n\n" + formattedDetails);
    }
    return parts;
  }

  if (hasDocs && hasDetails) {
    let docBlock = "We kindly request you to share the following documents and details to proceed further with your request:\n";
    for (const d of formattedDocs) docBlock += "\n\u2022 " + d;
    parts.push(docBlock);
    parts.push("Please also share/provide the following details:\n\n" + formattedDetails);
    if (proposalFormNote && formattedDocs.includes("Proposal Form")) {
      parts.push("We request you to kindly fill and share the attached Proposal Form to proceed further with your request.");
    }
  } else if (hasDocs) {
    let docBlock = "We kindly request you to share the following documents to proceed further with your request:\n";
    for (const d of formattedDocs) docBlock += "\n\u2022 " + d;
    parts.push(docBlock);
    if (proposalFormNote && formattedDocs.includes("Proposal Form")) {
      parts.push("We request you to kindly fill and share the attached Proposal Form to proceed further with your request.");
    }
  } else if (hasDetails) {
    parts.push("We kindly request you to share the following details to proceed further with your request:\n\n" + formattedDetails);
  } else if (includeDocs && includeDetails) {
    parts.push("We kindly request you to share the required documents and details to proceed further with your request.");
  } else if (includeDocs) {
    parts.push("We kindly request you to share the required documents to proceed further with your request.");
  } else if (includeDetails) {
    parts.push("We kindly request you to share the required details to proceed further with your request.");
  }

  return parts;
}

/* ---------- DOCS REQUIRED ---------- */
function buildDocsRequired() {
  const s = appState.sectionSelections;
  const parts = [
    "Greetings from PolicyBazaar.com!",
    "This is with reference to your request."
  ];

  const formattedDocs = getFormattedDocuments();
  const docDetails = buildDocumentsAndDetailsText({
    includeDocs: s.documents !== false,
    includeDetails: s.details,
    formattedDocs,
    detailsText: appState.manualText
  });
  if (docDetails.length > 0) {
    parts.push(...docDetails);
  }

  if (s.tat !== false) {
    parts.push(
      "We would like to apprise you that the turnaround time for getting the changes made in your policy copy can take up to 10 days."
    );
  }

  if (s.charges) {
    parts.push("We would like to update you that there may be charges and inspection applicable, which shall be communicated to you in future communication.");
  }

  if (s.originalCopy) {
    parts.push("We request you to kindly keep the Endorsed copy along with your original policy copy for future reference.");
  }

  return parts.join("\n\n");
}

/* ---------- RF ---------- */
function buildRF() {
  const s = appState.sectionSelections;
  const parts = [];

  if (s.greeting) parts.push("Greetings from PolicyBazaar.com!");
  if (s.reference) parts.push("This is with reference to your request.");

  if (s.forwarded) {
    if (s.concernedTeam) {
      parts.push("We would like to inform you that we have forwarded your request to the insurer for the necessary update.");
    } else {
      parts.push("We would like to inform you that we have forwarded your request to the insurance company.");
    }
  }

  const formattedDocs = getFormattedDocuments();
  const docDetails = buildDocumentsAndDetailsText({
    includeDocs: s.documents,
    includeDetails: s.details,
    formattedDocs,
    detailsText: appState.manualText,
    proposalFormNote: true
  });
  if (docDetails.length > 0) {
    parts.push(...docDetails);
  }

  if (s.updateDate) {
    if (appState.workingMode) {
      const days = appState.workingDays;
      const unit = days === 1 ? "working day" : "working days";
      parts.push(`Request you to kindly allow us ${days} ${unit} to share the status update.`);
    } else {
      const target = addDays(new Date(), appState.updateDateOffset);
      const days = appState.updateDateOffset;
      parts.push(`Request you to kindly allow us ${days} days (time till ${formatDateDDMonthYYYY(target)}) to share the status update.`);
    }
  }

  if (s.tat && !appState.workingMode) {
    if (s.concernedTeam) {
      parts.push(`We would like to apprise you that the turnaround time for processing your request can take up to ${appState.tatDays} days.`);
    } else {
      parts.push(`We would like to apprise you that the turnaround time for getting the changes made in your policy copy can take up to ${appState.tatDays} days.`);
    }
  }

  if (s.charges && !appState.workingMode && !s.concernedTeam) {
    const chargesMode = s.chargesMode || "both";
    if (chargesMode === "charges") {
      parts.push("We would like to update you that there may be charges applicable, which shall be communicated to you in future communication.");
    } else if (chargesMode === "inspection") {
      parts.push("We would like to update you that there may be an inspection applicable, which shall be communicated to you in future communication.");
    } else {
      parts.push("We would like to update you that there may be charges and inspection applicable, which shall be communicated to you in future communication.");
    }
  }

  if (s.originalCopy && !appState.workingMode && !s.concernedTeam) {
    parts.push("We request you to kindly keep the Endorsed copy along with your original policy copy for future reference.");
  }

  if (s.ncbNote) {
    parts.push("Note: No Claim Bonus Confirmation Letter may be required to proceed further with your request.");
  }

  return parts.join("\n\n");
}

function buildExtraConcernText() {
  const concerns = appState.extraConcerns || {};
  const parts = [];

  if (concerns.cancellation) {
    const opts = getExtraConcernOptions("cancellation");
    const items = [];
    if (opts.documents && Array.isArray(opts.documentList)) {
      opts.documentList.forEach(doc => {
        if (doc) items.push(documentTitle(doc));
      });
    }
    if (opts.details && (opts.detailsText || "").trim()) {
      items.push("Following details: " + expandAbbreviations(opts.detailsText.trim()));
    }
    if (opts.consent) {
      items.push("Written consent for cancellation with the policy number");
    }
    if (opts.alternate && !opts.alternateMayBe) {
      items.push((opts.includeBundle ? "Alternate / Bundle policy" : "Alternate policy") + " of the same vehicle");
    }
    if (opts.neft) {
      items.push("A cancelled cheque or bank passbook of the insured person as per policy");
    }
    const formattedItems = items.length
      ? "\n\n" + items.map((item, idx) => `${idx + 1}. ${item}`).join("\n")
      : "";
    const exactDate = opts.exactDate
      ? ` (till ${formatDateDDMonthYYYY(addDays(new Date(), 10))})`
      : "";

    parts.push([
      "Additionally, as you have also asked about the cancellation process, please find the requirements below:" + formattedItems,
      "",
      `The cancellation process typically takes 10 days${exactDate}.`,
      opts.irdaiNote ? "Note: Alternate should be comprehensive; if it is a TP policy, it must start before the policy proposed for cancellation." : "",
      opts.alternate && opts.alternateMayBe ? `Note: ${opts.includeBundle ? "Alternate / Bundle policy" : "Alternate policy"} may be required as per insurer confirmation.` : "",
      "Additionally, please note that there will be an INR 118 administrative fee, along with a deduction based on the policy usage, which will be determined by the insurer after the cancellation request is raised."
    ].filter(Boolean).join("\n\n"));
  }

  if (concerns.correction) {
    const opts = getExtraConcernOptions("correction");
    const correctionLines = [
      "Additionally, regarding your query for the correction process, we would like to inform you that the required changes can be processed subject to insurer confirmation and the applicable policy terms."
    ];
    if (opts.chargesInspection) {
      correctionLines.push("If any supporting document, additional premium, charges, or inspection is required for the correction, we will inform you in our future communication.");
    }
    if (opts.originalCopy) {
      correctionLines.push("We request you to kindly keep the Endorsed copy along with your original policy copy for future reference.");
    }
    if (opts.ncbNote) {
      correctionLines.push("Note: No Claim Bonus Confirmation Letter may be required to proceed further with your request.");
    }
    parts.push([
      correctionLines.join("\n\n")
    ].join("\n"));
  }

  if (concerns.unnamedPassenger) {
    const opts = getExtraConcernOptions("unnamedPassenger");
    const options = [];
    if (opts.option50 !== false) {
      options.push("1. PA cover for unnamed passengers of Rs. 50/- (excluding GST) for a sum insured value of Rs. 1,00,000/-");
    }
    if (opts.option100 !== false) {
      options.push(`${options.length + 1}. PA cover for unnamed passengers of Rs. 100/- (excluding GST) for a sum insured value of Rs. 2,00,000/-`);
    }
    parts.push([
      "Additionally, regarding your query for unnamed passenger cover, we request you to kindly confirm the PA cover option you wish to opt for:",
      "",
      options.join("\n")
    ].join("\n"));
  }

  return parts;
}

function getExtraConcernOptions(key) {
  if (!appState.extraConcernOptions) appState.extraConcernOptions = {};
  if (!appState.extraConcernOptions[key]) {
    appState.extraConcernOptions[key] = { ...(EXTRA_CONCERN_DEFAULTS[key] || {}) };
  }
  return appState.extraConcernOptions[key];
}

/* ---------- BAJAJ OT ---------- */
function buildInsuredPersonChange() {
  const s = appState.sectionSelections;
  const docs = [];
  if (s.rc) docs.push("copy of your vehicle's Registration Certificate");
  if (s.pf) docs.push("attached form after filling the same with the information of new insured person");

  const parts = [
    "Greetings from PolicyBazaar.com!",
    "",
    "This is in reference to your request."
  ];

  if (docs.length > 0) {
    parts.push("", `We request you to share the ${docs.join(" & share the ")}, for us to proceed further with your request.`);
  }

  parts.push(
    "",
    "We would like to inform you that we have forwarded your request to the insurance company.",
    "",
    "We would like to apprise you that the turnaround time for getting the changes made in your policy copy can take up to 10 days.",
    "",
    "We would like to update you that there may be charges and inspection applicable, which shall be communicated to you in future communication.",
    "",
    "We request you to kindly keep the Endorsed copy along with your original policy copy for future reference."
  );

  return parts.join("\n");
}
/* ---------- SF PAYMENT ---------- */
function buildSF() {
  const s = appState.sectionSelections;
  const rawAmt = appState.fieldValues.amount || "";
  const cleaned = cleanAmount(rawAmt);
  const amt = cleaned ? formatIndianNumber(cleaned) : "[AMOUNT]";
  const link = (appState.fieldValues.link || "").trim() || "[PAYMENT LINK]";

  if (s.confirmIdv) {
    const rawIdv = appState.fieldValues.newIdv || "";
    const cleanedIdv = cleanAmount(rawIdv);
    const idv = cleanedIdv ? formatIndianNumber(cleanedIdv) : "[NEW IDV]";

    return [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request.",
      "",
      `We would like to inform you that, as confirmed by the Insurer, due to the requested changes in your policy, there is a shortfall in the premium amount of Rs. ${amt}/- and the IDV of your vehicle will be revised to Rs. ${idv}/-.`,
      "",
      "We kindly request you to make the payment using the link provided below:",
      "",
      link,
      "",
      `Once the payment is completed, kindly share the payment screenshot along with your confirmation as "Agreed with new IDV" in reply to this email for further processing of your request.`
    ].join("\n");
  }

  return [
    "Greetings from PolicyBazaar.com!",
    "",
    "This is with reference to your request.",
    "",
    `We would like to inform you that, as confirmed by the Insurer, due to the requested changes in your policy, there is a shortfall in the premium amount of Rs. ${amt}/- for your insurance policy.`,
    "",
    "We kindly request you to make the payment using the link provided below:",
    "",
    link,
    "",
    "Once the payment is completed, kindly share the payment screenshot with us for further processing of your request."
  ].join("\n");
}

/* ---------- REFUND DONE ---------- */
function buildRefund() {
  const s = appState.sectionSelections;
  const rawAmt = appState.fieldValues.amount || "";
  const cleaned = cleanAmount(rawAmt);
  const amt = cleaned ? formatIndianNumber(cleaned, 2) : "[AMOUNT]";
  const days = appState.workingDays || 7;
  const unit = days === 1 ? "working day" : "working days";

  const accountWording = s.neftRefund
    ? "the bank account details shared by you"
    : "your source account";

  return [
    "Greetings from PolicyBazaar.com!",
    "",
    "This is with reference to your request.",
    "",
    `We would like to inform you that your refund of Rs. ${amt} has been processed successfully.`,
    "",
    `The refund amount is expected to reflect within ${days} ${unit} in ${accountWording}.`
  ].join("\n");
}

/* ---------- PA NOMINEE ---------- */
function buildPaNominee() {
  const s = appState.sectionSelections;
  if (s.cpaNomineeAlreadyUpdated) {
    return [
      "Greetings from PolicyBazaar.com!",
      "This is with reference to your request to add a nominee to your vehicle insurance policy.",
      "Nominee details are not required under your vehicle insurance policy.",
      "Your Personal Accident (PA) cover was issued as a separate policy alongside your vehicle insurance.\nYour nominee details have already been updated in that PA policy.",
      "Please find a copy of your PA policy attached for reference.",
      "We appreciate your understanding."
    ].join("\n\n");
  }
  if (s.cpaCorrectionInProgress) {
    return [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request.",
      "",
      "We would like to inform you that the correction request for your Compulsory Personal Accident (CPA) / Stand-Alone PA policy is already under process, and the concerned team will update you regarding the same.",
      "",
      "Since the Personal Accident (PA) Cover has been issued as a separate policy, this correction is not required in your vehicle insurance policy.",
      "",
      "We appreciate your patience and understanding in this regard."
    ].join("\n");
  }

  return [
    "Greetings from PolicyBazaar.com!",
    "",
    "This is with reference to your request.",
    "",
    "We would like to inform you that you have opted for a Stand-Alone Personal Accident (PA) Cover, and the nominee details are already updated in the respective PA policy.",
    "",
    "Since the Personal Accident (PA) Cover has been issued as a separate policy, the nominee details under the PA policy do not impact the vehicle insurance policy.",
    "",
    "Please find attached the PA policy copy for your reference."
  ].join("\n");
}

/* ---------- AS PER RC NO CORRECTION ---------- */
function buildAsPerRcNoCorrection() {
  const parts = [
    "Greetings from PolicyBazaar.com!",
    "",
    "This is with reference to your request.",
    "",
    "We would like to inform you that the details mentioned in your policy are already updated as per the RC/details available with us.",
    "",
    "Hence, no correction is required from our end."
  ];

  if (appState.sectionSelections.updatedDocs) {
    parts.push("", "If you still wish to make any changes, we request you to kindly reply to this email or connect with us along with the updated Registration Certificate/supporting documents reflecting the required changes.");
  }

  return parts.join("\n");
}
/* ---------- OWNERSHIP TRANSFER ---------- */
function buildOwnershipTransfer() {
  const extra = appState.sectionSelections.details ? formatDetailsList(appState.manualText) : "";
  const extraBlock = extra ? "\n\nPlease share the following additional details for the ownership transfer:\n" + extra : "";
  const s = appState.sectionSelections;
  const parts = [
    "Greetings from PolicyBazaar.com!",
    "",
    "This is in reference to your request regarding your Car Insurance policy."
  ];

  if (s.clarification) {
    parts.push(
      "To proceed further, we request you to kindly confirm whether this request is for an Ownership Transfer or a Name Correction. Please share the respective documents and details as per your requirement:",
      "",
      "OPTION 1: For Ownership Transfer",
      ""
    );

    const formattedDocs = getFormattedDocuments();
    let docsStr = "";
    if (formattedDocs.length > 0) {
      docsStr = "Documents Required:\n" + formattedDocs.map(d => `\u2022 ${d}`).join("\n") + "\n\n";
    }

    parts.push(
      docsStr +
      "New Owner Details Required:\n" +
      "\u2022 Address\n" +
      "\u2022 Email ID\n" +
      "\u2022 Mobile Number\n" +
      "\u2022 Date of Birth\n" +
      "\u2022 Marital Status\n" +
      "\u2022 Nominee Name\n" +
      "\u2022 Nominee Date of Birth\n" +
      "\u2022 Nominee Relationship with the Insured" + extraBlock,
      "",
      "OPTION 2: For Name Correction",
      "",
      "Documents Required:\n" +
      (appState.nameCorrectionDocs && appState.nameCorrectionDocs.length > 0
        ? appState.nameCorrectionDocs.map(d => `\u2022 ${documentTitle(d)}`).join("\n")
        : "\u2022 Clear copy of the vehicle's Registration Certificate\n\u2022 Insured's ID proof (Aadhaar Card / PAN Card) reflecting the correct spelling of the name") + "\n\n" +
      "Details Required:\n" +
      "\u2022 Exact spelling of the Insured's Name to be corrected"
    );
  } else {
    const formattedDocs = getFormattedDocuments();
    if (formattedDocs.length > 0) {
      let docBlock = "To proceed further, we kindly request you to share the following documents:\n";
      for (const d of formattedDocs) docBlock += "\n\u2022 " + d;
      parts.push(docBlock);
    }

    parts.push(
      "Please also share the following details of the new owner:\n\n" +
      "\u2022 Address\n" +
      "\u2022 Email ID\n" +
      "\u2022 Mobile Number\n" +
      "\u2022 Date of Birth\n" +
      "\u2022 Marital Status\n" +
      "\u2022 Nominee Name\n" +
      "\u2022 Nominee Date of Birth\n" +
      "\u2022 Nominee Relationship with the Insured" + extraBlock
    );
  }

  parts.push(
    "We would like to apprise you that the turnaround time for making the changes in your policy copy can take up to 10 days.",
    "Please note that there may be charges and inspections applicable, which will be communicated to you in future correspondence.",
    "We also request you to keep the endorsed copy along with your original policy copy for future reference."
  );

  return parts.join("\n\n");
}

/* ---------- 2W VIDEO INSPECTION ---------- */
function buildTwoWVideoInspection() {
  const s = appState.sectionSelections;
  const reason = expandAbbreviations(appState.fieldValues.twoWReinspectionReason || "");

  const parts = [
    "Greetings from PolicyBazaar.com!"
  ];

  if (s.reinspection && reason.trim()) {
    parts.push("", `Note: We request you to upload the video again because ${reason.trim()}.`);
  }

  if (s.rcNote) {
    parts.push("", "Note: Please ensure to clearly capture the Registration Certificate in the video. Alternatively, you may send a copy of the Registration Certificate separately by replying to this email or on WhatsApp at 8506013131 from your registered mobile number.");
  }

  parts.push(
    "",
    "Request you to follow the below guidelines to do a self video inspection of your TWO WHEELER.",
    "",
    "Please follow the process outlined below:",
    "",
    "1. Install the PB-App from the Play Store.",
    "2. Go to Account > Vehicle Inspection > Changes in Existing Policy.",
    "3. Input your policy number and vehicle registration number.",
    "4. Complete the checklist.",
    "5. Watch the demo video.",
    "6. Start the video inspection.",
    "",
    "You will need to capture the following details:",
    "",
    "• Registration Certificate copy (front and back side)",
    "• Current odometer reading of the vehicle",
    "• Engraved chassis number",
    "• 360-degree view of the vehicle, including front and back number plate."
  );

  return parts.join("\n");
}
/* ---------- 4W VIDEO INSPECTION ---------- */
function buildVideoInspection() {
  const s = appState.sectionSelections;
  const reason = expandAbbreviations(appState.fieldValues.reinspectionReason || "");

  const parts = [
    "Greetings from PolicyBazaar.com!",
    "This is in reference to your request regarding your Car Insurance policy."
  ];

  if (s.reinspection && reason.trim()) {
    parts.push(`Note: We request you to upload the video again because ${reason.trim()}.`);
  }

  if (s.rcNote) {
    parts.push("Note: Please ensure to clearly capture the Registration Certificate in the video. Alternatively, you may send a copy of the Registration Certificate separately by replying to this email or on WhatsApp at 8506013131 from your registered mobile number.");
  }

  parts.push(
    "Note: Please ensure that the CNG cylinder is clearly captured if your vehicle has an externally fitted CNG kit.",
    "Inspection of your vehicle is mandatory for us to proceed with the requested changes in your policy.",
    "Please follow the guidelines below to upload a self-video inspection of your vehicle:",
    "For Android: Download the PolicyBazaar App\nhttps://play.google.com/store/apps/details?id=com.policybazaar&hl=en-GB&pli=1&pid=mobile_hamburger&c=mobile_hamburger_dropdown",
    "For iOS: Download the PolicyBazaar App\nhttps://apps.apple.com/in/app/id956740142?mt=8",
    "Mobile Phone Requirements:\n\n\u2022 Android smartphone with Android version 5.0 or above OR an iOS device.\n\u2022 Mobile camera should be 4 MP or above.\n\u2022 Mobile data or Wi-Fi connection must be enabled.",
    "Things to Remember:\n\n\u2022 Capture the video in daylight, preferably before 6:00 PM on a clear day.\n\u2022 Avoid recording in basements, under shades, under trees, parking areas, or beneath electricity wires.\n\u2022 Ensure the vehicle is in a clean condition.\n\u2022 In case of dents or scratches, capture the affected area clearly by moving the mobile closer.\n\u2022 Ensure that the vehicle remains in focus throughout the video recording.",
    "Please read the instructions carefully before starting the video capture process:\n\n" +
    "1. Install the PolicyBazaar App.\n" +
    "2. View the Demo Video and follow the steps carefully.\n" +
    "3. Click on \"Start Inspection\".\n" +
    "4. Enter your Mobile Number and Vehicle Registration Number, including all digits and letters.\n" +
    "5. Keep the Registration Certificate and Previous Year Policy ready.\n" +
    "6. Open the bonnet and start making the video as guided in the application.\n" +
    "7. First, sit in the driving seat and record the front windshield glass from inside, corner to corner, top to bottom, left to right.\n" +
    "8. If your car has a sunroof, record the sunroof glass corner to corner.\n" +
    "9. Record the Registration Certificate and Previous Year Policy.\n" +
    "10. Start the engine and record the Odometer reading. A reading captured in trip mode will not be valid.\n" +
    "11. Capture the external view of the vehicle.\n" +
    "12. Record the Engine Number and Chassis Number, which may be located under the front bonnet or below/beside the driver/front passenger seat.\n" +
    "13. Close the bonnet and record a complete 360-degree view of the vehicle as guided on the screen. Maintain an approximate distance of 2-3 feet from the vehicle.\n" +
    "14. After completing the recording, click the Upload button and ensure that you exit the screen only after the upload is completed successfully.",
    "Once you successfully upload the video, kindly let us know so that we can proceed further with your request."
  );

  return parts.join("\n\n");
}

/* ---------- CANCELLATION ---------- */
function buildDuplicatePolicyCancellation() {
  const fields = appState.fieldValues;
  const policyNo = (fields.duplicatePolicyNumber || "").trim() || "[POLICY NUMBER]";
  const refund = formatIndianNumber(cleanAmount(fields.duplicatePolicyRefund));
  const refundText = refund ? `₹${refund}` : "[REFUND AMOUNT]";

  return [
    "Greetings from PolicyBazaar.com!",
    "",
    "This is in reference to your request.",
    "",
    `Shriram has confirmed that your vehicle is already covered under Policy No. ${policyNo}. Since both policies cover the same vehicle, the insurer will cancel the policy purchased through PolicyBazaar.com.`,
    "",
    `You will receive a refund of ${refundText}.`
  ].join("\n");
}

function buildCancellation() {
  const s = appState.sectionSelections;
  const parts = [
    "Greetings from PolicyBazaar.com!"
  ];

  parts.push(
    "This is in reference to your cancellation request."
  );

  const items = [];
  if (s.consent && !s.nationalSaod) {
    items.push("Written consent for cancellation with the policy number (I want to cancel this policy no: ______________)");
  }

  const isMayBe = appState.sectionSelections.alternateMayBe;
  const includeBundle = appState.sectionSelections.includeBundle;
  const shortPolicyName = includeBundle
    ? "Alternate / Bundle policy"
    : "Alternate policy";
  const policyName = `${shortPolicyName} of the same vehicle`;

  if (appState.sectionSelections.alternate && !isMayBe) {
    items.push(policyName);
  }

  if (appState.sectionSelections.neft) {
    items.push("A cancelled cheque or bank passbook of the insured person as per policy");
  }

  if (appState.sectionSelections.documents) {
    const formattedDocs = getFormattedDocuments();
    for (const d of formattedDocs) {
      items.push(d);
    }
  }

  if (appState.sectionSelections.details && (appState.manualText || "").trim()) {
    items.push("Following details: " + expandAbbreviations(appState.manualText.trim()));
  }

  if (items.length > 0) {
    const formatted = items.map((text, idx) => `${idx + 1}. ${text}`);
    parts.push("However, we kindly request you to provide the following:\n\n" + formatted.join("\n"));
  }

  if (s.nationalSaod) {
    const fields = appState.fieldValues;
    const number = s.saodNumber && fields.saodNumber?.trim();
    const start = s.saodStart && fields.saodStart;
    const date = start ? formatDateDDMonthYYYY(new Date(start + "T00:00:00")) : "[Policy Start Date]";
    const fill = number && start ? "" : " Please fill in the missing details in brackets before sending.";
    parts.push(
      "If the declaration below is accurate, please copy and paste it into your reply to this email." + fill,
      `I request you to cancel my policy (${number || "[Policy Number]"}) from inception. I confirm that I have not made or initiated any claim under this policy from ${date} to date.`
    );
  }

  const hasPendingRequirements = items.length > 0 || s.nationalSaod;
  const showExactDate = appState.sectionSelections.cancellationExactDate && !hasPendingRequirements;

  const cancellationTimeline = showExactDate
    ? `The cancellation process typically takes 10 days (till ${formatDateDDMonthYYYY(addDays(new Date(), 10))}).`
    : "The cancellation process typically takes 10 days.";

  parts.push(
    cancellationTimeline,
    "Additionally, please note that there will be an INR 118 administrative fee, along with a deduction based on the policy usage, which will be determined by the insurer after the cancellation request is raised."
  );

  if (appState.sectionSelections.irdaiNote) {
    parts.push("Note: Alternate should be comprehensive; if it is a TP policy, it must start before the policy proposed for cancellation.");
  }

  if (appState.sectionSelections.alternate && isMayBe) {
    parts.push(`Note: ${shortPolicyName} may be required as per insurer confirmation.`);
  }

  return parts.join("\n\n");
}
/* ---------- VAHAN UPDATED ---------- */
function buildVahanUpdated() {
  const parts = [
    "Greetings from PolicyBazaar.com!",
    "",
    "This is with reference to your request.",
    "",
    "We would like to inform you that your policy details have already been updated on M-Parivahan."
  ];
  if (appState.sectionSelections.screenshot) {
    parts.push("", "Please find attached the M-Parivahan screenshot for your reference.");
  }
  parts.push(
    "",
    "You may check the updated policy details using the NextGen mParivahan application through the link provided below:",
    "",
    "https://play.google.com/store/apps/details?id=com.nic.mparivahan"
  );
  return parts.join("\n");
}

/* ---------- RENEWAL CONTACT ---------- */
function buildRenewal() {
  const parts = [
    "Greetings from PolicyBazaar.com!",
    "",
    "This is with reference to your request.",
    "",
    "We request you to kindly visit the PolicyBazaar website for the renewal of your vehicle insurance policy.",
    "",
    "Website:",
    "www.policybazaar.com"
  ];
  if (appState.sectionSelections.twoW) {
    parts.push(
      "",
      "TWO-WHEELER RENEWAL:",
      "",
      "\u2022 1800 208 8787 - IVR Toll-Free Number",
      "\u2022 0124 6138301 - Direct connection with the Two-Wheeler Renewal Team"
    );
  }
  if (appState.sectionSelections.fourW) {
    parts.push(
      "",
      "FOUR-WHEELER RENEWAL:",
      "",
      "\u2022 1800 419 7716 - Four-Wheeler Renewal Assistance"
    );
  }
  parts.push("", "We request you to kindly contact the relevant renewal team for further assistance.");
  return parts.join("\n");
}

/* ---------- 24HR TAT MAIL ---------- */
function buildTat24Hr() {
  const mode = appState.fieldValues.tatMode || "24hr";
  const customDays = parseInt(appState.fieldValues.tatCustomDays, 10);
  const customType = appState.fieldValues.tatCustomType || "working";
  const showExact = !!appState.fieldValues.tatCustomShowExactDate;
  const s = appState.sectionSelections;
  let tatText = "24 hours";

  if (mode === "24hr") {
    tatText = "24 hours";
  } else if (mode === "24-48hr") {
    tatText = "24-48 hours";
  } else if (mode === "5days") {
    const target = addDays(new Date(), 5);
    tatText = `5 days (time till ${formatDateDDMonthYYYY(target)})`;
  } else if (mode === "10days") {
    const target = addDays(new Date(), 10);
    tatText = `10 days (time till ${formatDateDDMonthYYYY(target)})`;
  } else if (mode === "2wd") {
    tatText = "2 working days";
  } else if (mode === "5wd") {
    tatText = "5 working days";
  } else if (mode === "10wd") {
    tatText = "10 working days";
  } else if (mode === "custom") {
    const days = Number.isFinite(customDays) && customDays > 0 ? customDays : 1;
    if (customType === "normal") {
      if (showExact) {
        const target = addDays(new Date(), days);
        tatText = `${days} ${days === 1 ? "day" : "days"} (time till ${formatDateDDMonthYYYY(target)})`;
      } else {
        tatText = `${days} ${days === 1 ? "day" : "days"}`;
      }
    } else {
      tatText = `${days} ${days === 1 ? "working day" : "working days"}`;
    }
  }

  const parts = [
    "Greetings from PolicyBazaar.com!",
    "",
    "This is with reference to your request.",
    "",
    "We apologize for the delay in the update.",
    "",
    "We would like to inform you that we are checking the details with the concerned team/insurance company.",
    "",
    `Request you to kindly allow us ${tatText} to share the status update.`,
    "",
    "We appreciate your patience and understanding."
  ];

  if (s.cancellationFee) {
    parts.push(
      "",
      "Additionally, please note that there will be an INR 118 administrative fee, along with a deduction based on the policy usage, which will be determined by the insurer after the cancellation request is raised."
    );
  }

  return parts.join("\n");
}

function expandAbbreviations(str) {
  if (!str) return "";
  let res = str;
  res = res.replace(/\bzd\b/gi, "zero depreciation");
  res = res.replace(/\bsaod\b/gi, "stand alone own damage policy");
  res = res.replace(/\bod\b/gi, "stand alone own damage policy");
  res = res.replace(/\bot\b/gi, "ownership transfer");
  res = res.replace(/\bcpa\b/gi, "compulsory personal accident (CPA) cover");
  res = res.replace(/\btp\b/gi, "third party");
  res = res.replace(/\bncb\b/gi, "no claim bonus");
  res = res.replace(/\bpyp\b/gi, "previous year policy");
  res = res.replace(/\brc\b/gi, "registration certificate");
  res = res.replace(/\bpoi\b/gi, "Period of Insurance (POI)");
  res = res.replace(/\balt policy\b/gi, "alternative policy for same vehicle");
  res = res.replace(/\balt\b/gi, "alternative policy for same vehicle");
  res = res.replace(/\brsa\b/gi, "Roadside Assistance (RSA)");
  res = res.replace(/\bcc\b/gi, "Cubic Capacity");
  res = res.replace(/\b(mmv|mv)\b/gi, "Make, Model & Variant");
  res = res.replace(/\b(comp|compre)\b/gi, "comprehensive policy");
  res = res.replace(/\b(endt|endts)\b/gi, "endorsement");
  return res;
}

/* ---------- REQUEST CLOSURE ---------- */
function splitClosureConcerns(raw) {
  // Split before expansion because MMV itself contains a comma and an ampersand.
  return raw.split(/[,;&+\r\n]|(?<!\d)\/|\band\b/i).map(s => s.trim()).filter(Boolean);
}

function polishConcern(raw) {
  const items = splitClosureConcerns(raw);
  const labels = new Set();
  for (const item of items) {
    const label = polishSingleConcern(item);
    if (!label) return expandAbbreviations(raw);
    labels.add(label);
  }
  if (!labels.size) return raw;
  return new Intl.ListFormat("en", { type: "conjunction" }).format(labels);
}

// Match entire concerns so a word like "transfer" cannot override its context.
const closureTopics = [
  [/^(?:contact )?e-?mail(?: address| id)?$/, "Email ID update"],
  [/^(?:rc|registration certificate) copy$/, "Registration Certificate copy"],
  [/^(?:rc|registration certificate) transfer date$/, "Registration Certificate transfer date"],
  [/^(?:rc|registration certificate) transfer$/, "Registration Certificate transfer"],
  [/^(?:reg|registration) date$/, "Registration date"],
  [/^bank transfer$/, "Bank transfer"],
  [/^refund transfer$/, "Refund transfer"],
  [/^name transfer$/, "Name transfer"],
  [/^engine protection(?: cover)?$/, "Engine protection cover"],
  [/^(?:cpa|compulsory personal accident)(?: cover)? cancellation$/, "CPA cover cancellation"],
  [/^(?:ncb|no claim bonus) transfer$/, "No Claim Bonus transfer"],
  [/^(?:pyp|previous year policy|previous policy) copy$/, "Previous Year Policy copy"],
  [/^(?:ncb|no claim bonus) (?:cert|certificate|certifiace)$/, "Ncb Certificate"],
  [/^(?:ncb|no claim bonus) (?:(?:confirmation|confirmaton) )?(?:letter|latter)$/, "Ncb Confirmation Letter"],
  [/^(?:ncb|no claim bonus) (?:confirmation|confirmaton)$/, "Ncb Confirmation Letter"],
  [/^(?:ncb|no claim bonus)(?: update)?$/, "No Claim Bonus update"],
  [/^(?:add?[- ]?ons? (?:cancel|cancellation|removal)|(?:cancel|cancellation|remove|removal)(?: of)? add?[- ]?ons?)$/, "Add-on cancellation"],
  [/^add?[- ]?ons?$/, "Add-ons"],
  [/^(?:rsa|roadside assistance)(?: reimbursement)?$/, "Roadside Assistance (RSA) reimbursement"],
  [/^(?:address|addr)$/, "Address update"],
  [/^nominee(?: details)?$/, "Nominee details update"],
  [/^(?:(?:policy )?cancel(?:lation)?|cancel policy)$/, "Policy cancellation"],
  [/^(?:mobile|phone|contact)(?: number| no| num)?$/, "Mobile number update"],
  [/^mail$/, "Email ID update"],
  [/^(?:owner |insured )?name$/, "Name correction"],
  [/^chassis(?: number| no| num)?$/, "Chassis number correction"],
  [/^engine(?: number| no| num)?$/, "Engine number correction"],
  [/^(?:(?:vehicle )?(?:reg|registration)(?: number| no| num)?|vehicle (?:number|no|num))$/, "Registration number correction"],
  [/^(?:model|variant|make|mmv|mv)$/, "Make, Model & Variant correction"],
  [/^(?:pyp|previous year(?: policy)?|previous policy)$/, "Previous policy details update"],
  [/^gender$/, "Gender correction"],
  [/^(?:dob|date of birth)$/, "Date of birth correction"],
  [/^(?:ot|ownership(?: transfer)?|transfer of ownership)$/, "Ownership Transfer"],
  [/^(?:tp|third[- ]party)$/, "Third-Party details update"],
  [/^(?:cpa|(?:compulsory )?personal accident)(?: cover)?$/, "Compulsory Personal Accident (CPA) cover update"]
];

function polishSingleConcern(raw) {
  const clean = raw.trim().toLowerCase().replace(/\s+/g, " ").replace(/\.$/, "")
    .replace(/\breg(?:n|i?st[a-z]{1,7}ion)\b(?=\s+(?:number|no|num)\b)/g, "registration");
  for (const [pattern, label] of closureTopics) {
    if (pattern.test(clean) || clean === label.toLowerCase()) return label;
  }
  if (clean.split(" ").length > 8 || raw.length > 50) return null;
  return expandAbbreviations(raw);
}

function buildClosure() {
  const manual = (appState.manualText || "").trim();
  const warningActive = appState.sectionSelections.claimWarning;
  const temporary = appState.sectionSelections.temporaryClosure;

  let closureParagraph = "";
  if (temporary) {
    const topic = manual ? " regarding " + polishConcern(manual) : "";
    const requirements = (appState.fieldValues.pendingRequirements || "")
      .split(/\r?\n/).map(line => line.trim().replace(/^[•*-]\s+/, "")).filter(Boolean);
    closureParagraph = `As discussed over the phone${topic}, you need more time to provide the required documents. We are temporarily closing your request until we receive them.`;
    if (requirements.length) {
      closureParagraph += "\n\nPending requirements:\n" + requirements.map(item => "• " + item).join("\n");
    }
    closureParagraph += "\n\nPlease reply to this email with the required documents and details when they are ready so that we can reopen your case and continue processing your request.";
  } else if (warningActive) {
    closureParagraph = `We would like to inform you that, as per the telephonic conversation, we are proceeding with the closure of this request for now.`;
  } else {
    closureParagraph = `We would like to inform you that, as per the telephonic conversation, we are proceeding with the closure of this request as your query has been addressed.`;
  }

  if (manual && !temporary) {
    const cleanLower = manual.toLowerCase();
    const isMapped = [
      "ncb", "no claim bonus", "address", "addr", "nominee", "cancellation", "cancel",
      "mobile", "phone", "contact", "number", "email", "mail", "name", "owner name",
      "chassis", "engine", "reg", "registration", "vehicle number", "model", "variant",
      "make", "pyp", "previous year", "previous policy", "gender", "dob", "date of birth",
      "third party", "tp", "cpa", "ot", "ownership transfer", "ownership", "transfer",
      "claim", "inspection", "video", "charges"
    ].some(k => cleanLower.includes(k)) || manual.split(/\s+/).length <= 8;

    if (isMapped) {
      const polished = polishConcern(manual);
      if (warningActive) {
        closureParagraph = `We would like to inform you that, as per the telephonic conversation regarding your query/request for ${polished}, we are proceeding with the closure of this request for now.`;
      } else {
        closureParagraph = `We would like to inform you that, as per the telephonic conversation regarding your query/request for ${polished}, we are proceeding with the closure of this request as the necessary details have been shared and you do not wish to proceed further as of now.`;
      }
    } else {
      if (warningActive) {
        closureParagraph = `We would like to inform you that, as per the telephonic conversation, we are proceeding with the closure of this request for now.\n\n${manual}`;
      } else {
        closureParagraph = `We would like to inform you that, as per the telephonic conversation, we are proceeding with the closure of this request as your query has been addressed.\n\n${manual}`;
      }
    }
  }

  const parts = [
    "Greetings from PolicyBazaar.com!",
    "",
    "This is with reference to your request.",
    "",
    closureParagraph
  ];

  if (warningActive) {
    parts.push(
      "",
      "We would also like to apprise you that in the event of a claim, any incorrect details on the policy copy may lead to complications or claim rejection from the insurer. Therefore, we request you to kindly arrange the required documents at the earliest and get the details verified or endorsed to avoid any issues during a claim."
    );
  }

  parts.push(
    "",
    "We appreciate your understanding in this regard."
  );
  return parts.join("\n");
}

/* ---------- COMPLETE MISMATCH ---------- */
function buildCompleteMismatch() {
  const s = appState.sectionSelections;

  if (s.correctionCancellationNotPossible) {
    return [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is in reference to your email regarding the Twowheeler Insurance policy.",
      "",
      "We regret to inform you that neither endorsement nor cancellation/refund can be processed, as the complete vehicle details (Registration, Chassis number, and Engine number) are mismatched. This indicates that the insurance does not belong to your vehicle's RC. To avoid any claim or traffic issues, we kindly advise you to book a new policy for your vehicle."
    ].join("\n");
  }

  const parts = [
    "Greetings from PolicyBazaar.com!",
    "",
    "This is with reference to your request.",
    "",
    "We would like to inform you that the details mentioned in the policy are completely mismatched, as the Registration Number, Chassis Number, and Engine Number do not match the vehicle's Registration Certificate."
  ];

  parts.push(
    "",
    "To process the correction, we require the Registration Certificate of the same vehicle reflecting the correct Registration Number, Chassis Number, and Engine Number. Without the correct Registration Certificate, the requested correction cannot be processed."
  );

  if (s.includeCancellation) {
    parts.push(
      "",
      "Alternatively, if you wish to proceed with cancellation of the policy, the insurer requires an alternative policy issued for the same vehicle with the correct Registration Number, Chassis Number, and Engine Number.",
      "",
      "Additionally, please note that there will be an INR 118 administrative fee, along with a deduction based on the policy usage, which will be determined by the insurer after the cancellation request is raised."
    );
  }

  parts.push(
    "",
    "We appreciate your understanding in this regard."
  );

  return parts.join("\n");
}

/* ---------- CHANGES NOT POSSIBLE ---------- */
function buildChangeNotPossible() {
  const s = appState.sectionSelections;
  let change = (appState.fieldValues.notPossibleChange || "").trim();

  // Automatically expand abbreviations
  change = expandAbbreviations(change);
  change = change.replace(/\bidv\b(?!\s*\(Insured Declared Value\))/gi, "IDV (Insured Declared Value)");

  if (s.runningClaimMode) {
    const changeDetail = change ? ` for ${change}` : "";
    return [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request regarding the endorsement of your insurance policy.",
      "",
      `We would like to inform you that your request${changeDetail} cannot be processed at this stage due to an active, ongoing claim on your policy. The insurance company can process endorsement requests only after the current claim is closed.`,
      "",
      "We kindly request you to raise a fresh endorsement request once your claim is closed, along with a copy of the Claim Closure Letter (if applicable).",
      "",
      "We sincerely regret any inconvenience caused and appreciate your understanding in this regard."
    ].join("\n");
  }

  if (s.pypActiveMode) {
    const targetField = change || "Period of Insurance (POI)";
    return [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request regarding the endorsement of your insurance policy.",
      "",
      `We would like to inform you that the requested endorsement or changes cannot be processed at this stage, as your current policy has not started yet. The insurance company can only correct the ${targetField} once the policy becomes active.`,
      "",
      "We kindly request you to raise a fresh endorsement request once your policy is active.",
      "",
      "We sincerely regret any inconvenience caused and appreciate your understanding in this regard."
    ].join("\n");
  }

  if (s.previousPolicyActiveMode) {
    const targetField = change || "correction";
    return [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your request regarding the endorsement of your insurance policy.",
      "",
      `We would like to inform you that the requested ${targetField} cannot be processed at this stage, as your previous year policy is still active.`,
      "",
      "The insurance company can process this request only after the previous year policy has expired. We kindly request you to raise a fresh endorsement request once it has expired.",
      "",
      "We sincerely regret any inconvenience caused and appreciate your understanding in this regard."
    ].join("\n");
  }

  const reason = (appState.fieldValues.notPossibleReason || "").trim();

  const parts = [
    "Greetings from PolicyBazaar.com!",
    "",
    "This is with reference to your request regarding the endorsement in your insurance policy."
  ];

  if (change) {
    parts.push(
      "",
      `We would like to inform you that the requested ${change} cannot be processed at this stage.`
    );
  } else {
    parts.push(
      "",
      "We would like to inform you that the requested endorsement or changes cannot be processed at this stage."
    );
  }

  if (reason) {
    let reasonText = expandAbbreviations(reason);
    const lower = reasonText.toLowerCase();
    if (lower.startsWith("since") || lower.startsWith("because") || lower.startsWith("as ")) {
      reasonText = "Please note that " + reasonText;
    }
    // Capitalize first character
    reasonText = reasonText.charAt(0).toUpperCase() + reasonText.slice(1);
    if (!reasonText.endsWith(".")) {
      reasonText += ".";
    }
    parts.push(
      "",
      reasonText
    );
  }

  parts.push(
    "",
    "We sincerely regret the inconvenience caused to you and appreciate your understanding in this regard."
  );

  return parts.join("\n");
}

/* ---------- SBI OT ---------- */
function buildSbiOt() {
  const s = appState.sectionSelections;
  const rawAmt = appState.fieldValues.amount || "";
  const cleaned = cleanAmount(rawAmt);
  const amt = cleaned ? formatIndianNumber(cleaned) : "50";
  const link = (appState.fieldValues.link || "").trim() || "[PAYMENT LINK]";

  const parts = [
    "Greetings from Policybazaar.com!",
    "",
    "This is in reference to your request regarding the Transfer of Ownership for your vehicle insurance policy."
  ];

  const formattedDocs = getFormattedDocuments();
  const ownerDetailsBlock = "New Owner Details:\n" +
    "• Address\n" +
    "• Email ID\n" +
    "• Mobile Number\n" +
    "• Date of Birth (DOB)\n" +
    "• Marital Status\n" +
    "• Nominee Name\n" +
    "• Nominee DOB\n" +
    "• Nominee Relationship with the Insured";

  if (s.docsDetailsSection !== false && s.clarification) {
    let otDocs = formattedDocs.length > 0
      ? "Documents Required:\n" + formattedDocs.map(d => `• ${d}`).join("\n") + "\n\n"
      : "";
    const nameDocs = appState.nameCorrectionDocs?.length > 0
      ? appState.nameCorrectionDocs.map(d => `• ${documentTitle(d)}`).join("\n")
      : "• Clear copy of the vehicle's Registration Certificate\n• Insured's ID proof (Aadhaar Card / PAN Card) reflecting the correct spelling of the name";
    parts.push(
      "",
      "To proceed further, we request you to kindly confirm whether this request is for an Ownership Transfer or a Name Correction. Please share the respective documents and details as per your requirement:",
      "",
      "OPTION 1: For Ownership Transfer",
      "",
      otDocs + (s.newOwnerDetails !== false ? ownerDetailsBlock : "").trim(),
      "",
      "OPTION 2: For Name Correction",
      "",
      "Documents Required:\n" + nameDocs + "\n\nDetails Required:\n• Exact spelling of the Insured's Name to be corrected"
    );
  } else if (s.docsDetailsSection !== false && (formattedDocs.length > 0 || s.newOwnerDetails)) {
    const hasDocs = formattedDocs.length > 0;
    const hasDetails = s.newOwnerDetails !== false;
    let docBlock = hasDocs && hasDetails
      ? "To proceed further with your request, we kindly request you to share the following documents and details:\n"
      : hasDocs
        ? "To proceed further with your request, we kindly request you to share the following documents:\n"
        : "To proceed further with your request, we kindly request you to share the following details:\n";
    for (const d of formattedDocs) {
      docBlock += `\n\u2022 ${d}`;
    }

    if (hasDetails) {
      docBlock += (hasDocs ? "\n\n" : "") + ownerDetailsBlock;
    }

    parts.push("", docBlock);
  }

  if (s.paCoverSection) {
    parts.push(
      "",
      "Also, we request you to share a declaration stating whether you wish to add the Personal Accident (PA) Cover for Owner-Driver to your policy:\n\n" +
      "\u2022 If you want to add the PA Cover: Please share a copy of your Driving License (DL) along with the nominee details.\n" +
      "\u2022 If you DO NOT want to add the PA Cover: Please share the reason for opting out. The insurer considers the following valid reasons:\n" +
      "  1. Owner does not have a valid driving license\n" +
      "  2. Already have a personal accidental cover\n" +
      "  3. Owner is not driving the vehicle"
    );
  }

  if (s.ownershipDeclaration !== false) {
    parts.push(
      "",
      "Please share below declaration on mail:",
      "",
      "\"I certify that I have applied for the transfer of ownership in policy no. __________________ and there is no known or reported loss till date. I certify that the above facts are true to the best of my knowledge and if found false, I am liable for it and Insurer has the right to cancel the policy without any refund.\""
    );
  }

  if (s.shortfallPayment) {
    let noteText = `We wish to inform you there is a shortfall Rs. ${amt}/- in the premium amount as confirmed by the Insurer.`;
    if (s.paCoverSection) {
      noteText = `Note - If you do not want PA cover for owner driver, we request you to make the payment of Rs. ${amt}/- using the link below and share the screenshot after making the payment:\n\n${link}\n\nWe wish to inform you there is a shortfall Rs. ${amt}/- in the premium amount as confirmed by the Insurer.`;
    } else {
      noteText = `We request you to make the shortfall payment of Rs. ${amt}/- using the link below and share the screenshot after making the payment:\n\n${link}\n\nWe wish to inform you there is a shortfall Rs. ${amt}/- in the premium amount as confirmed by the Insurer.`;
    }
    parts.push("", noteText);
  }

  if (s.tat) {
    parts.push(
      "",
      "We would like to apprise you that the turnaround time for getting the changes done in your policy will take 10 days."
    );
  }

  if (s.charges) {
    parts.push(
      "",
      "We would like to inform you that there will be charges applicable for the changes required in your policy, which we will be able to confirm post the insurer's confirmation. We shall keep you informed in our future communication."
    );
  }

  if (s.inspection) {
    parts.push(
      "",
      "An inspection of your vehicle is required as per the insurer's guidelines, which we will update you along with the charges for the same."
    );
  }

  if (s.originalCopy) {
    parts.push(
      "",
      "We request you to kindly keep the Endorsed copy along with your original policy copy for future reference."
    );
  }

  return parts.join("\n");
}

/* ---------- BANK STATEMENT ---------- */
function buildBankStatement() {
  const s = appState.sectionSelections;

  let tatText = "24-48 hours";
  if (s.tatType === "2wd") tatText = "2 working days";
  else if (s.tatType === "5wd") tatText = "5 working days";
  else if (s.tatType === "7wd") tatText = "7 working days";
  else if (s.tatType === "custom") {
    const days = parseInt(appState.fieldValues.statementCustomDays, 10);
    const unit = days === 1 ? "working day" : "working days";
    tatText = `${Number.isFinite(days) && days > 0 ? days : 1} ${unit}`;
  }

  return [
    "Greetings from PolicyBazaar.com!",
    "",
    "This is with reference to your request.",
    "",
    "We would like to inform you that the refund has already been processed by the Insurance Company. If the refund amount is not reflecting in your account, we request you to kindly share your statement.",
    "",
    "Please share the bank/payment statement of the payment source (Credit Card/Debit Card/Bank Account/UPI) or the bank details provided for the refund, from payment date to till date.",
    "",
    `Once we receive the statement, we will check the status with the Insurer/Bank and update you within ${tatText}.`,
    "",
    "We appreciate your patience and understanding."
  ].join("\n");
}

/* ---------- VAS VOUCHER ---------- */
function buildVasVoucher() {
  return [
    "Greetings from PolicyBazaar.com!",
    "",
    "This is with reference to your request regarding the Value Added Service (VAS).",
    "",
    "Please find attached the voucher to avail of your Value Added Service (VAS).",
    "",
    "For any further queries or detailed information, you can contact the service helpline number provided at the bottom of the voucher.",
    "",
    "In case of any queries, you can write to us at care@policybazaar.com or reply directly to this email.",
    "",
    "We appreciate your understanding in this regard."
  ].join("\n");
}

/* ---------- M PARIVAHAN MAIL ---------- */
function buildMParivahanMail() {
  const s = appState.sectionSelections;
  const parts = [];

  if (s.greeting !== false) parts.push("Greetings from PolicyBazaar.com!");
  if (s.reference !== false) parts.push("This is with reference to your request.");

  if (s.forwarded !== false) {
    parts.push("We would like to inform you that we have forwarded your request to the insurer for the necessary update on the M-Parivahan / VAHAN portal.");
  }

  const formattedDocs = getFormattedDocuments();
  const docDetails = buildDocumentsAndDetailsText({
    includeDocs: s.documents,
    includeDetails: s.details,
    formattedDocs,
    detailsText: appState.manualText
  });
  if (docDetails.length > 0) {
    parts.push(...docDetails);
  }

  if (s.tat !== false) {
    const mode = appState.fieldValues.mParivahanTatMode || "10days";
    let tatText = "";

    if (mode === "10days") {
      const showExact = s.showExactDate !== false;
      if (showExact) {
        const target = addDays(new Date(), 10);
        tatText = `10 days (time till ${formatDateDDMonthYYYY(target)})`;
      } else {
        tatText = "10 days";
      }
    } else if (mode === "7wd") {
      tatText = "7 working days";
    } else if (mode === "custom") {
      const days = parseInt(appState.fieldValues.mParivahanCustomDays, 10) || 10;
      const customType = appState.fieldValues.mParivahanCustomType || "working";
      const showExact = !!s.showExactDate;

      if (customType === "normal") {
        if (showExact) {
          const target = addDays(new Date(), days);
          tatText = `${days} ${days === 1 ? "day" : "days"} (time till ${formatDateDDMonthYYYY(target)})`;
        } else {
          tatText = `${days} ${days === 1 ? "day" : "days"}`;
        }
      } else {
        tatText = `${days} ${days === 1 ? "working day" : "working days"}`;
      }
    }

    parts.push(`Request you to kindly allow us ${tatText} to share the status update.`);
  }

  return parts.join("\n\n");
}

/* ---------- TOPUP NOT POSSIBLE ---------- */
function buildTopupNotPossible() {
  const s = appState.sectionSelections;
  const tatLine = s.showExactDate
    ? `Additionally, please note that the turnaround time for making changes to your policy copy can take up to 10 days (till ${formatDateDDMonthYYYY(addDays(new Date(), 10))}).`
    : "Additionally, please note that the turnaround time for making changes to your policy copy can take up to 10 days.";

  const parts = [
    "Greetings from PolicyBazaar.com!",
    "This is in reference to your request.",
    "We would like to inform you that a top-up is not possible. However, the plan can be changed from Limited Kilometer to a regular plan. If you are agreeable to this change, please confirm.",
    tatLine,
    "There may also be charges and an inspection applicable, which will be communicated to you in future correspondence.",
    "We kindly request that you keep the endorsed copy along with your original policy copy for future reference."
  ];

  if (s.odometerPhoto) {
    parts.push("We also request you to share the odometer reading photo for further processing.");
  }

  return parts.join("\n\n");
}

/* ---------- KM TOP UP REQUEST ---------- */
function buildKmTopupRequest() {
  const s = appState.sectionSelections;
  const parts = [
    "Greetings from PolicyBazaar.com!",
    "This is with reference to your request.",
    "We would like to apprise you that you can opt for the following kilometer top-up slabs:\n\n" +
    "\u2022 2,000 KM\n" +
    "\u2022 3,000 KM\n" +
    "\u2022 4,000 KM\n" +
    "\u2022 5,000 KM\n" +
    "\u2022 6,000 KM",
    "Kindly confirm your required kilometer top-up so that we can proceed further with your request."
  ];

  if (s.tat !== false) {
    const tatLine = s.showExactDate
      ? `We would like to apprise you that the turnaround time for getting the changes made in your policy copy can take up to 10 days (time till ${formatDateDDMonthYYYY(addDays(new Date(), 10))}).`
      : "We would like to apprise you that the turnaround time for getting the changes made in your policy copy can take up to 10 days.";
    parts.push(tatLine);
  }

  if (s.charges !== false) {
    parts.push("We would like to update you that there may be charges and inspection applicable, which shall be communicated to you in future communication.");
  }

  if (s.originalCopy !== false) {
    parts.push("We request you to kindly keep the Endorsed copy along with your original policy copy for future reference.");
  }

  if (s.odometerPhoto) {
    parts.push("We also request you to share the odometer reading photo for further processing.");
  }

  return parts.join("\n\n");
}

/* ---------- VEHICLE SUBTYPE CONFIRMATION ---------- */
function buildVehicleSubtypeConfirmation() {
  const s = appState.sectionSelections;
  const parts = [
    "Greetings from PolicyBazaar.com!",
    "This is with reference to your request."
  ];

  const formattedDocs = getFormattedDocuments();
  const docDetails = buildDocumentsAndDetailsText({
    includeDocs: s.documents,
    includeDetails: s.details,
    formattedDocs,
    detailsText: appState.manualText
  });
  if (docDetails.length > 0) {
    parts.push(...docDetails);
  }

  if (s.documents && formattedDocs.some(doc => doc.endsWith(documentTitle(CUSTOMER_FORM)))) {
    parts.push("Please find the Customer Option Form attached to this email. Kindly complete the form and send it back by replying to this email.");
  }

  parts.push("Kindly confirm the correct vehicle subtype from the attached snapshot.");

  if (s.tat !== false) {
    parts.push("We would like to apprise you that the turnaround time for getting the changes made in your policy copy can take up to 10 days.");
  }

  if (s.charges !== false) {
    parts.push("We would like to update you that there may be charges and inspection applicable, which shall be communicated to you in future communication.");
  }

  if (s.originalCopy !== false) {
    parts.push("We request you to kindly keep the Endorsed copy along with your original policy copy for future reference.");
  }

  return parts.join("\n\n");
}

/* ---------- CHALLAN / VAHAN UPDATE ---------- */
function buildChallanVahanUpdate() {
  const s = appState.sectionSelections;
  const showExact = !!s.showExactDate;
  let tatText = "10 days";
  if (showExact) {
    const target = addDays(new Date(), 10);
    tatText = `10 days (time till ${formatDateDDMonthYYYY(target)})`;
  }

  const parts = [
    "Greetings from PolicyBazaar.com!",
    "",
    "This is in reference to your request regarding the challan issued due to the policy not reflecting on the mParivahan/Vahan portal.",
    "",
    "To proceed further with updating your policy on the Vahan portal, we kindly request you to share the following document(s):",
    "\u2022 Registration Certificate",
    "\u2022 Aadhaar Card",
    "\u2022 PAN Card",
    "",
    `We request you to kindly allow us ${tatText} to process this and provide you with a status update.`,
    "",
    "Regarding your challan resolution:",
    "1. Once the policy is successfully updated on Vahan, you can contest/claim against the challan with the traffic authorities, as your insurance was active at the time of violation. This will help get the challan cancelled/waived off.",
    "2. If the challan is not waived off, you may pay the fine and share the payment receipt along with your UPI ID with us, and we will reimburse the amount to you.",
    "",
    "We appreciate your understanding and cooperation."
  ];

  return parts.join("\n");
}

/* ---------- TAT ALREADY SHARED ---------- */
function buildTatAlreadyShared() {
  const s = appState.sectionSelections;
  const mode = s.mailMode || "docs_received";

  if (mode === "expedited") {
    return [
      "Greetings from PolicyBazaar.com!",
      "",
      "This is with reference to your recent email regarding the status update of your request.",
      "",
      "We apologize for the inconvenience caused due to the waiting time.",
      "",
      "We would like to inform you that your request is under active processing with the insurance company, and we have already expedited it with the concerned team for a priority resolution.",
      "",
      "Request you to kindly allow us time until the completion of the Turnaround Time (TAT) shared in our earlier communication to share the status update.",
      "",
      "Please be assured that we are tracking your request closely to share the update at the earliest.",
      "",
      "We appreciate your patience and cooperation."
    ].join("\n");
  }

  return [
    "Greetings from PolicyBazaar.com!",
    "",
    "This is with reference to your request.",
    "",
    mode === "no_customer_pendency"
      ? "Your request is currently being processed. We do not need any further documents or information from you at this time."
      : "Thank you for sharing the requested requirements.",
    "",
    mode === "no_customer_pendency"
      ? "In case any additional requirements arise, we will inform you accordingly."
      : "We would like to inform you that we have forwarded your request to the insurance company for processing.",
    "",
    "Request you to kindly allow us time until the completion of the Turnaround Time (TAT) shared in our earlier communication to share the status update.",
    "",
    "We appreciate your patience and cooperation."
  ].join("\n");
}

/* =========================================================
   RENDER � LEFT CONTROLS PANE
   ========================================================= */
function renderControls() {
  const empty = document.getElementById("controlsEmpty");
  const content = document.getElementById("controlsContent");
  const tpl = getActiveTemplate();

  if (!tpl) {
    content.classList.remove("email-active");
    empty.style.display = "";
    content.style.display = "none";
    renderQuickTemplates();
    return;
  }
  empty.style.display = "none";
  content.style.display = "";
  content.classList.toggle("email-active", tpl.category === "EMAIL");

  const activeHeader = tpl.id === "double_deduction_email" && appState.fieldValues.doubleDeductionMode === "proposal_request"
    ? "4W FAKE PROPOSAL REQUEST"
    : tpl.header;
  document.getElementById("activeTplHeader").textContent = tpl.category === "EMAIL" && activeHeader === "EMAIL"
    ? "EMAIL"
    : (tpl.category ? `${tpl.category} / ${activeHeader}` : activeHeader);

  const host = document.getElementById("dynamicControls");
  host.innerHTML = "";

  if (tpl.type === "fixed") {
    const info = document.createElement("div");
    info.className = "control-group";
    info.innerHTML = `<div class="ctrl-label">Auto-copy</div><div style="font-size:12.5px;color:var(--text-soft);">When Auto-copy is checked, opening or editing a mail copies it automatically. Use <b>Copy Mail</b> anytime.</div>`;
    host.appendChild(info);
    if (tpl.id === "unnamed_passenger_cover") {
      const docGrp = createGroup("📄 Documents & Details");
      renderDocumentsAndDetailsControls(docGrp);
      host.appendChild(docGrp);
      if (appState.sectionSelections.documents) wireDocInputEvents();
    }
    renderExtraNoteControls(host);
    return;
  }

  switch (tpl.id) {
    case "blank_mail": renderBlankMailControls(host); break;
    case "send_document": renderSendDocumentControls(host); break;
    case "digilocker": renderDigiLockerControls(host); break;
    case "national_double_deduction_email": renderNationalDoubleDeductionControls(host); break;
    case "four_w_order_id_email": renderFourWOrderIdControls(host); break;
    case "sbi_policy_issuance_email": renderSbiPolicyIssuanceControls(host); break;
    case "bajaj_excess_refund_email": renderBajajExcessRefundControls(host); break;
    case "national_excess_refund_email": renderNationalExcessRefundControls(host); break;
    case "bajaj_double_deduction_email": renderBajajDoubleDeductionControls(host); break;
    case "double_deduction_email": renderDoubleDeductionEmailControls(host); break;
    case "excess_amount_email": renderExcessAmountEmailControls(host); break;
    case "docs_only": renderDocsOnlyControls(host); break;
    case "bajaj_ncb_certificate": renderBajajNcbControls(host); break;
    case "gatepass_national_cancellation": renderGatepassNationalCancellationControls(host); break;
    case "docs_required": renderDocsRequiredControls(host); break;
    case "rf": renderRFControls(host); break;
    case "sf_payment": renderSFControls(host); break;
    case "refund_done": renderRefundControls(host); break;
    case "cancellation": renderCancellationControls(host); break;
    case "duplicate_policy_cancellation":
      renderEmailFieldGroup(host, "Duplicate Policy Details", [
        ["duplicatePolicyNumber", "Existing Policy Number", "Enter policy number"],
        ["duplicatePolicyRefund", "Refund Amount (₹)", "Enter refund amount"]
      ], appState.fieldValues);
      break;
    case "insured_person_change": renderInsuredPersonChangeControls(host); break;
    case "vahan_updated": renderVahanUpdatedControls(host); break;
    case "renewal_contact": renderRenewalControls(host); break;
    case "tat_24hr": renderTat24HrControls(host); break;
    case "tat_already_shared": renderTatAlreadySharedControls(host); break;
    case "ownership_transfer": renderOwnershipTransferControls(host); break;
    case "video_inspection": renderVideoInspectionControls(host); break;
    case "two_w_video_inspection": renderTwoWVideoInspectionControls(host); break;
    case "as_per_rc_no_correction": renderAsPerRcNoCorrectionControls(host); break;
    case "request_closure": renderClosureControls(host); break;
    case "complete_mismatch": renderCompleteMismatchControls(host); break;
    case "m_parivahan_mail": renderMParivahanMailControls(host); break;
    case "bank_statement": renderBankStatementControls(host); break;
    case "vas_voucher": renderVasVoucherControls(host); break;
    case "change_not_possible": renderChangeNotPossibleControls(host); break;
    case "sbi_ot": renderSbiOtControls(host); break;
    case "topup_not_possible": renderTopupNotPossibleControls(host); break;
    case "km_topup_request": renderKmTopupRequestControls(host); break;
    case "vehicle_subtype_confirmation": renderVehicleSubtypeConfirmationControls(host); break;
    case "challan_vahan_update": renderChallanVahanUpdateControls(host); break;
    case "pa_nominee": renderPaNomineeControls(host); break;
  }

  renderExtraNoteControls(host);
}

const attachmentNames = ["Ncb Certificate", "No Claim Bonus Confirmation", "CPA"];

function renderSendDocumentControls(host) {
  const fields = appState.fieldValues;
  const group = createGroup("Attachment");
  const input = document.createElement("input");
  input.type = "text";
  input.className = "text-input";
  input.placeholder = "Type a document name";
  const suggestions = document.createElement("div");
  suggestions.className = "attachment-suggestions";
  for (const name of attachmentNames) {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "chip-opt";
    option.textContent = name;
    option.addEventListener("click", () => {
      input.value = name;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
    });
    suggestions.appendChild(option);
  }
  input.autocomplete = "off";
  input.setAttribute("aria-label", "Document name");
  input.value = fields.documentName || "";
  input.hidden = fields.showDocumentName === false;
  suggestions.hidden = input.hidden;
  input.addEventListener("input", () => {
    fields.documentName = input.value;
    updatePreview();
  });
  const toggle = createToggleRow("Include document name", "Attach the file before sending.", !input.hidden, enabled => {
    fields.showDocumentName = enabled;
    input.hidden = !enabled;
    suggestions.hidden = !enabled;
    if (enabled) input.focus();
    updatePreview();
  });
  group.appendChild(toggle);
  group.appendChild(input);
  group.appendChild(suggestions);
  host.appendChild(group);
}

function renderDigiLockerControls(host) {
  const fields = appState.fieldValues;
  const group = createGroup("Platform");
  const input = document.createElement("input");
  input.type = "text";
  input.className = "text-input";
  input.placeholder = "e.g. CarInfo";
  input.setAttribute("aria-label", "Platform name");
  input.value = fields.platformName || "";
  input.hidden = !fields.useCustomPlatform;
  input.addEventListener("input", () => {
    fields.platformName = input.value;
    updatePreview();
  });

  const toggle = createToggleRow("Use a different platform", "Default: DigiLocker", fields.useCustomPlatform, enabled => {
    fields.useCustomPlatform = enabled;
    input.hidden = !enabled;
    if (enabled) input.focus();
    updatePreview();
  });
  toggle.querySelector("input").setAttribute("aria-label", "Use a different platform");
  group.appendChild(toggle);
  group.appendChild(input);
  host.appendChild(group);
}

function renderExtraNoteControls(host) {
  const grp = createGroup("Extra Note");
  grp.appendChild(createToggleRow(
    "Include Extra Note",
    "Add custom note / text at the end of the mail",
    !!appState.extraNoteActive,
    val => {
      appState.extraNoteActive = val;
      renderControls();
      updatePreview();
    }
  ));

  if (appState.extraNoteActive) {
    const ta = document.createElement("textarea");
    ta.className = "text-area";
    ta.placeholder = "Type your additional note here...";
    ta.value = appState.extraNoteText || "";
    ta.rows = 3;
    ta.style.marginTop = "8px";
    ta.addEventListener("input", () => {
      appState.extraNoteText = ta.value;
      updatePreview(true, true);
    });
    grp.appendChild(ta);
  }

  grp.appendChild(createToggleRow(
    "Insurer Approval (Exception Case)",
    EXCEPTION_NOTE,
    appState.insurerException,
    val => {
      appState.insurerException = val;
      const draft = appState.manualPreviewOverride;
      if (draft !== null) {
        appState.manualPreviewOverride = val
          ? withExceptionNote(draft)
          : draft.replace(EXCEPTION_NOTE, "").trimEnd();
      }
      updatePreview(false, true);
    }
  ));
  host.appendChild(grp);
}

function renderBlankMailControls(host) {
  const grp = createGroup("Compose Mail");

  const lbl = document.createElement("label");
  lbl.className = "ctrl-label";
  lbl.textContent = "Your Custom Message";

  const ta = document.createElement("textarea");
  ta.className = "text-area";
  ta.placeholder = "Type your custom message here...";
  ta.value = appState.manualText;
  ta.rows = 6;
  ta.addEventListener("input", () => {
    appState.manualText = ta.value;
    updatePreview();
  });

  grp.appendChild(lbl);
  grp.appendChild(ta);
  host.appendChild(grp);
}

function renderNationalDoubleDeductionControls(host) {
  const f = appState.fieldValues;
  const grp = createGroup("National Double Deduction");
  const fields = [
    ["ndPolicyNumber", "Policy Number (Subject)", "Enter policy number"],
    ["ndBookingId", "Booking ID (Subject)", "Enter booking ID"],
    ["ndAmount", "Amount", "e.g. 889.00"],
    ["ndOrderId", "Order ID", "Enter order ID"],
    ["ndSignature", "Your Name", "Shivang Jaiswal"]
  ];
  fields.forEach(([key, label, placeholder]) => {
    const lbl = document.createElement("label");
    lbl.className = "ctrl-label";
    lbl.style.marginTop = "10px";
    lbl.textContent = label;
    const input = document.createElement("input");
    input.type = "text";
    input.className = "text-input";
    input.placeholder = placeholder;
    input.value = f[key] || (key === "ndSignature" ? "Shivang Jaiswal" : "");
    input.addEventListener("input", () => {
      f[key] = input.value;
      updatePreview();
    });
    grp.appendChild(lbl);
    grp.appendChild(input);
  });
  host.appendChild(grp);
}

function renderFourWOrderIdControls(host) {
  const f = appState.fieldValues;
  const grp = createGroup("4W Order ID Details");
  const fields = [
    ["fwPolicyNumber", "Policy Number (Subject)", "Enter policy number"],
    ["fwBookingId", "Booking ID (Subject)", "Enter booking ID"],
    ["fwSignature", "Your Name", "Shivang Jaiswal"]
  ];
  fields.forEach(([key, label, placeholder]) => {
    const lbl = document.createElement("label");
    lbl.className = "ctrl-label";
    lbl.style.marginTop = "10px";
    lbl.textContent = label;
    const input = document.createElement("input");
    input.type = "text";
    input.className = "text-input";
    input.placeholder = placeholder;
    input.value = f[key] || (key === "fwSignature" ? "Shivang Jaiswal" : "");
    input.addEventListener("input", () => {
      f[key] = input.value;
      updatePreview();
    });
    grp.appendChild(lbl);
    grp.appendChild(input);
  });
  host.appendChild(grp);
}

function renderSbiPolicyIssuanceControls(host) {
  const f = appState.fieldValues;
  renderEmailFieldGroup(host, "SBI Policy Issuance Details", [
    ["sbiPolicyNumber", "Policy Number (Subject)", "Enter policy number"],
    ["sbiRegistrationNumber", "Registration Number", "e.g. AP39KQ8242"],
    ["sbiSignature", "Your Name", "Shivang Jaiswal"]
  ], f);
}

function renderBajajExcessRefundControls(host) {
  renderEmailFieldGroup(host, "Bajaj Excess Refund Details", [
    ["bjTo", "To / Name", "e.g. Shweta", "Shweta"],
    ["bjPolicyNumber", "Policy Number", "Enter policy number"],
    ["bjVehicleNumber", "Vehicle Number", "e.g. DL01AB1234"],
    { refundPrefix: "bj", label: "Excess Amount" },
    ["bjBookingId", "Booking ID", "Enter booking ID"],
    ["bjSignature", "Your Name", "Shivang Jaiswal"]
  ], appState.fieldValues);
}

function renderNationalExcessRefundControls(host) {
  const f = appState.fieldValues;
  renderEmailFieldGroup(host, "National Excess Refund Details", [
    { refundPrefix: "ne", label: "Excess Refund Amount" },
    ["neOrderNo", "Order No.", "Enter order number"],
    ["neSettlementDate", "Settlement Date", "e.g. 11-Aug-2026"],
    ["neUtr", "UTR No.", "Enter UTR number"],
    ["neBookingId", "Booking ID", "Enter booking ID"],
    ["neSignature", "Your Name", "Shivang Jaiswal"]
  ], f);
}

function renderBajajDoubleDeductionControls(host) {
  const f = appState.fieldValues;
  renderEmailFieldGroup(host, "Bajaj Double Deduction Details", [
    ["bdPolicyNumber", "Policy Number (Subject)", "Enter policy number"],
    ["bdBookingId", "Booking ID (Subject)", "Enter booking ID"],
    ["bdAmount", "Refund Amount", "e.g. 4415"],
    ["bdOrderNo", "Order No.", "Enter order number"],
    ["bdSignature", "Your Name", "Shivang Jaiswal"]
  ], f);
}

// Calculate in whole paise so subtracting decimal amounts stays exact.
function parsePaise(raw) {
  const value = raw.trim().replace(/^(?:₹|rs\.?|inr)\s*/i, "").replace(/\s*\/-$/, "");
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{0,2})?$/.test(value)) return null;
  const [rupees, fraction = ""] = value.replace(/,/g, "").split(".");
  const paise = Number(rupees + fraction.padEnd(2, "0"));
  return Number.isSafeInteger(paise) ? paise : null;
}

function rupeesFromPaise(paise) {
  const fraction = paise % 100;
  return String(Math.floor(paise / 100)) + (fraction ? "." + String(fraction).padStart(2, "0") : "");
}

function refundInputText(raw) {
  const paise = parsePaise(raw || "");
  return paise === null ? "" : rupeesFromPaise(paise);
}

function renderRefundCalculator(group, prefix, label, values) {
  const row = document.createElement("div");
  row.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(min(135px,100%),1fr));gap:0 10px";
  group.appendChild(row);
  function field(parent, key, caption, placeholder) {
    const box = document.createElement("div");
    const lbl = document.createElement("label");
    lbl.className = "ctrl-label";
    lbl.style.marginTop = "10px";
    lbl.textContent = caption;
    const input = document.createElement("input");
    input.id = lbl.htmlFor = prefix + key;
    input.className = "text-input";
    input.inputMode = "decimal";
    input.placeholder = placeholder;
    input.value = values[input.id] || "";
    box.append(lbl, input);
    parent.appendChild(box);
    return input;
  }
  const paid = field(row, "TotalPremium", "Total Premium Paid", "e.g. 9063");
  const premium = field(row, "Premium", "Policy Premium", "e.g. 8900");
  const excess = field(group, "Amount", label + " (auto)", "Paid minus policy premium");
  excess.readOnly = true;
  excess.style.cssText = "background:var(--blue-soft);color:var(--navy);font-weight:600";
  const hint = document.createElement("div");
  hint.setAttribute("role", "status");
  hint.style.cssText = "font-size:12px;color:var(--danger)";
  group.appendChild(hint);

  function calculate() {
    const total = parsePaise(paid.value);
    const cost = parsePaise(premium.value);
    const invalid = (paid.value.trim() && total === null) || (premium.value.trim() && cost === null);
    const ready = total !== null && cost !== null;
    excess.value = ready ? rupeesFromPaise(Math.max(0, total - cost)) : "";
    values[excess.id] = excess.value;
    hint.textContent = invalid ? "Enter a valid amount with up to two decimal places."
      : ready && total <= cost ? "No excess to refund. Check the amounts." : "";
  }
  for (const input of [paid, premium]) {
    input.addEventListener("input", () => {
      values[input.id] = input.value;
      calculate();
      updatePreview();
    });
  }
  calculate();
}

function renderEmailFieldGroup(host, title, fields, values) {
  const grp = createGroup(title);
  fields.forEach(field => {
    if (field.refundPrefix) {
      renderRefundCalculator(grp, field.refundPrefix, field.label, values);
      return;
    }
    const [key, label, placeholder, defaultValue] = field;
    const lbl = document.createElement("label");
    lbl.className = "ctrl-label";
    lbl.style.marginTop = "10px";
    lbl.textContent = label;
    const input = document.createElement("input");
    input.type = "text";
    input.className = "text-input";
    input.placeholder = placeholder;
    input.value = values[key] || defaultValue || (key.endsWith("Signature") ? "Shivang Jaiswal" : "");
    input.addEventListener("input", () => { values[key] = input.value; updatePreview(); });
    grp.appendChild(lbl);
    grp.appendChild(input);
  });
  host.appendChild(grp);
}

function renderDoubleDeductionEmailControls(host) {
  const f = appState.fieldValues;
  const modeGrp = createGroup("Email Type");
  const modeWrap = document.createElement("div");
  modeWrap.className = "chip-select";
  [
    ["approval", "Refund Approval Mail"],
    ["proposal_request", "4W Proposal Request"]
  ].forEach(([value, label]) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip-opt" + ((f.doubleDeductionMode || "approval") === value ? " active" : "");
    btn.textContent = label;
    btn.addEventListener("click", () => {
      f.doubleDeductionMode = value;
      renderControls();
      updatePreview();
    });
    modeWrap.appendChild(btn);
  });
  modeGrp.appendChild(modeWrap);
  host.appendChild(modeGrp);

  const grp = createGroup("Case Details");
  const fields = [
    ["ddPolicyNumber", "Policy Number (Subject)", "Enter policy number"],
    ["ddBookingId", "Booking ID (Subject)", "Enter booking ID"]
  ];

  if ((f.doubleDeductionMode || "approval") === "approval") {
    fields.push(
      ["ddAmount", "Amount", "e.g. 889.00"],
      ["ddOrderId", "Order ID", "Enter order ID"]
    );
  }
  fields.push(["ddSignature", "Your Name", "Enter your name"]);

  fields.forEach(([key, label, placeholder]) => {
    const lbl = document.createElement("label");
    lbl.className = "ctrl-label";
    lbl.style.marginTop = "10px";
    lbl.textContent = label;
    const input = document.createElement("input");
    input.type = "text";
    input.className = "text-input";
    input.placeholder = placeholder;
    input.value = f[key] || "";
    input.addEventListener("input", () => {
      f[key] = input.value;
      updatePreview();
    });
    grp.appendChild(lbl);
    grp.appendChild(input);
  });
  host.appendChild(grp);
}

function renderExcessAmountEmailControls(host) {
  const f = appState.fieldValues;
  const grp = createGroup("Email Details");
  const fields = [
    ["exTo", "To / Name", "e.g. Shweta"],
    ["exAmount", "Excess Amount", "e.g. 568"],
    ["exBookingId", "Booking ID", "Enter booking ID"],
    ["exSignature", "Your Name", "Shivang Jaiswal"]
  ];
  fields.forEach(([key, label, placeholder]) => {
    const lbl = document.createElement("label");
    lbl.className = "ctrl-label";
    lbl.style.marginTop = "10px";
    lbl.textContent = label;
    const input = document.createElement("input");
    input.type = "text";
    input.className = "text-input";
    input.placeholder = placeholder;
    input.value = f[key] || (key === "exTo" ? "Shweta" : key === "exSignature" ? "Shivang Jaiswal" : "");
    input.addEventListener("input", () => {
      f[key] = input.value;
      updatePreview();
    });
    grp.appendChild(lbl);
    grp.appendChild(input);
  });
  host.appendChild(grp);
}

function renderBajajNcbControls(host) {
  const s = appState.sectionSelections;
  const policyHints = {
    ask: "Customer chooses whether to cancel or continue the policy.",
    cancel: "Cancel policy (OD refund after usage deduction, TP retained).",
    continue: "Continue policy (NCB recovery + inspection)."
  };
  let policyHintEl = null;

  function choices(title, key, items, hintText) {
    const group = createGroup(title);
    const row = document.createElement("div");
    row.className = "chip-select";
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", title);
    for (const [value, label] of items) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.className = "chip-opt" + (s[key] === value ? " active" : "");
      button.setAttribute("aria-pressed", String(s[key] === value));
      button.addEventListener("click", () => {
        if (s[key] === value) return;
        s[key] = value;
        if (key === "vehicle") {
          s.policy = value === "sold" ? "ask" : "continue";
          renderControls();
          updatePreview();
          return;
        }
        for (const item of row.children) {
          item.classList.toggle("active", item === button);
          item.setAttribute("aria-pressed", String(item === button));
        }
        if (key === "policy" && policyHintEl) {
          policyHintEl.textContent = policyHints[value] || "";
        }
        updatePreview();
      });
      row.appendChild(button);
    }
    group.appendChild(row);
    let hintEl = null;
    if (hintText) {
      hintEl = document.createElement("div");
      hintEl.className = "toggle-desc";
      hintEl.textContent = hintText;
      group.appendChild(hintEl);
    }
    host.appendChild(group);
    return hintEl;
  }

  const scenarioHint = s.vehicle === "sold"
    ? "Requires RC + Sale Letter (for policy cancellation). Sell letter applies in case of OT."
    : "Requires RC + Vehicle Video + Written Request + NCB Recovery Amount. No Sale Letter or cancellation.";
  choices("Scenario", "vehicle", [
    ["sold", "Vehicle Sold"], ["retained", "Vehicle Not Sold"]
  ], scenarioHint);

  if (s.vehicle === "sold") {
    policyHintEl = choices("Policy Action", "policy", [
      ["ask", "Ask Customer"], ["cancel", "Cancel Policy"], ["continue", "Continue Policy"]
    ], policyHints[s.policy]);
  }

  const options = createGroup("Optional Notes");
  for (const [key, label, desc] of [
    ["tat", "Processing Time", "Mention up to 10 days turnaround time"],
    ["charges", "Charges / Inspection", "Mention applicable charges or inspection"]
  ]) {
    const toggle = createToggleRow(label, desc, s[key], enabled => {
      s[key] = enabled;
      updatePreview();
    });
    toggle.querySelector("input").setAttribute("aria-label", label);
    options.appendChild(toggle);
  }
  host.appendChild(options);
}

function renderGatepassNationalCancellationControls(host) {
  const s = appState.sectionSelections;

  // 1. Alternate Policy Date Type Selector
  const dateGrp = createGroup("Alternate Policy Date");
  const dateWrap = document.createElement("div");
  dateWrap.className = "chip-select";
  dateWrap.style.marginTop = "6px";

  const currentType = s.dateType || "same";

  const optSame = document.createElement("button");
  optSame.type = "button";
  optSame.className = "chip-opt" + (currentType === "same" ? " active" : "");
  optSame.textContent = "Same Date";
  optSame.addEventListener("click", () => {
    s.dateType = "same";
    renderControls();
    updatePreview();
  });

  const optDiff = document.createElement("button");
  optDiff.type = "button";
  optDiff.className = "chip-opt" + (currentType === "diff" ? " active" : "");
  optDiff.textContent = "Different Date";
  optDiff.addEventListener("click", () => {
    s.dateType = "diff";
    renderControls();
    updatePreview();
  });

  dateWrap.appendChild(optSame);
  dateWrap.appendChild(optDiff);
  dateGrp.appendChild(dateWrap);
  host.appendChild(dateGrp);

  // 2. Gate Pass Options (only if different date)
  if (currentType === "diff") {
    const gpGrp = createGroup("Gate Pass Status");
    const gpWrap = document.createElement("div");
    gpWrap.className = "chip-select";
    gpWrap.style.marginTop = "6px";

    const currentGp = s.gatepassStatus || "not_provided";

    const optNotProvided = document.createElement("button");
    optNotProvided.type = "button";
    optNotProvided.className = "chip-opt" + (currentGp === "not_provided" ? " active" : "");
    optNotProvided.textContent = "Old Date / Not Provided";
    optNotProvided.addEventListener("click", () => {
      s.gatepassStatus = "not_provided";
      renderControls();
      updatePreview();
    });

    const optAsk = document.createElement("button");
    optAsk.type = "button";
    optAsk.className = "chip-opt" + (currentGp === "ask_gp" ? " active" : "");
    optAsk.textContent = "Ask for Gate Pass";
    optAsk.addEventListener("click", () => {
      s.gatepassStatus = "ask_gp";
      renderControls();
      updatePreview();
    });

    const optValid = document.createElement("button");
    optValid.type = "button";
    optValid.className = "chip-opt" + (currentGp === "provided_valid" ? " active" : "");
    optValid.textContent = "Valid Date Provided";
    optValid.addEventListener("click", () => {
      s.gatepassStatus = "provided_valid";
      renderControls();
      updatePreview();
    });

    gpWrap.appendChild(optNotProvided);
    gpWrap.appendChild(optAsk);
    gpWrap.appendChild(optValid);
    gpGrp.appendChild(gpWrap);
    host.appendChild(gpGrp);
  }
}

function renderDocsOnlyControls(host) {
  const s = appState.sectionSelections;

  // Documents & Details Group
  const docGrp = createGroup("📄 Documents & Details");
  renderDocumentsAndDetailsControls(docGrp, {
    onDetailsChange: val => {
      s.detailsSection = val;
    }
  });
  host.appendChild(docGrp);
  if (s.documents !== false) wireDocInputEvents();

  // Options Group (Toggles)
  const optGrp = createGroup("Options");
  optGrp.appendChild(createToggleRow(
    "Greeting",
    "Greetings from PolicyBazaar.com!",
    s.greeting !== false,
    val => { s.greeting = val; updatePreview(); }
  ));
  optGrp.appendChild(createToggleRow(
    "Reference",
    "This is with reference to your request.",
    s.reference !== false,
    val => { s.reference = val; updatePreview(); }
  ));
  optGrp.appendChild(createToggleRow(
    "Document Request Line",
    "We kindly request you to share...",
    s.docRequestHeader !== false,
    val => { s.docRequestHeader = val; updatePreview(); }
  ));
  host.appendChild(optGrp);
}

function renderQuickTemplates() {
  const host = document.getElementById("quickTemplates");
  host.innerHTML = "";
  const groups = new Map();
  mailTemplates.forEach(t => {
    const group = t.category || "MAIL TEMPLATES";
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(t);
  });
  if (!groups.has("EMAIL")) groups.set("EMAIL", []);
  const orderedGroups = [...groups.keys()].sort((a, b) => {
    if (a === "EMAIL") return -1;
    if (b === "EMAIL") return 1;
    return 0;
  });
  orderedGroups.forEach(groupName => {
    const templates = groups.get(groupName);
    const isEmailFolder = groupName === "EMAIL";
    const folder = document.createElement("div");
    folder.className = "quick-template-folder" + (isEmailFolder ? " email-folder" : "");
    const groupLabel = document.createElement("div");
    groupLabel.className = "ctrl-label" + (isEmailFolder ? " folder-toggle" : "");
    groupLabel.style.marginTop = "12px";
    groupLabel.textContent = groupName;
    folder.appendChild(groupLabel);
    const items = document.createElement("div");
    items.className = "quick-folder-items";
    if (isEmailFolder) items.style.display = "none";
    templates.forEach(t => {
      const chip = document.createElement("button");
      chip.className = "quick-tpl-chip";
      chip.type = "button";
      chip.textContent = t.header;
      chip.addEventListener("click", () => selectTemplate(t.id));
      items.appendChild(chip);
    });
    folder.appendChild(items);
    if (isEmailFolder) {
      groupLabel.addEventListener("click", () => {
        openEmailFolderModal(templates);
      });
    }
    host.appendChild(folder);
  });
}

function openEmailFolderModal(templates) {
  const old = document.getElementById("emailFolderModal");
  if (old) old.remove();

  const overlay = document.createElement("div");
  overlay.id = "emailFolderModal";
  overlay.className = "email-folder-modal";
  const dialog = document.createElement("div");
  dialog.className = "email-folder-dialog";
  dialog.innerHTML = `<div class="email-folder-dialog-head"><div><div class="email-folder-dialog-title">EMAIL</div><div class="email-folder-dialog-subtitle">Team / internal mails</div></div><button type="button" class="email-folder-close" aria-label="Close">×</button></div>`;
  const list = document.createElement("div");
  list.className = "email-folder-list";
  if (!templates.length) {
    const empty = document.createElement("div");
    empty.className = "email-folder-empty";
    empty.textContent = "No sub-mails added yet";
    list.appendChild(empty);
  } else {
    templates.forEach(t => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "email-folder-mail";
      item.innerHTML = `<span>${escapeHTML(t.header)}</span><small>${escapeHTML(t.description || "")}</small>`;
      item.addEventListener("click", () => {
        overlay.remove();
        selectTemplate(t.id);
      });
      list.appendChild(item);
    });
  }
  dialog.appendChild(list);
  overlay.appendChild(dialog);
  document.body.appendChild(overlay);
  const close = () => overlay.remove();
  dialog.querySelector(".email-folder-close").addEventListener("click", close);
  overlay.addEventListener("click", e => { if (e.target === overlay) close(); });
}

/* ---------- DOCS REQUIRED Controls ---------- */
function renderDocsRequiredControls(host) {
  const s = appState.sectionSelections;
  if (s.documents === undefined) s.documents = true;

  const docGrp = createGroup("📄 Documents & Details");
  renderDocumentsAndDetailsControls(docGrp);
  host.appendChild(docGrp);
  if (s.documents !== false) wireDocInputEvents();

  const optGrp = createGroup("Options");
  optGrp.appendChild(createToggleRow(
    "Include TAT Line",
    "Show turnaround time statement",
    s.tat !== false,
    val => { s.tat = val; updatePreview(); }
  ));
  optGrp.appendChild(createToggleRow(
    "Charges & Inspection Line",
    "Show charges applicable warning",
    !!s.charges,
    val => { s.charges = val; updatePreview(); }
  ));
  optGrp.appendChild(createToggleRow(
    "Original Copy Warning Line",
    "Show keep endorsed copy recommendation",
    !!s.originalCopy,
    val => { s.originalCopy = val; updatePreview(); }
  ));
  host.appendChild(optGrp);
}

/* ---------- VEHICLE SUBTYPE CONFIRMATION Controls ---------- */
function renderVehicleSubtypeConfirmationControls(host) {
  const s = appState.sectionSelections;

  // Documents & Details Group
  const docGrp = createGroup("📄 Documents & Details");
  renderDocumentsAndDetailsControls(docGrp);
  if (s.documents) {
    docGrp.appendChild(createToggleRow("Customer Option Form", "Include this form in the document list", appState.documents.includes(CUSTOMER_FORM), val => {
      appState.documents = appState.documents.filter(doc => doc !== CUSTOMER_FORM);
      if (val) appState.documents.unshift(CUSTOMER_FORM);
      renderControls();
      updatePreview();
    }));
  }
  host.appendChild(docGrp);
  if (s.documents) wireDocInputEvents();

  // Options Group (Toggles)
  const optGrp = createGroup("Options");
  optGrp.appendChild(createToggleRow(
    "Include TAT Line",
    "Show turnaround time statement",
    s.tat !== false,
    val => { s.tat = val; updatePreview(); }
  ));
  optGrp.appendChild(createToggleRow(
    "Charges & Inspection Line",
    "Show charges applicable warning",
    s.charges !== false,
    val => { s.charges = val; updatePreview(); }
  ));
  optGrp.appendChild(createToggleRow(
    "Original Copy Warning Line",
    "Show keep endorsed copy recommendation",
    s.originalCopy !== false,
    val => { s.originalCopy = val; updatePreview(); }
  ));
  host.appendChild(optGrp);
}

/* ---------- RF Controls ---------- */
function renderRFControls(host) {
  const s = appState.sectionSelections;

  /* Documents & Details */
  const docGrp = createGroup("📄 Documents & Details");
  renderDocumentsAndDetailsControls(docGrp, {
    onDocChange: val => {
      if (val) s.updateDate = false; // auto-off per rules
    },
    onDetailsChange: val => {
      if (val) s.updateDate = false;
    }
  });
  if (!appState.workingMode) {
    const modeWrap = document.createElement("div");
    modeWrap.className = "mini-mode-select";
    modeWrap.style.marginTop = "8px";
    modeWrap.setAttribute("aria-label", "Charges and inspection line type");
    [
      ["both", "Both"],
      ["charges", "SF"],
      ["inspection", "VI"]
    ].forEach(([value, label]) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mini-mode-btn" + ((s.chargesMode || "both") === value ? " active" : "");
      btn.textContent = label;
      btn.title = value === "both" ? "Charges and inspection" : value === "charges" ? "Shortfall / charges line only" : "Vehicle inspection line only";
      btn.addEventListener("click", () => {
        s.chargesMode = value;
        if (!s.charges) s.charges = true;
        renderControls();
        updatePreview();
      });
      modeWrap.appendChild(btn);
    });
    docGrp.appendChild(modeWrap);
    docGrp.appendChild(createToggleRow("Charges / Inspection", "Possible charges & inspection note", s.charges, val => { s.charges = val; updatePreview(); }));
  }
  host.appendChild(docGrp);
  if (s.documents) wireDocInputEvents();

  const grp1 = createCollapsibleGroup("Sections", false);
  grp1.appendChild(createToggleRow("Greeting", "Greetings from PolicyBazaar.com!", s.greeting, val => { s.greeting = val; updatePreview(); }));
  grp1.appendChild(createToggleRow("Reference", "This is with reference to your request.", s.reference, val => { s.reference = val; updatePreview(); }));
  grp1.appendChild(createToggleRow("Request Forwarded", "Forwarded to insurance company", s.forwarded, val => { s.forwarded = val; updatePreview(); }));
  grp1.appendChild(createToggleRow("Forward to Insurer", "Forwarded to insurer for the update (for general query / M-Parivahan)", !!s.concernedTeam, val => { s.concernedTeam = val; updatePreview(); }));
  host.appendChild(grp1);

  /* Update Date + Working */
  const dateGrp = createGroup("Timing");
  dateGrp.appendChild(createToggleRow("Exact TAT", appState.workingMode ? "Working-days wording" : "Exact TAT wording", s.updateDate, val => { s.updateDate = val; updatePreview(); }));

  const dateOptionsBtn = document.createElement("button");
  dateOptionsBtn.type = "button";
  dateOptionsBtn.className = "working-btn";
  dateOptionsBtn.style.marginTop = "8px";
  dateOptionsBtn.textContent = appState.showUpdateDateOptions ? "Hide Options" : "Show Options";
  dateOptionsBtn.addEventListener("click", () => {
    appState.showUpdateDateOptions = !appState.showUpdateDateOptions;
    renderControls();
  });
  dateGrp.appendChild(dateOptionsBtn);

  if (appState.showUpdateDateOptions) {
    const workRow = document.createElement("div");
    workRow.className = "working-inline";
    const workBtn = document.createElement("button");
    workBtn.type = "button";
    workBtn.className = "working-btn" + (appState.workingMode ? " active" : "");
    workBtn.textContent = appState.workingMode ? "Working mode" : "Working";
    workBtn.addEventListener("click", () => {
      appState.workingMode = !appState.workingMode;
      if (appState.workingMode) {
        // keep only greeting/reference/forwarded/updateDate ON
        s.greeting = true;
        s.reference = true;
        s.forwarded = true;
        s.updateDate = true;
        s.documents = false;
        s.tat = false;
        s.charges = false;
        s.originalCopy = false;
      }
      renderControls();
      updatePreview();
    });
    workRow.appendChild(workBtn);

    if (appState.workingMode) {
      const chipSel = document.createElement("div");
      chipSel.className = "chip-select";
      chipSel.style.marginTop = "6px";
      for (let i = 1; i <= 10; i++) {
        const c = document.createElement("button");
        c.type = "button";
        c.className = "chip-opt" + (appState.workingDays === i ? " active" : "");
        c.textContent = i;
        c.addEventListener("click", () => {
          appState.workingDays = i;
          renderControls();
          updatePreview();
        });
        chipSel.appendChild(c);
      }
      const lbl = document.createElement("div");
      lbl.className = "ctrl-label";
      lbl.style.marginTop = "10px";
      lbl.textContent = "Working days";
      dateGrp.appendChild(lbl);
      dateGrp.appendChild(chipSel);
    } else {
      const lbl = document.createElement("div");
      lbl.className = "ctrl-label";
      lbl.style.marginTop = "10px";
      lbl.textContent = "Days from today";
      const chipSel = document.createElement("div");
      chipSel.className = "chip-select";
      [5, 7, 10, 14, 21].forEach(n => {
        const c = document.createElement("button");
        c.type = "button";
        c.className = "chip-opt" + (appState.updateDateOffset === n ? " active" : "");
        c.textContent = "+" + n;
        c.addEventListener("click", () => {
          appState.updateDateOffset = n;
          renderControls();
          updatePreview();
        });
        chipSel.appendChild(c);
      });
      dateGrp.appendChild(lbl);
      dateGrp.appendChild(chipSel);
    }

    dateGrp.appendChild(workRow);
  }
  host.appendChild(dateGrp);

  if (!appState.workingMode) {
    /* TAT */
    const tatGrp = createGroup("TAT");
    tatGrp.appendChild(createToggleRow("Include TAT Line", "Turnaround time statement", s.tat, val => { s.tat = val; updatePreview(); }));
    if (s.tat) {
      const tatOptionsBtn = document.createElement("button");
      tatOptionsBtn.type = "button";
      tatOptionsBtn.className = "working-btn";
      tatOptionsBtn.style.marginTop = "8px";
      tatOptionsBtn.textContent = appState.showTatOptions ? "Hide Options" : "Show Options";
      tatOptionsBtn.addEventListener("click", () => {
        appState.showTatOptions = !appState.showTatOptions;
        renderControls();
      });
      tatGrp.appendChild(tatOptionsBtn);

      if (appState.showTatOptions) {
        const chipSel = document.createElement("div");
        chipSel.className = "chip-select";
        chipSel.style.marginTop = "8px";

        const predef = [5, 7, 10];
        const isCustom = !predef.includes(appState.tatDays);

        predef.forEach(n => {
          const c = document.createElement("button");
          c.type = "button";
          c.className = "chip-opt" + (appState.tatDays === n ? " active" : "");
          c.textContent = n + " days";
          c.addEventListener("click", () => {
            appState.tatDays = n;
            renderControls();
            updatePreview();
          });
          chipSel.appendChild(c);
        });

        const customBtn = document.createElement("button");
        customBtn.type = "button";
        customBtn.className = "chip-opt" + (isCustom ? " active" : "");
        customBtn.textContent = "Custom";
        customBtn.addEventListener("click", () => {
          if (!isCustom) {
            appState.tatDays = 3; // Default custom value
          }
          renderControls();
          updatePreview();
        });
        chipSel.appendChild(customBtn);
        tatGrp.appendChild(chipSel);

        if (isCustom) {
          const customWrap = document.createElement("div");
          customWrap.style.marginTop = "10px";
          const lbl = document.createElement("label");
          lbl.className = "ctrl-label";
          lbl.textContent = "Custom TAT Days";
          const inp = document.createElement("input");
          inp.type = "number";
          inp.min = "1";
          inp.className = "text-input";
          inp.value = appState.tatDays;
          inp.addEventListener("input", () => {
            const val = parseInt(inp.value, 10);
            appState.tatDays = Number.isFinite(val) && val > 0 ? val : 1;
            updatePreview();
          });
          customWrap.appendChild(lbl);
          customWrap.appendChild(inp);
          tatGrp.appendChild(customWrap);
        }
      }
    }
    host.appendChild(tatGrp);

    /* Extras */
    const extrasGrp = createGroup("Extras");
    extrasGrp.appendChild(createToggleRow("Original + Endorsed Copy", "Keep both copies note", s.originalCopy, val => { s.originalCopy = val; updatePreview(); }));
    extrasGrp.appendChild(createToggleRow("NCB Note", "Include NCB Confirmation Letter requirement note", s.ncbNote, val => { s.ncbNote = val; updatePreview(); }));
    host.appendChild(extrasGrp);
  }

  // Wire up docs
  if (s.documents) {
    wireDocInputEvents();
  }
}

function getFormattedDocuments() {
  const s = appState.sectionSelections;
  const target = "ADDRESS PROOF REFLECTING THE EXACT SAME ADDRESS TO BE UPDATED";
  return appState.documents.map(d => {
    if (d === target && s.kycAddressOption) {
      return documentTitle("ADDRESS PROOF WITH SAME ADDRESS OR YOU WANT US TO PROCEED WITH THE ADDRESS MENTIONED IN THE KYC DOCUMENTS SHARED BY YOU");
    }
    return documentTitle(d);
  });
}

function renderKycAddressToggle(parentEl) {
  const s = appState.sectionSelections;
  const target = "ADDRESS PROOF REFLECTING THE EXACT SAME ADDRESS TO BE UPDATED";
  const hasAddr = appState.documents.includes(target);

  const existing = parentEl.querySelector(".kyc-toggle-wrap");
  if (existing) existing.remove();

  if (hasAddr) {
    const wrap = document.createElement("div");
    wrap.className = "kyc-toggle-wrap";
    wrap.style.marginTop = "8px";
    wrap.appendChild(createToggleRow(
      "KYC Address Option",
      "Allow customer to proceed with KYC address (Aadhaar Card)",
      !!s.kycAddressOption,
      val => {
        s.kycAddressOption = val;
        updatePreview();
      }
    ));
    parentEl.appendChild(wrap);
  } else {
    s.kycAddressOption = false;
  }
}

function renderDocumentsAndDetailsControls(docGrp, {
  docLabel = "📄 Include Documents",
  docDesc = "Adds document request block",
  detailsLabel = "📝 Include Details",
  detailsDesc = "Adds details request block",
  onDocChange,
  onDetailsChange
} = {}) {
  const s = appState.sectionSelections;

  docGrp.appendChild(createToggleRow(docLabel, docDesc, !!s.documents, val => {
    s.documents = val;
    if (onDocChange) onDocChange(val);
    renderControls();
    updatePreview();
  }));

  if (s.documents) {
    const docWrap = document.createElement("div");
    docWrap.style.marginTop = "8px";
    docWrap.innerHTML = `
      <div class="doc-input-row">
        <input type="text" class="text-input" id="docInput" placeholder="Type document e.g. rc, aadhar, pyp"/>
        <button type="button" class="doc-add-btn" id="docAddBtn">Add</button>
      </div>
      <div class="doc-chips" id="docChips"></div>
    `;
    docGrp.appendChild(docWrap);
  }

  renderDetailsFields(docGrp, detailsLabel, detailsDesc, onDetailsChange);
}

function renderDetailsFields(docGrp, detailsLabel, detailsDesc, onDetailsChange) {
  const s = appState.sectionSelections;
  docGrp.appendChild(createToggleRow(detailsLabel, detailsDesc, !!s.details, val => {
    s.details = val;
    if (onDetailsChange) onDetailsChange(val);
    renderControls();
    updatePreview();
  }));

  if (s.details) {
    const detailsWrap = document.createElement("div");
    detailsWrap.style.marginTop = "8px";

    // Quick-add preset chips
    const presetWrap = document.createElement("div");
    presetWrap.className = "details-preset-wrap";
    presetWrap.style.display = "flex";
    presetWrap.style.flexWrap = "wrap";
    presetWrap.style.gap = "5px";
    presetWrap.style.marginBottom = "8px";

    const DETAIL_PRESETS = [
      { label: "Nominee", lines: ["Nominee Name", "Nominee Date of Birth", "Nominee Relationship"] },
      { label: "Owner", lines: ["Owner Name (Correct Spelling)", "Owner Date of Birth", "Owner Mobile Number"] },
      { label: "Vehicle", lines: ["Make, Model & Variant", "Year of Manufacturing", "Engine Number", "Chassis Number"] },
      { label: "Address", lines: ["Communication Address", "Pincode", "City", "State"] },
      { label: "Bank (NEFT)", lines: ["Bank Name", "Account Holder Name", "Account Number", "IFSC Code"] },
    ];

    DETAIL_PRESETS.forEach(preset => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip-opt";
      chip.style.fontSize = "11px";
      chip.style.padding = "3px 10px";
      chip.textContent = "+ " + preset.label;
      chip.title = preset.lines.join(", ");
      chip.addEventListener("click", () => {
        const current = (appState.manualText || "").trim();
        const currentLines = current ? current.split(/\r?\n/).map(l => l.trim().toLowerCase()) : [];
        const newLines = preset.lines.filter(l => !currentLines.includes(l.toLowerCase()));
        if (newLines.length === 0) return;
        appState.manualText = (current ? current + "\n" : "") + newLines.join("\n");
        renderControls();
        updatePreview();
      });
      presetWrap.appendChild(chip);
    });

    detailsWrap.appendChild(presetWrap);

    const ta = document.createElement("textarea");
    ta.className = "text-area";
    ta.placeholder = "Enter details to request e.g. correct spelling of owner name, nominee DOB...";
    ta.value = appState.manualText || "";
    ta.rows = 3;
    ta.style.width = "100%";
    ta.style.boxSizing = "border-box";
    ta.addEventListener("input", () => {
      appState.manualText = ta.value;
      updatePreview();
    });
    detailsWrap.appendChild(ta);
    docGrp.appendChild(detailsWrap);
  }
}

function wireDocumentPicker(input, btn, chips, onAdd) {
  if (!input || !btn || !chips || input.dataset.wired) return;
  input.dataset.wired = "true";
  const tools = document.createElement("div");
  tools.innerHTML = `
    <div class="doc-recommendations" aria-label="Recommended documents">
      <span>Recommended:</span>
      <button type="button" class="doc-rec-btn" data-doc="aadhar">Aadhaar</button>
      <button type="button" class="doc-rec-btn" data-doc="pan">PAN</button>
      <button type="button" class="doc-rec-btn" data-doc="rc">RC</button>
      <button type="button" class="doc-rec-btn" data-doc="pyp">PYP</button>
      <button type="button" class="doc-rec-btn" data-doc="cof">CUSTOMER OPTION FORM</button>
      <button type="button" class="doc-rec-btn" data-doc="ncb">NCB</button>
    </div>
    <div class="doc-modifiers">
      ${["Clear", "Complete", "Updated", "Valid"].map(label => `
        <label class="doc-clear" title="Apply to the next document only">
          <input type="checkbox" value="${label.toUpperCase()}"> ${label}
        </label>`).join("")}
    </div>`;
  if (appState.activeTemplateId === "ownership_transfer" && input.id === "docInput") {
    const dateButton = document.createElement("button");
    dateButton.type = "button";
    dateButton.className = "doc-rec-btn";
    dateButton.textContent = "RC Transfer Date";
    dateButton.addEventListener("click", () => {
      appState.sectionSelections.details = true;
      const current = (appState.manualText || "").trim();
      if (!formatDetailsList(current).split("\n").some(line => line.endsWith("Registration Certificate Transfer Date"))) {
        appState.manualText = (current ? current + "\n" : "") + "RC Transfer Date";
      }
      renderControls();
      updatePreview();
    });
    tools.querySelector(".doc-recommendations").appendChild(dateButton);
  }
  chips.before(tools);
  const modifiers = tools.querySelectorAll(".doc-modifiers input");
  const add = raw => {
    let doc = normalizeDocument(raw);
    if (!doc) return;
    const prefix = [];
    for (const option of modifiers) {
      if (option.checked && !doc.split(/\s+/).includes(option.value)) prefix.push(option.value);
      option.checked = false;
    }
    doc = [...prefix, doc].join(" ");
    input.value = "";
    onAdd(doc);
  };
  btn.addEventListener("click", () => add(input.value));
  input.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); add(input.value); }
  });
  tools.querySelectorAll(".doc-rec-btn[data-doc]").forEach(button => {
    button.addEventListener("click", () => add(button.dataset.doc));
  });
}

function wireDocInputEvents(nameCorrection = false) {
  const prefix = nameCorrection ? "nameDoc" : "doc";
  const input = document.getElementById(prefix + "Input");
  const btn = document.getElementById(prefix + "AddBtn");
  const chips = document.getElementById(prefix + "Chips");
  if (!chips) return;
  const render = nameCorrection ? renderNameDocChips : renderDocChips;
  wireDocumentPicker(input, btn, chips, doc => {
    const list = nameCorrection ? appState.nameCorrectionDocs : appState.documents;
    if (!list.includes(doc)) list.push(doc);
    if (appState.activeTemplateId === "m_parivahan_mail") {
      appState.sectionSelections.showExactDate = false;
    }
    if (!nameCorrection && appState.activeTemplateId === "vehicle_subtype_confirmation" && doc === CUSTOMER_FORM) renderControls();
    else render(chips);
    updatePreview();
  });
  render(chips);
}


function renderDocChips(host) {
  host.innerHTML = "";
  appState.documents.forEach((d, idx) => {
    const chip = document.createElement("span");
    chip.className = "doc-chip";
    const txt = document.createElement("span");
    txt.textContent = documentTitle(d);
    const rm = document.createElement("button");
    rm.type = "button";
    rm.setAttribute("aria-label", "Remove " + d);
    rm.textContent = "x";
    rm.addEventListener("click", () => {
      appState.documents.splice(idx, 1);
      if (appState.activeTemplateId === "m_parivahan_mail" && appState.documents.length === 0) {
        appState.sectionSelections.showExactDate = true;
      }
      if (appState.activeTemplateId === "sbi_ot" && appState.documents.length === 0) {
        appState.sectionSelections.newOwnerDetails = false;
      }
      renderControls();
      updatePreview();
    });
    chip.appendChild(txt);
    chip.appendChild(rm);
    host.appendChild(chip);
  });

  if (host.parentElement) {
    renderKycAddressToggle(host.parentElement);
  }
}

function renderNameDocChips(host) {
  host.innerHTML = "";
  if (!appState.nameCorrectionDocs) appState.nameCorrectionDocs = [];
  appState.nameCorrectionDocs.forEach((d, idx) => {
    const chip = document.createElement("span");
    chip.className = "doc-chip";
    const txt = document.createElement("span");
    txt.textContent = documentTitle(d);
    const rm = document.createElement("button");
    rm.type = "button";
    rm.setAttribute("aria-label", "Remove " + d);
    rm.textContent = "x";
    rm.addEventListener("click", () => {
      appState.nameCorrectionDocs.splice(idx, 1);
      renderNameDocChips(host);
      updatePreview();
    });
    chip.appendChild(txt);
    chip.appendChild(rm);
    host.appendChild(chip);
  });
}

/* ---------- SF Controls ---------- */
function renderSFControls(host) {
  const s = appState.sectionSelections;
  const grp = createGroup("Payment Details");

  const amtLbl = document.createElement("label");
  amtLbl.className = "ctrl-label";
  amtLbl.textContent = "Shortfall Amount";
  const amtInput = document.createElement("input");
  amtInput.type = "text";
  amtInput.className = "text-input";
  amtInput.placeholder = "e.g. 5000 or Rs. 5000/-";
  amtInput.value = appState.fieldValues.amount || "";
  amtInput.addEventListener("input", () => {
    appState.fieldValues.amount = amtInput.value;
    updatePreview();
  });
  grp.appendChild(amtLbl);
  grp.appendChild(amtInput);

  const linkLbl = document.createElement("label");
  linkLbl.className = "ctrl-label";
  linkLbl.style.marginTop = "10px";
  linkLbl.textContent = "Payment Link";
  const linkInput = document.createElement("input");
  linkInput.type = "text";
  linkInput.className = "text-input";
  linkInput.placeholder = "Paste payment link";
  linkInput.value = appState.fieldValues.link || "";
  linkInput.addEventListener("input", () => {
    appState.fieldValues.link = linkInput.value;
    updatePreview();
  });
  grp.appendChild(linkLbl);
  grp.appendChild(linkInput);

  host.appendChild(grp);

  const optGrp = createGroup("IDV Options");
  optGrp.appendChild(createToggleRow(
    "IDV Change Confirmation",
    "Request confirmation of new IDV along with shortfall payment",
    !!s.confirmIdv,
    val => {
      s.confirmIdv = val;
      renderControls();
      updatePreview();
    }
  ));

  if (s.confirmIdv) {
    const idvLbl = document.createElement("label");
    idvLbl.className = "ctrl-label";
    idvLbl.style.marginTop = "10px";
    idvLbl.textContent = "New IDV Amount";
    const idvInput = document.createElement("input");
    idvInput.type = "text";
    idvInput.className = "text-input";
    idvInput.placeholder = "e.g. 450000 or Rs. 4,50,000/-";
    idvInput.value = appState.fieldValues.newIdv || "";
    idvInput.addEventListener("input", () => {
      appState.fieldValues.newIdv = idvInput.value;
      updatePreview();
    });
    optGrp.appendChild(idvLbl);
    optGrp.appendChild(idvInput);
  }

  host.appendChild(optGrp);
}

/* ---------- REFUND Controls ---------- */
function renderRefundControls(host) {
  const s = appState.sectionSelections;
  const grp = createGroup("Refund Details");

  const amtLbl = document.createElement("label");
  amtLbl.className = "ctrl-label";
  amtLbl.textContent = "Refund Amount";
  const amtInput = document.createElement("input");
  amtInput.type = "text";
  amtInput.className = "text-input";
  amtInput.placeholder = "e.g. 5000 or Rs 5000";
  amtInput.value = appState.fieldValues.amount || "";
  amtInput.addEventListener("input", () => {
    appState.fieldValues.amount = amtInput.value;
    updatePreview();
  });
  grp.appendChild(amtLbl);
  grp.appendChild(amtInput);

  const dayLbl = document.createElement("label");
  dayLbl.className = "ctrl-label";
  dayLbl.style.marginTop = "10px";
  dayLbl.textContent = "Working Days";
  const chipSel = document.createElement("div");
  chipSel.className = "chip-select";
  for (let i = 1; i <= 10; i++) {
    const c = document.createElement("button");
    c.type = "button";
    c.className = "chip-opt" + (appState.workingDays === i ? " active" : "");
    c.textContent = i;
    c.addEventListener("click", () => {
      appState.workingDays = i;
      renderControls();
      updatePreview();
    });
    chipSel.appendChild(c);
  }
  grp.appendChild(dayLbl);
  grp.appendChild(chipSel);

  host.appendChild(grp);

  const optGrp = createGroup("Options");
  optGrp.appendChild(createToggleRow(
    "Refund to NEFT / Bank Account",
    "Show bank account details shared by you instead of source account",
    !!s.neftRefund,
    val => {
      s.neftRefund = val;
      updatePreview();
    }
  ));
  host.appendChild(optGrp);
}

/* ---------- BAJAJ OT Controls ---------- */
function renderInsuredPersonChangeControls(host) {
  const grp = createGroup("Required Documents");
  grp.appendChild(createToggleRow(
    "RC",
    "Include vehicle Registration Certificate",
    appState.sectionSelections.rc,
    val => { appState.sectionSelections.rc = val; updatePreview(); }
  ));
  grp.appendChild(createToggleRow(
    "PF Form",
    "Include attached form for new insured person details",
    appState.sectionSelections.pf,
    val => { appState.sectionSelections.pf = val; updatePreview(); }
  ));
  host.appendChild(grp);
}
/* ---------- CANCELLATION Controls ---------- */
function renderCancellationControls(host) {
  const s = appState.sectionSelections;

  /* Documents & Details Group */
  const docGrp = createGroup("📄 Documents & Details");
  renderDocumentsAndDetailsControls(docGrp);
  host.appendChild(docGrp);
  if (s.documents) wireDocInputEvents();

  const grp = createGroup("Options");
  grp.appendChild(createToggleRow(
    "Insurer Norms Note",
    "Include TP/package policy cancellation note as per insurer norms",
    appState.sectionSelections.irdaiNote,
    val => { appState.sectionSelections.irdaiNote = val; updatePreview(); }
  ));
  grp.appendChild(createToggleRow(
    "National SAOD",
    "Include a cancellation declaration for the customer to copy and reply",
    s.nationalSaod,
    val => {
      s.nationalSaod = val;
      s.saodNumber = s.saodStart = val;
      renderControls();
      updatePreview();
    }
  ));
  if (s.nationalSaod) {
    const fields = appState.fieldValues;
    const sub = document.createElement("div");
    sub.style.paddingLeft = "16px";
    for (const [key, label, type] of [
      ["saodNumber", "Policy Number", "text"],
      ["saodStart", "Policy Start Date", "date"]
    ]) {
      sub.appendChild(createToggleRow(label, "Turn off to let the customer fill this in", s[key], val => {
        s[key] = val;
        renderControls();
        updatePreview();
      }));
      if (!s[key]) continue;
      const input = document.createElement("input");
      input.type = type;
      input.className = "text-input";
      input.placeholder = label;
      input.autocomplete = "off";
      input.setAttribute("aria-label", label);
      input.value = fields[key] || "";
      input.addEventListener("input", () => {
        fields[key] = input.value;
        updatePreview();
      });
      sub.appendChild(input);
    }
    grp.appendChild(sub);
  } else grp.appendChild(createToggleRow(
    "Written Consent Line",
    "Ask for written consent with policy number",
    appState.sectionSelections.consent,
    val => { appState.sectionSelections.consent = val; updatePreview(); }
  ));
  grp.appendChild(createToggleRow(
    "Alternate Policy Line",
    "Ask customer to share alternate policy",
    appState.sectionSelections.alternate,
    val => {
      appState.sectionSelections.alternate = val;
      renderControls();
      updatePreview();
    }
  ));
  if (appState.sectionSelections.alternate) {
    grp.appendChild(createToggleRow(
      "Include 'Bundle' Word",
      "Show 'Alternate / Bundle policy' instead of 'Alternate policy'",
      appState.sectionSelections.includeBundle,
      val => { appState.sectionSelections.includeBundle = val; updatePreview(); }
    ));
    grp.appendChild(createToggleRow(
      "Alternate Policy (May Be Note)",
      "Show note at bottom: Alternate / Bundle policy may be required as per insurer confirmation",
      appState.sectionSelections.alternateMayBe,
      val => { appState.sectionSelections.alternateMayBe = val; updatePreview(); }
    ));
  }
  grp.appendChild(createToggleRow(
    "Bank Proof Line",
    "Ask for cancelled cheque/passbook of insured person",
    appState.sectionSelections.neft,
    val => { appState.sectionSelections.neft = val; updatePreview(); }
  ));
  grp.appendChild(createToggleRow(
    "Show Exact Date",
    "Add the expected completion date after the 10-day timeline",
    !!appState.sectionSelections.cancellationExactDate,
    val => { appState.sectionSelections.cancellationExactDate = val; updatePreview(); }
  ));
  host.appendChild(grp);

}
/* ---------- PA NOMINEE Controls ---------- */
function renderPaNomineeControls(host) {
  const s = appState.sectionSelections;
  const grp = createGroup("Options");
  grp.appendChild(createToggleRow(
    "Separate CPA – Nominee Already Updated",
    "Decline the vehicle policy update request. Attach the CPA policy copy before sending.",
    !!s.cpaNomineeAlreadyUpdated,
    val => {
      s.cpaNomineeAlreadyUpdated = val;
      if (val) s.cpaCorrectionInProgress = false;
      renderControls();
      updatePreview();
    }
  ));
  grp.appendChild(createToggleRow(
    "CPA Correction in Progress",
    "Inform customer that CPA correction is ongoing & not required in vehicle policy",
    !!s.cpaCorrectionInProgress,
    val => {
      s.cpaCorrectionInProgress = val;
      if (val) s.cpaNomineeAlreadyUpdated = false;
      renderControls();
      updatePreview();
    }
  ));
  host.appendChild(grp);
}

/* ---------- AS PER RC NO CORRECTION Controls ---------- */
function renderAsPerRcNoCorrectionControls(host) {
  const grp = createGroup("Options");
  grp.appendChild(createToggleRow(
    "Updated RC / Supporting Documents Line",
    "Ask customer to reply/connect with updated RC/docs",
    appState.sectionSelections.updatedDocs,
    val => { appState.sectionSelections.updatedDocs = val; updatePreview(); }
  ));
  host.appendChild(grp);
}
/* ---------- VAHAN UPDATED Controls ---------- */
function renderVahanUpdatedControls(host) {
  const grp = createGroup("Options");
  grp.appendChild(createToggleRow(
    "Attach Screenshot Line",
    "Include: Please find attached the M-Parivahan screenshot",
    appState.sectionSelections.screenshot,
    val => { appState.sectionSelections.screenshot = val; updatePreview(); }
  ));
  host.appendChild(grp);
}

/* ---------- RENEWAL Controls ---------- */
function renderRenewalControls(host) {
  const grp = createGroup("Renewal Sections");
  grp.appendChild(createToggleRow(
    "Two-Wheeler Renewal",
    "Include 2W renewal numbers",
    appState.sectionSelections.twoW,
    val => { appState.sectionSelections.twoW = val; updatePreview(); }
  ));
  grp.appendChild(createToggleRow(
    "Four-Wheeler Renewal",
    "Include 4W renewal number",
    appState.sectionSelections.fourW,
    val => { appState.sectionSelections.fourW = val; updatePreview(); }
  ));
  host.appendChild(grp);
}

/* ---------- 24HR TAT Controls ---------- */
function renderTat24HrControls(host) {
  const grp = createGroup("TAT Options");
  const mode = appState.fieldValues.tatMode || "24hr";
  const isCustomMode = ["2wd", "5wd", "10wd", "10days", "custom"].includes(mode);
  const chipSel = document.createElement("div");
  chipSel.className = "chip-select";

  const topOptions = [
    { value: "24hr", label: "24 hours" },
    { value: "24-48hr", label: "24-48 hours" },
    { value: "5days", label: "5 Days (Exact Date)" },
    { value: "custom", label: "Custom WD" }
  ];

  topOptions.forEach(opt => {
    const c = document.createElement("button");
    c.type = "button";
    const isActive = opt.value === "custom" ? isCustomMode : (mode === opt.value);
    c.className = "chip-opt" + (isActive ? " active" : "");
    c.textContent = opt.label;
    c.addEventListener("click", () => {
      if (opt.value === "custom") {
        appState.fieldValues.tatMode = appState.fieldValues.tatCustomSubMode || "10days";
      } else {
        appState.fieldValues.tatMode = opt.value;
      }
      renderControls();
      updatePreview();
    });
    chipSel.appendChild(c);
  });
  grp.appendChild(chipSel);

  if (isCustomMode) {
    const customSection = document.createElement("div");
    customSection.style.marginTop = "10px";
    customSection.style.padding = "10px 12px";
    customSection.style.background = "var(--bg-card, #f8fafc)";
    customSection.style.borderRadius = "8px";
    customSection.style.border = "1px solid var(--grey-line-2, #e2e8f0)";

    const customLbl = document.createElement("div");
    customLbl.className = "ctrl-label";
    customLbl.style.marginBottom = "6px";
    customLbl.textContent = "Custom / Working Days Options";
    customSection.appendChild(customLbl);

    const subChips = document.createElement("div");
    subChips.className = "chip-select";

    const customOptions = [
      { value: "2wd", label: "2 WD" },
      { value: "5wd", label: "5 WD" },
      { value: "10wd", label: "10 WD" },
      { value: "10days", label: "10 Days (Exact Date)" },
      { value: "custom", label: "Custom Days" }
    ];

    customOptions.forEach(subOpt => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip-opt" + (mode === subOpt.value ? " active" : "");
      b.textContent = subOpt.label;
      b.addEventListener("click", () => {
        appState.fieldValues.tatMode = subOpt.value;
        appState.fieldValues.tatCustomSubMode = subOpt.value;
        if (subOpt.value === "custom" && !appState.fieldValues.tatCustomDays) {
          appState.fieldValues.tatCustomDays = "3";
        }
        renderControls();
        updatePreview();
      });
      subChips.appendChild(b);
    });
    customSection.appendChild(subChips);

    if (mode === "custom") {
      const typeLbl = document.createElement("label");
      typeLbl.className = "ctrl-label";
      typeLbl.style.marginTop = "10px";
      typeLbl.textContent = "Day Type";

      const typeWrap = document.createElement("div");
      typeWrap.className = "chip-select";
      typeWrap.style.marginTop = "6px";

      const customType = appState.fieldValues.tatCustomType || "working";

      const optWorking = document.createElement("button");
      optWorking.type = "button";
      optWorking.className = "chip-opt" + (customType === "working" ? " active" : "");
      optWorking.textContent = "Working Days";
      optWorking.addEventListener("click", () => {
        appState.fieldValues.tatCustomType = "working";
        renderControls();
        updatePreview();
      });

      const optNormal = document.createElement("button");
      optNormal.type = "button";
      optNormal.className = "chip-opt" + (customType === "normal" ? " active" : "");
      optNormal.textContent = "Normal Days";
      optNormal.addEventListener("click", () => {
        appState.fieldValues.tatCustomType = "normal";
        renderControls();
        updatePreview();
      });

      typeWrap.appendChild(optWorking);
      typeWrap.appendChild(optNormal);
      customSection.appendChild(typeLbl);
      customSection.appendChild(typeWrap);

      const dayLbl = document.createElement("label");
      dayLbl.className = "ctrl-label";
      dayLbl.style.marginTop = "10px";
      dayLbl.textContent = customType === "normal" ? "Custom Normal Days" : "Custom Working Days";
      const dayInput = document.createElement("input");
      dayInput.type = "number";
      dayInput.min = "1";
      dayInput.max = "30";
      dayInput.className = "text-input";
      dayInput.placeholder = "e.g. 3";
      dayInput.value = appState.fieldValues.tatCustomDays || "3";
      dayInput.addEventListener("input", () => {
        appState.fieldValues.tatCustomDays = dayInput.value;
        updatePreview();
      });
      customSection.appendChild(dayLbl);
      customSection.appendChild(dayInput);

      if (customType === "normal") {
        const toggleRow = createToggleRow(
          "Show as Exact Date",
          "Convert normal days count to exact calendar date",
          !!appState.fieldValues.tatCustomShowExactDate,
          val => {
            appState.fieldValues.tatCustomShowExactDate = val;
            updatePreview();
          }
        );
        toggleRow.style.marginTop = "10px";
        customSection.appendChild(toggleRow);
      }
    }

    grp.appendChild(customSection);
  }

  host.appendChild(grp);

  const s = appState.sectionSelections;
  const optGrp = createGroup("Options");
  optGrp.appendChild(createToggleRow(
    "Cancellation Info",
    "Show cancellation charges and fee structure",
    !!s.cancellationFee,
    val => { s.cancellationFee = val; updatePreview(); }
  ));
  host.appendChild(optGrp);
}

/* ---------- TAT ALREADY SHARED Controls ---------- */
function renderTatAlreadySharedControls(host) {
  const s = appState.sectionSelections;

  const modeGrp = createGroup("Select Mail Type");
  const chipWrap = document.createElement("div");
  chipWrap.className = "chip-select";
  chipWrap.style.marginTop = "6px";

  const currentMode = s.mailMode || "docs_received";

  const optDocs = document.createElement("button");
  optDocs.type = "button";
  optDocs.className = "chip-opt" + (currentMode === "docs_received" ? " active" : "");
  optDocs.textContent = "Requirements Received";
  optDocs.addEventListener("click", () => {
    s.mailMode = "docs_received";
    renderControls();
    updatePreview();
  });

  const optExp = document.createElement("button");
  optExp.type = "button";
  optExp.className = "chip-opt" + (currentMode === "expedited" ? " active" : "");
  optExp.textContent = "Expedited Follow-up";
  optExp.addEventListener("click", () => {
    s.mailMode = "expedited";
    renderControls();
    updatePreview();
  });

  chipWrap.appendChild(optDocs);
  chipWrap.appendChild(optExp);
  modeGrp.appendChild(chipWrap);
  const toggle = createToggleRow(
    "No Customer Pendency",
    "No further documents or information needed from the customer",
    currentMode === "no_customer_pendency",
    enabled => {
      s.mailMode = enabled ? "no_customer_pendency" : "docs_received";
      renderControls();
      updatePreview();
    }
  );
  toggle.style.marginTop = "12px";
  toggle.querySelector("input").setAttribute("aria-label", "No Customer Pendency");
  modeGrp.appendChild(toggle);
  host.appendChild(modeGrp);
}

/* ---------- OWNERSHIP TRANSFER Controls ---------- */
function renderOwnershipTransferControls(host) {
  const s = appState.sectionSelections;

  // 1. Documents for Ownership Transfer
  const docGrp = createGroup("Ownership Transfer Documents");
  const docWrap = document.createElement("div");
  docWrap.innerHTML = `
    <div class="doc-input-row">
      <input type="text" class="text-input" id="docInput" placeholder="Type document e.g. clear rc, new owner aadhar, pan"/>
      <button type="button" class="doc-add-btn" id="docAddBtn">Add</button>
    </div>
    <div class="doc-chips" id="docChips"></div>
  `;
  docGrp.appendChild(docWrap);
  host.appendChild(docGrp);

  wireDocInputEvents();

  renderDetailsFields(docGrp, "Include Details", "Request additional ownership transfer details");

  // 2. Documents for Name Correction (if clarification is enabled)
  if (s.clarification) {
    const nameDocGrp = createGroup("Name Correction Documents");
    const nameDocWrap = document.createElement("div");
    nameDocWrap.innerHTML = `
      <div class="doc-input-row">
        <input type="text" class="text-input" id="nameDocInput" placeholder="Type document e.g. correct rc, pan, aadhar"/>
        <button type="button" class="doc-add-btn" id="nameDocAddBtn">Add</button>
      </div>
      <div class="doc-chips" id="nameDocChips"></div>
    `;
    nameDocGrp.appendChild(nameDocWrap);
    host.appendChild(nameDocGrp);

    wireDocInputEvents(true);
  }

  // 3. Options
  const optGrp = createGroup("Options");
  optGrp.appendChild(createToggleRow(
    "Ownership / Name Correction Clarification",
    "Ask customer to confirm ownership transfer or name correction",
    appState.sectionSelections.clarification,
    val => {
      appState.sectionSelections.clarification = val;
      renderControls();
      updatePreview();
    }
  ));
  host.appendChild(optGrp);

  const infoGrp = createGroup("Included Details");
  const info = document.createElement("div");
  info.style.fontSize = "12.5px";
  info.style.color = "var(--text-soft)";
  info.textContent = "New owner details, 10-day TAT, charges/inspection note, and endorsed-copy note are included automatically.";
  infoGrp.appendChild(info);
  host.appendChild(infoGrp);
}
/* ---------- 2W VIDEO INSPECTION Controls ---------- */
function renderTwoWVideoInspectionControls(host) {
  const s = appState.sectionSelections;

  const grp = createGroup("Options");
  grp.appendChild(createToggleRow(
    "Re-inspection Note",
    "Add a note explaining why a new video is required",
    !!s.reinspection,
    val => {
      s.reinspection = val;
      renderControls();
      updatePreview();
    }
  ));
  grp.appendChild(createToggleRow(
    "RC Copy / WhatsApp Note",
    "Ask customer to show RC in video or send via Email / WhatsApp (8506013131)",
    !!s.rcNote,
    val => {
      s.rcNote = val;
      updatePreview();
    }
  ));
  host.appendChild(grp);

  if (s.reinspection) {
    const reasonGrp = createGroup("Re-inspection Details");

    const label = document.createElement("label");
    label.className = "ctrl-label";
    label.textContent = "Reason for asking again";
    reasonGrp.appendChild(label);

    const input = document.createElement("textarea");
    input.className = "text-input";
    input.style.width = "100%";
    input.style.minHeight = "60px";
    input.style.resize = "vertical";
    input.placeholder = "e.g. the previous video was not clear / night time recording";
    input.value = appState.fieldValues.twoWReinspectionReason || "";
    input.addEventListener("input", () => {
      appState.fieldValues.twoWReinspectionReason = input.value;
      updatePreview();
    });

    reasonGrp.appendChild(input);
    host.appendChild(reasonGrp);
  }
}

/* ---------- 4W VIDEO INSPECTION Controls ---------- */
function renderVideoInspectionControls(host) {
  const s = appState.sectionSelections;

  const grp = createGroup("Options");
  grp.appendChild(createToggleRow(
    "Re-inspection Note",
    "Add a note explaining why a new video is required",
    !!s.reinspection,
    val => {
      s.reinspection = val;
      renderControls();
      updatePreview();
    }
  ));
  grp.appendChild(createToggleRow(
    "RC Copy / WhatsApp Note",
    "Ask customer to show RC in video or send via Email / WhatsApp (8506013131)",
    !!s.rcNote,
    val => {
      s.rcNote = val;
      updatePreview();
    }
  ));
  host.appendChild(grp);

  if (s.reinspection) {
    const reasonGrp = createGroup("Re-inspection Details");

    const label = document.createElement("label");
    label.className = "ctrl-label";
    label.textContent = "Reason for asking again";
    reasonGrp.appendChild(label);

    const input = document.createElement("textarea");
    input.className = "text-input";
    input.style.width = "100%";
    input.style.minHeight = "60px";
    input.style.resize = "vertical";
    input.placeholder = "e.g. the previous video was not clear / night time recording";
    input.value = appState.fieldValues.reinspectionReason || "";
    input.addEventListener("input", () => {
      appState.fieldValues.reinspectionReason = input.value;
      updatePreview();
    });

    reasonGrp.appendChild(input);
    host.appendChild(reasonGrp);
  }
}

/* ---------- CLOSURE Controls ---------- */
function renderClosureControls(host) {
  const grp = createGroup("Manual Note");
  if (!appState.manualTextVisible) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "add-manual-btn";
    btn.textContent = "+ Add Manual Text";
    btn.addEventListener("click", () => {
      appState.manualTextVisible = true;
      renderControls();
    });
    grp.appendChild(btn);
  } else {
    const lbl = document.createElement("label");
    lbl.className = "ctrl-label";
    lbl.textContent = "Additional Information";
    const ta = document.createElement("textarea");
    ta.className = "text-area";
    ta.placeholder = "Type concerns (e.g. NCB and MMV) or choose below";
    ta.value = appState.manualText;
    ta.rows = 4;
    const suggestions = document.createElement("div");
    suggestions.className = "chip-select";
    suggestions.style.marginTop = "8px";
    const topics = ["Ncb Certificate", "Ncb Confirmation Letter", "Policy Cancellation",
      "Add-ons", "Add-on Cancellation", "NCB Update", "MMV", "Ownership Transfer"];
    for (const topic of topics) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "chip-opt";
      button.textContent = topic;
      button.addEventListener("click", (event) => {
        if (button.classList.contains("active")) {
          if (event.detail === 0) removeTopic();
          return;
        }
        ta.value = [ta.value.trimEnd(), topic].filter(Boolean).join("\n");
        ta.dispatchEvent(new Event("input", { bubbles: true }));
        ta.scrollTop = ta.scrollHeight;
      });
      function removeTopic() {
        const label = polishSingleConcern(topic);
        ta.value = ta.value.split("\n").flatMap(line => {
          const items = splitClosureConcerns(line);
          const remaining = items.filter(item => polishSingleConcern(item) !== label);
          if (remaining.length === items.length) return [line];
          return remaining.length ? [remaining.join(", ")] : [];
        }).join("\n");
        ta.dispatchEvent(new Event("input", { bubbles: true }));
      }
      button.addEventListener("dblclick", removeTopic);
      suggestions.appendChild(button);
    }
    function syncSuggestions() {
      const selected = new Set(splitClosureConcerns(ta.value).map(polishSingleConcern));
      for (const button of suggestions.children) {
        const active = selected.has(polishSingleConcern(button.textContent));
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
        button.title = active ? "Double-click to remove" : "Click to add";
      }
    }
    syncSuggestions();
    ta.addEventListener("input", () => {
      appState.manualText = ta.value;
      syncSuggestions();
      updatePreview();
    });
    grp.appendChild(lbl);
    grp.appendChild(ta);
    grp.appendChild(suggestions);

    const rm = document.createElement("button");
    rm.type = "button";
    rm.className = "link-btn";
    rm.style.marginTop = "6px";
    rm.textContent = "Remove manual text";
    rm.addEventListener("click", () => {
      appState.manualTextVisible = false;
      appState.manualText = "";
      renderControls();
      updatePreview();
    });
    grp.appendChild(rm);
  }
  host.appendChild(grp);

  const s = appState.sectionSelections;
  const optGrp = createGroup("Options");

  optGrp.appendChild(createToggleRow(
    "Temporary Closure – Documents Pending",
    "Ask the customer to reply to this email to reopen the case.",
    !!s.temporaryClosure,
    val => {
      s.temporaryClosure = val;
      renderControls();
      updatePreview();
    }
  ));
  if (s.temporaryClosure) {
    const label = document.createElement("label");
    label.className = "ctrl-label";
    label.htmlFor = "pendingRequirements";
    label.textContent = "Pending requirements (optional)";
    const pending = document.createElement("textarea");
    pending.id = label.htmlFor;
    pending.className = "text-area";
    pending.rows = 3;
    pending.placeholder = "Enter one document or detail per line";
    pending.value = appState.fieldValues.pendingRequirements || "";
    pending.addEventListener("input", () => {
      appState.fieldValues.pendingRequirements = pending.value;
      updatePreview();
    });
    optGrp.appendChild(label);
    optGrp.appendChild(pending);
  }

  optGrp.appendChild(createToggleRow(
    "Incorrect Details / Claim Warning",
    "Include warning that incorrect policy details may affect claim settlement",
    !!s.claimWarning,
    val => {
      s.claimWarning = val;
      updatePreview();
    }
  ));
  host.appendChild(optGrp);
}

/* ---------- COMPLETE MISMATCH Controls ---------- */
function renderCompleteMismatchControls(host) {
  const grp = createGroup("Options");
  grp.appendChild(createToggleRow(
    "Correction & Cancellation Not Possible",
    "Show the email explaining that correction and cancellation cannot be processed because the policy details do not match the customer's RC",
    !!appState.sectionSelections.correctionCancellationNotPossible,
    val => {
      appState.sectionSelections.correctionCancellationNotPossible = val;
      renderControls();
      updatePreview();
    }
  ));

  if (appState.sectionSelections.correctionCancellationNotPossible) {
    host.appendChild(grp);
    return;
  }

  grp.appendChild(createToggleRow(
    "Cancellation Details",
    "Include policy cancellation option and administrative fee info",
    !!appState.sectionSelections.includeCancellation,
    val => {
      appState.sectionSelections.includeCancellation = val;
      updatePreview();
    }
  ));
  host.appendChild(grp);
}

/* ---------- CHANGES NOT POSSIBLE Controls ---------- */
function renderChangeNotPossibleControls(host) {
  const s = appState.sectionSelections;

  // Toggle Group for Mode Options
  const modeGrp = createGroup("Mode Options");
  modeGrp.appendChild(createToggleRow(
    "Policy Not Started Mode",
    "Insurer requires policy to become active before correcting details (POI, Name, Mobile, MMV)",
    !!s.pypActiveMode,
    val => {
      s.pypActiveMode = val;
      if (val) {
        s.runningClaimMode = false;
        s.previousPolicyActiveMode = false;
      }
      renderControls();
      updatePreview();
    }
  ));
  modeGrp.appendChild(createToggleRow(
    "Previous Policy Active Mode",
    "Insurer can process the correction only after the previous year policy expires",
    !!s.previousPolicyActiveMode,
    val => {
      s.previousPolicyActiveMode = val;
      if (val) {
        s.pypActiveMode = false;
        s.runningClaimMode = false;
      }
      renderControls();
      updatePreview();
    }
  ));
  modeGrp.appendChild(createToggleRow(
    "Running Claim Mode",
    "Insurer cannot process changes due to active ongoing claim on policy",
    !!s.runningClaimMode,
    val => {
      s.runningClaimMode = val;
      if (val) {
        s.pypActiveMode = false;
        s.previousPolicyActiveMode = false;
      }
      renderControls();
      updatePreview();
    }
  ));
  host.appendChild(modeGrp);

  const groupTitle = s.runningClaimMode
    ? "Claim & Detail Options"
    : ((s.pypActiveMode || s.previousPolicyActiveMode) ? "Correction Details" : "Custom Rejection Details");

  const grp = createGroup(groupTitle);

  const changeLbl = document.createElement("label");
  changeLbl.className = "ctrl-label";
  changeLbl.textContent = s.runningClaimMode
    ? "Detail requested (Optional, e.g. Name, MMV, POI)"
    : (s.previousPolicyActiveMode ? "Correction detail (Optional, e.g. Name correction, POI, MMV)" : (s.pypActiveMode ? "Detail to correct (e.g. POI, Name, Mobile Number, MMV)" : "What change is not possible? (e.g. IDV update)"));

  const changeInp = document.createElement("input");
  changeInp.type = "text";
  changeInp.className = "text-input";
  changeInp.placeholder = s.runningClaimMode
    ? "Optional e.g. Name or MMV"
    : (s.previousPolicyActiveMode ? "Optional — e.g. Name correction" : (s.pypActiveMode ? "e.g. POI, Name, Mobile Number, MMV" : "e.g. IDV update"));
  changeInp.value = appState.fieldValues.notPossibleChange || "";
  changeInp.addEventListener("input", () => {
    appState.fieldValues.notPossibleChange = changeInp.value;
    updatePreview();
  });
  grp.appendChild(changeLbl);
  grp.appendChild(changeInp);

  if (!s.pypActiveMode && !s.previousPolicyActiveMode && !s.runningClaimMode) {
    const reasonLbl = document.createElement("label");
    reasonLbl.className = "ctrl-label";
    reasonLbl.style.marginTop = "10px";
    reasonLbl.textContent = "Why is it not possible? (Reason)";
    const reasonTa = document.createElement("textarea");
    reasonTa.className = "text-input";
    reasonTa.style.width = "100%";
    reasonTa.style.minHeight = "80px";
    reasonTa.style.resize = "vertical";
    reasonTa.placeholder = "e.g. since this is a Third-Party policy, the vehicle itself is not covered...";
    reasonTa.value = appState.fieldValues.notPossibleReason || "";
    reasonTa.addEventListener("input", () => {
      appState.fieldValues.notPossibleReason = reasonTa.value;
      updatePreview();
    });
    grp.appendChild(reasonLbl);
    grp.appendChild(reasonTa);
  }

  host.appendChild(grp);

  // Quick Presets
  const presetGrp = createGroup("Quick Presets");

  const presets = [
    {
      name: "Running Claim Mode",
      change: "",
      runningClaimMode: true,
      pypActiveMode: false
    },
    {
      name: "Policy Not Started (POI)",
      change: "Period of Insurance (POI)",
      pypActiveMode: true,
      runningClaimMode: false
    },
    {
      name: "Policy Not Started (Name)",
      change: "Name",
      pypActiveMode: true,
      runningClaimMode: false
    },
    {
      name: "Policy Not Started (MMV)",
      change: "Make, Model & Variant",
      pypActiveMode: true,
      runningClaimMode: false
    },
    {
      name: "PYP Active",
      change: "",
      pypActiveMode: false,
      previousPolicyActiveMode: true,
      runningClaimMode: false
    },
    {
      name: "IDV (Third-Party)",
      change: "IDV update",
      reason: "since this is a Third-Party policy, the vehicle itself is not covered, and therefore, an Insured Declared Value (IDV) is not applicable",
      pypActiveMode: false,
      runningClaimMode: false
    },
    {
      name: "POI (Expired)",
      change: "insurance dates (Period of Insurance) change",
      reason: "your previous policy had already expired before the current policy was renewed. It is considered a break-in policy and was not renewed in continuity",
      pypActiveMode: false,
      runningClaimMode: false
    },
    {
      name: "POI (Previous TP)",
      change: "insurance dates (Period of Insurance) change",
      reason: "your previous year's policy was a Third-Party policy, and insurance dates cannot be aligned in continuity under these circumstances",
      pypActiveMode: false,
      runningClaimMode: false
    }
  ];

  const btnWrap = document.createElement("div");
  btnWrap.className = "chip-select";
  btnWrap.style.marginTop = "8px";

  presets.forEach(p => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip-opt";
    btn.textContent = p.name;
    btn.addEventListener("click", () => {
      s.pypActiveMode = !!p.pypActiveMode;
      s.previousPolicyActiveMode = !!p.previousPolicyActiveMode;
      s.runningClaimMode = !!p.runningClaimMode;
      appState.fieldValues.notPossibleChange = p.change;
      if (p.reason) {
        appState.fieldValues.notPossibleReason = p.reason;
      }
      renderControls();
      updatePreview();
    });
    btnWrap.appendChild(btn);
  });

  presetGrp.appendChild(btnWrap);
  host.appendChild(presetGrp);
}

/* ---------- SBI OT Controls ---------- */
function renderSbiOtControls(host) {
  const s = appState.sectionSelections;
  if (s.docsDetailsSection === undefined) s.docsDetailsSection = true;
  if (s.newOwnerDetails === undefined) s.newOwnerDetails = true;
  if (s.ownershipDeclaration === undefined) s.ownershipDeclaration = true;

  const modeGrp = createGroup("Options");
  modeGrp.appendChild(createToggleRow(
    "Ownership Transfer / Name Correction",
    "Ask the customer to confirm the request type and show document requirements for both options",
    !!s.clarification,
    val => {
      s.clarification = val;
      if (val && !appState.nameCorrectionDocs) appState.nameCorrectionDocs = [];
      renderControls();
      updatePreview();
    }
  ));
  host.appendChild(modeGrp);

  // Documents
  const docGrp = createGroup("Documents & Owner Details");
  docGrp.appendChild(createToggleRow(
    "Include Documents / Details",
    "Show requested documents and owner detail requirements",
    s.docsDetailsSection !== false,
    val => { s.docsDetailsSection = val; renderControls(); updatePreview(); }
  ));
  if (s.docsDetailsSection !== false) {
    docGrp.appendChild(createToggleRow(
      "New Owner Details",
      "Include address, email, mobile, DOB, marital status and nominee details",
      s.newOwnerDetails !== false,
      val => { s.newOwnerDetails = val; updatePreview(); }
    ));

    const docWrap = document.createElement("div");
    docWrap.innerHTML = `
      <div class="doc-input-row">
        <input type="text" class="text-input" id="docInput" placeholder="Type document e.g. rc, aadhar, pan"/>
        <button type="button" class="doc-add-btn" id="docAddBtn">Add</button>
      </div>
      <div class="doc-chips" id="docChips"></div>
    `;
    docGrp.appendChild(docWrap);
  }
  host.appendChild(docGrp);

  if (s.docsDetailsSection !== false) {
    wireDocInputEvents();
  }

  if (s.docsDetailsSection !== false && s.clarification) {
    const nameDocGrp = createGroup("Name Correction Documents");
    nameDocGrp.innerHTML = `
      <div class="doc-input-row">
        <input type="text" class="text-input" id="nameDocInput" placeholder="Type document e.g. correct rc, pan, aadhar"/>
        <button type="button" class="doc-add-btn" id="nameDocAddBtn">Add</button>
      </div>
      <div class="doc-chips" id="nameDocChips"></div>
    `;
    host.appendChild(nameDocGrp);

    wireDocInputEvents(true);
  }

  // Toggles Group
  const optGrp = createGroup("Toggles");
  optGrp.appendChild(createToggleRow(
    "PA Cover Section",
    "Include PA cover declaration block & reasons",
    !!s.paCoverSection,
    val => { s.paCoverSection = val; updatePreview(); }
  ));
  optGrp.appendChild(createToggleRow(
    "Ownership Declaration",
    "Include transfer ownership no-loss declaration",
    s.ownershipDeclaration !== false,
    val => { s.ownershipDeclaration = val; updatePreview(); }
  ));
  optGrp.appendChild(createToggleRow(
    "Shortfall Payment Section",
    "Include shortfall amount & link statement",
    !!s.shortfallPayment,
    val => { s.shortfallPayment = val; renderControls(); updatePreview(); }
  ));
  optGrp.appendChild(createToggleRow(
    "Include TAT Line",
    "Include 10 days TAT statement",
    !!s.tat,
    val => { s.tat = val; updatePreview(); }
  ));
  optGrp.appendChild(createToggleRow(
    "Endorsement Charges Info",
    "Include charges warning line",
    !!s.charges,
    val => { s.charges = val; updatePreview(); }
  ));
  optGrp.appendChild(createToggleRow(
    "Vehicle Inspection Info",
    "Include vehicle inspection line",
    !!s.inspection,
    val => { s.inspection = val; updatePreview(); }
  ));
  optGrp.appendChild(createToggleRow(
    "Original Copy Warning Line",
    "Show keep endorsed copy recommendation",
    !!s.originalCopy,
    val => { s.originalCopy = val; updatePreview(); }
  ));
  host.appendChild(optGrp);

  // Shortfall payment inputs
  if (s.shortfallPayment) {
    const paymentGrp = createGroup("Payment Settings");

    const amtLbl = document.createElement("label");
    amtLbl.className = "ctrl-label";
    amtLbl.textContent = "Shortfall Amount (Rs.)";
    const amtInput = document.createElement("input");
    amtInput.type = "text";
    amtInput.className = "text-input";
    amtInput.placeholder = "e.g. 50";
    amtInput.value = appState.fieldValues.amount || "50";
    amtInput.addEventListener("input", () => {
      appState.fieldValues.amount = amtInput.value;
      updatePreview();
    });
    paymentGrp.appendChild(amtLbl);
    paymentGrp.appendChild(amtInput);

    const linkLbl = document.createElement("label");
    linkLbl.className = "ctrl-label";
    linkLbl.style.marginTop = "10px";
    linkLbl.textContent = "Payment Link";
    const linkInput = document.createElement("input");
    linkInput.type = "text";
    linkInput.className = "text-input";
    linkInput.placeholder = "e.g. https://pg.policybazaar.com/...";
    linkInput.value = appState.fieldValues.link || "";
    linkInput.addEventListener("input", () => {
      appState.fieldValues.link = linkInput.value;
      updatePreview();
    });
    paymentGrp.appendChild(linkLbl);
    paymentGrp.appendChild(linkInput);

    host.appendChild(paymentGrp);
  }
}

/* ---------- BANK STATEMENT Controls ---------- */
function renderBankStatementControls(host) {
  const s = appState.sectionSelections;

  // No inputs needed for date since we hardcode "payment date"

  // TAT Selection Group
  const tatGrp = createGroup("TAT Options");

  const options = [
    { value: "24-48hr", label: "24-48 Hours" },
    { value: "2wd", label: "2 Working Days" },
    { value: "5wd", label: "5 Working Days" },
    { value: "7wd", label: "7 Working Days" },
    { value: "custom", label: "Custom WD" }
  ];

  const selectWrap = document.createElement("div");
  selectWrap.className = "chip-select";
  selectWrap.style.marginTop = "8px";

  options.forEach(opt => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip-opt" + (s.tatType === opt.value ? " active" : "");
    btn.textContent = opt.label;
    btn.addEventListener("click", () => {
      s.tatType = opt.value;
      renderControls();
      updatePreview();
    });
    selectWrap.appendChild(btn);
  });
  tatGrp.appendChild(selectWrap);

  if (s.tatType === "custom") {
    const customLbl = document.createElement("label");
    customLbl.className = "ctrl-label";
    customLbl.style.marginTop = "10px";
    customLbl.textContent = "Custom Working Days";
    const customInput = document.createElement("input");
    customInput.type = "number";
    customInput.min = "1";
    customInput.className = "text-input";
    customInput.placeholder = "e.g. 3";
    customInput.value = appState.fieldValues.statementCustomDays || "";
    customInput.addEventListener("input", () => {
      appState.fieldValues.statementCustomDays = customInput.value;
      updatePreview();
    });
    tatGrp.appendChild(customLbl);
    tatGrp.appendChild(customInput);
  }

  host.appendChild(tatGrp);
}

/* ---------- VAS VOUCHER Controls ---------- */
function renderVasVoucherControls(host) {
  const grp = createGroup("Info");
  const info = document.createElement("div");
  info.style.fontSize = "12.5px";
  info.style.color = "var(--text-soft)";
  info.textContent = "This template refers to the helpline number printed directly on the voucher.";
  grp.appendChild(info);
  host.appendChild(grp);
}

/* ---------- M PARIVAHAN MAIL Controls ---------- */
function renderMParivahanMailControls(host) {
  const s = appState.sectionSelections;

  // 1. Sections Group
  const grp1 = createGroup("Sections");
  grp1.appendChild(createToggleRow("Greeting", "Greetings from PolicyBazaar.com!", s.greeting !== false, val => { s.greeting = val; updatePreview(); }));
  grp1.appendChild(createToggleRow("Reference", "This is with reference to your request.", s.reference !== false, val => { s.reference = val; updatePreview(); }));
  grp1.appendChild(createToggleRow("Forwarded Line", "Forwarded request to insurer for M-Parivahan update", s.forwarded !== false, val => { s.forwarded = val; updatePreview(); }));
  host.appendChild(grp1);

  // 2. Documents & Details Group
  const docGrp = createGroup("📄 Documents & Details");
  renderDocumentsAndDetailsControls(docGrp, {
    onDocChange: val => {
      if (!val) s.showExactDate = true;
      if (val && appState.documents.length > 0) s.showExactDate = false;
    }
  });
  host.appendChild(docGrp);
  if (s.documents) wireDocInputEvents();

  // 3. TAT Options Group
  const tatGrp = createGroup("TAT / Status Update Line");
  tatGrp.appendChild(createToggleRow(
    "Include TAT Line",
    "Request customer to allow time for status update",
    s.tat !== false,
    val => {
      s.tat = val;
      renderControls();
      updatePreview();
    }
  ));

  if (s.tat !== false) {
    const mode = appState.fieldValues.mParivahanTatMode || "10days";
    const chipSel = document.createElement("div");
    chipSel.className = "chip-select";
    chipSel.style.marginTop = "8px";

    [
      { value: "10days", label: "10 Days" },
      { value: "7wd", label: "7 Working Days" },
      { value: "custom", label: "Custom" }
    ].forEach(opt => {
      const c = document.createElement("button");
      c.type = "button";
      c.className = "chip-opt" + (mode === opt.value ? " active" : "");
      c.textContent = opt.label;
      c.addEventListener("click", () => {
        appState.fieldValues.mParivahanTatMode = opt.value;
        renderControls();
        updatePreview();
      });
      chipSel.appendChild(c);
    });
    tatGrp.appendChild(chipSel);

    if (mode === "10days") {
      const exactToggle = createToggleRow(
        "Show Exact Date",
        "Convert 10 days to exact calendar date (time till DD-Month-YYYY)",
        s.showExactDate !== false,
        val => {
          s.showExactDate = val;
          updatePreview();
        }
      );
      exactToggle.style.marginTop = "10px";
      tatGrp.appendChild(exactToggle);
    } else if (mode === "custom") {
      const customType = appState.fieldValues.mParivahanCustomType || "working";

      const typeLbl = document.createElement("label");
      typeLbl.className = "ctrl-label";
      typeLbl.style.marginTop = "10px";
      typeLbl.textContent = "Day Type";

      const typeWrap = document.createElement("div");
      typeWrap.className = "chip-select";
      typeWrap.style.marginTop = "4px";

      const optWorking = document.createElement("button");
      optWorking.type = "button";
      optWorking.className = "chip-opt" + (customType === "working" ? " active" : "");
      optWorking.textContent = "Working Days";
      optWorking.addEventListener("click", () => {
        appState.fieldValues.mParivahanCustomType = "working";
        renderControls();
        updatePreview();
      });

      const optNormal = document.createElement("button");
      optNormal.type = "button";
      optNormal.className = "chip-opt" + (customType === "normal" ? " active" : "");
      optNormal.textContent = "Normal Days";
      optNormal.addEventListener("click", () => {
        appState.fieldValues.mParivahanCustomType = "normal";
        renderControls();
        updatePreview();
      });

      typeWrap.appendChild(optWorking);
      typeWrap.appendChild(optNormal);
      tatGrp.appendChild(typeLbl);
      tatGrp.appendChild(typeWrap);

      const dayLbl = document.createElement("label");
      dayLbl.className = "ctrl-label";
      dayLbl.style.marginTop = "10px";
      dayLbl.textContent = customType === "normal" ? "Custom Normal Days" : "Custom Working Days";

      const dayInput = document.createElement("input");
      dayInput.type = "number";
      dayInput.min = "1";
      dayInput.max = "60";
      dayInput.className = "text-input";
      dayInput.placeholder = "e.g. 10";
      dayInput.value = appState.fieldValues.mParivahanCustomDays || "10";
      dayInput.addEventListener("input", () => {
        appState.fieldValues.mParivahanCustomDays = dayInput.value;
        updatePreview();
      });
      tatGrp.appendChild(dayLbl);
      tatGrp.appendChild(dayInput);

      if (customType === "normal") {
        const exactToggle = createToggleRow(
          "Show Exact Date",
          "Convert custom days to exact calendar date (time till DD-Month-YYYY)",
          !!s.showExactDate,
          val => {
            s.showExactDate = val;
            updatePreview();
          }
        );
        exactToggle.style.marginTop = "10px";
        tatGrp.appendChild(exactToggle);
      }
    }
  }

  host.appendChild(tatGrp);
}

/* ---------- TOPUP NOT POSSIBLE Controls ---------- */
function renderTopupNotPossibleControls(host) {
  const s = appState.sectionSelections;
  const grp = createGroup("Options");

  grp.appendChild(createToggleRow(
    "Show Exact Date",
    "Add expected completion date after 10-day timeline (till DD-Month-YYYY)",
    !!s.showExactDate,
    val => { s.showExactDate = val; updatePreview(); }
  ));

  grp.appendChild(createToggleRow(
    "Odometer Reading Photo",
    "Ask customer to share photo of current odometer reading",
    !!s.odometerPhoto,
    val => { s.odometerPhoto = val; updatePreview(); }
  ));

  host.appendChild(grp);
}

/* ---------- KM TOP UP REQUEST Controls ---------- */
function renderKmTopupRequestControls(host) {
  const s = appState.sectionSelections;

  // Options Group (RF Style)
  const optGrp = createGroup("Options (RF Style)");

  optGrp.appendChild(createToggleRow(
    "Include TAT Line",
    "Turnaround time can take up to 10 days",
    s.tat !== false,
    val => {
      s.tat = val;
      renderControls();
      updatePreview();
    }
  ));

  if (s.tat !== false) {
    const exactRow = createToggleRow(
      "Show Exact Date",
      "Convert 10 days to exact calendar date (time till DD-Month-YYYY)",
      !!s.showExactDate,
      val => {
        s.showExactDate = val;
        updatePreview();
      }
    );
    exactRow.style.marginTop = "4px";
    optGrp.appendChild(exactRow);
  }

  optGrp.appendChild(createToggleRow(
    "Charges & Inspection Notice",
    "Include charges and inspection notice (RF standard)",
    s.charges !== false,
    val => {
      s.charges = val;
      updatePreview();
    }
  ));

  optGrp.appendChild(createToggleRow(
    "Keep Original Copy Notice",
    "Request to keep endorsed copy along with original policy copy",
    s.originalCopy !== false,
    val => {
      s.originalCopy = val;
      updatePreview();
    }
  ));

  optGrp.appendChild(createToggleRow(
    "Odometer Reading Photo",
    "Request photo of current vehicle odometer reading",
    !!s.odometerPhoto,
    val => {
      s.odometerPhoto = val;
      updatePreview();
    }
  ));

  host.appendChild(optGrp);
}

/* ---------- CHALLAN / VAHAN UPDATE Controls ---------- */
function renderChallanVahanUpdateControls(host) {
  const s = appState.sectionSelections;
  const grp = createGroup("Date Options");
  grp.appendChild(createToggleRow(
    "Show Exact Date",
    "Add exact calendar date after 10-day timeline (time till DD-Month-YYYY)",
    !!s.showExactDate,
    val => {
      s.showExactDate = val;
      updatePreview();
    }
  ));
  host.appendChild(grp);
}

/* ---------- Helpers ---------- */
function createGroup(title) {
  const wrap = document.createElement("div");
  wrap.className = "control-group";
  const lbl = document.createElement("div");
  lbl.className = "ctrl-label";
  lbl.textContent = title;
  wrap.appendChild(lbl);
  return wrap;
}

function createCollapsibleGroup(title, open = false) {
  const wrap = document.createElement("div");
  wrap.className = "control-group collapsible-group" + (open ? " open" : "");

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "ctrl-label collapsible-label";
  btn.setAttribute("aria-expanded", open ? "true" : "false");
  btn.innerHTML = `<span>${escapeHTML(title)}</span><span class="collapse-arrow" aria-hidden="true">⌄</span>`;

  const body = document.createElement("div");
  body.className = "collapsible-body";
  body.hidden = !open;

  btn.addEventListener("click", () => {
    const isOpen = !body.hidden;
    body.hidden = isOpen;
    wrap.classList.toggle("open", !isOpen);
    btn.setAttribute("aria-expanded", isOpen ? "false" : "true");
  });

  wrap.appendChild(btn);
  wrap.appendChild(body);
  wrap.appendChild = child => body.appendChild(child);
  return wrap;
}

function createToggleRow(label, desc, checked, onChange) {
  const row = document.createElement("div");
  row.className = "toggle-row";

  const left = document.createElement("div");
  left.style.flex = "1";
  const l = document.createElement("div");
  l.className = "toggle-label";
  l.textContent = label;
  const d = document.createElement("div");
  d.className = "toggle-desc";
  d.textContent = desc || "";
  left.appendChild(l);
  if (desc) left.appendChild(d);

  const sw = document.createElement("label");
  sw.className = "switch";
  const inp = document.createElement("input");
  inp.type = "checkbox";
  inp.checked = !!checked;
  inp.addEventListener("change", () => onChange(inp.checked));
  const slider = document.createElement("span");
  slider.className = "slider";
  sw.appendChild(inp);
  sw.appendChild(slider);

  row.appendChild(left);
  row.appendChild(sw);
  return row;
}

/* =========================================================
   PREVIEW RENDERING (safe HTML; visual badges are not copied)
   ========================================================= */
function escapeHTML(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getPreviewBadges(line) {
  const lower = String(line || "").toLowerCase();
  if (lower.includes("charges and inspection applicable")) {
    return [
      { icon: "V", label: "Inspection" },
      { icon: "Rs", label: "Charges" }
    ];
  }
  return [];
}

// Keep the source mail plain. Only style escaped text, never preview controls.
function formatMailLine(line, content = line) {
  const bold = value => '<strong style="font-weight:700">' + escapeHTML(value) + '</strong>';
  if (line.trim() === EXCEPTION_NOTE) return bold(content);
  if (appState.activeTemplateId === "send_document") {
    const attachment = content.match(/^(Please find your )(.+)( attached for your reference\.)$/);
    if (attachment) return attachment[1] + bold(attachment[2]) + attachment[3];
  }
  if (appState.activeTemplateId === "request_closure" && (content.includes("regarding your query/request for ") || content.startsWith("As discussed over the phone regarding "))) {
    return escapeHTML(content).replace(/\bNcb (?:Certificate|Confirmation Letter)\b/g, bold);
  }
  const trimmed = line.trimStart();
  const step = /^\d+[.)]\s+/.test(trimmed);
  const inspection = ["video_inspection", "two_w_video_inspection"].includes(appState.activeTemplateId);
  if (step && inspection) {
    // Keep long instructions readable, emphasizing only what to capture.
    return escapeHTML(content).replace(/\b(?:Registration Certificate|Previous Year Policy|Mobile Number|Vehicle Registration Number|policy number|front windshield glass|sunroof glass|Odometer reading|Engine Number|Chassis Number|360-degree view|Upload button)\b/gi, bold);
  }
  if ((step && !/^\d+[.)] Once the policy/.test(trimmed)) ||
      (/^[\u2022\u25cf\u0007*-]\s+/.test(trimmed) && !/renewal (team|assistance)/i.test(trimmed)) ||
      /^["“]?(?:I request you to cancel my policy|I certify that I have applied|I hereby|I confirm that|Inspection of your vehicle is mandatory|Note: Alternate should be|(?:New Owner )?(?:Documents|Details) Required:)/i.test(trimmed)) {
    return bold(content);
  }
  // Leave greetings, status messages, fees and turnaround times unstyled.
  const action = /\b(?:please (?:also )?|kindly |request you to |advise you to |you (?:will )?need to |you must )(?=(?:share|provide|submit|send|attach|confirm|fill|copy|reply|upload|make|pay|arrange|raise|reverse|ensure|capture|complete|sign|approve|process|issue|help|check|verify|log in|visit|contact|book|let us know)\b)/i.exec(content);
  if (!action) return escapeHTML(content);
  const start = action.index + action[0].length;
  const rest = content.slice(start);
  const stop = rest.search(/(?:[.!?]\s+[A-Z]|,? (?:so that|for further processing|for us to proceed|to proceed further|as the insurer will|because)\b)/);
  const end = stop < 0 ? content.length : start + stop;
  return escapeHTML(content.slice(0, start)) + bold(content.slice(start, end)) + escapeHTML(content.slice(end));
}

function renderPreviewHTML(text) {
  const allowDelete = [
    "docs_only",
    "docs_required",
    "rf",
    "m_parivahan_mail",
    "ownership_transfer",
    "cancellation",
    "insured_person_change",
    "as_per_rc_no_correction",
    "sbi_ot",
    "km_topup_request"
  ].includes(appState.activeTemplateId);

  return String(text || "").split("\n").map(line => {
    const badges = getPreviewBadges(line);
    const badgeHTML = badges.map(b => (
      `<span class="preview-badge" title="${escapeHTML(b.label)}" aria-hidden="true">${escapeHTML(b.icon)}</span>`
    )).join("");
    const badgeWrap = badgeHTML ? `<span class="preview-badge-wrap">${badgeHTML}</span>` : "";
    const docLine = String(line || "").match(/^\u2022\s+(.+)$/);
    if (docLine) {
      const label = formatMailLine(line, docLine[1]);
      if (allowDelete) {
        return `<span class="preview-doc-bullet" aria-hidden="true">&bull;</span>${label} <span class="delete-line-btn" data-line="${escapeHTML(line)}" title="Delete this line">&times;</span>`;
      } else {
        return `<span class="preview-doc-bullet" aria-hidden="true">&bull;</span>${label}`;
      }
    }
    return badgeWrap + formatMailLine(line);
  }).join("\n");
}

function updatePreview(isControlChange = true, scrollPreviewToBottom = false) {
  // If user is currently editing preview, don't overwrite
  if (appState.previewEditing) return;
  if (isControlChange) {
    appState.manualPreviewOverride = null;
  }
  const card = document.getElementById("previewCard");
  const text = buildPreview();
  renderPreviewConcernBar();
  card.innerHTML = renderPreviewHTML(text);
  if (scrollPreviewToBottom) {
    requestAnimationFrame(() => {
      card.scrollTop = card.scrollHeight;
    });
  }

  setCopyButtonsDisabled(!text.trim());
  autoCopyPreview(text);
}

function renderPreviewConcernBar() {
  const bar = document.getElementById("previewConcernBar");
  if (!bar) return;
  bar.hidden = true;
  bar.innerHTML = "";
  return;

  const tpl = getActiveTemplate();
  if (!tpl) {
    bar.hidden = true;
    bar.innerHTML = "";
    return;
  }

  if (!appState.extraConcerns) appState.extraConcerns = {};
  const mainLabel = getMainConcernLabel(tpl);
  const availableOptions = getAvailableExtraConcernOptions(tpl.id);
  const activeExtras = availableOptions
    .filter(opt => appState.extraConcerns[opt.key])
    .map(opt => opt.label);

  bar.hidden = false;
  const summary = activeExtras.length
    ? `${mainLabel} + ${activeExtras.join(" + ")}`
    : `${mainLabel} only`;

  const optionButtons = availableOptions.map(opt => {
    const active = !!appState.extraConcerns[opt.key];
    const icon = active ? "✓" : "+";
    const addOns = active ? renderExtraConcernSettings(opt.key) : "";
    return `<button type="button" class="concern-menu-item${active ? " active" : ""}" data-concern="${escapeHTML(opt.key)}">
      <span>${escapeHTML(icon)}</span>
      <span>${escapeHTML(opt.label)}</span>
    </button>${addOns}`;
  }).join("");

  bar.innerHTML = `
    <div class="concern-bar-head">
      <div class="concern-summary">
        <span class="concern-kicker">Included</span>
        <span class="concern-title">${escapeHTML(summary)}</span>
      </div>
      <button type="button" class="concern-manage-btn" id="concernManageBtn" aria-expanded="${appState.concernManagerOpen ? "true" : "false"}">
        ${appState.concernManagerOpen ? "Hide Settings" : "Manage"}
      </button>
    </div>
    <div class="concern-manager">
      <div class="concern-menu" id="concernMenu"${appState.concernManagerOpen ? "" : " hidden"}>
        ${optionButtons}
      </div>
    </div>
  `;

  const manageBtn = bar.querySelector("#concernManageBtn");
  const menu = bar.querySelector("#concernMenu");
  manageBtn.addEventListener("click", () => {
    appState.concernManagerOpen = !appState.concernManagerOpen;
    renderPreviewConcernBar();
  });

  menu.querySelectorAll(".concern-menu-item").forEach(btn => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.concern;
      appState.extraConcerns[key] = !appState.extraConcerns[key];
      renderPreviewConcernBar();
      updatePreview();
    });
  });

  wireExtraConcernSettings(menu);
}

function getMainConcernLabel(tpl) {
  if (!tpl) return "Mail";
  if (tpl.id === "rf") return "Correction";
  return tpl.header
    .toLowerCase()
    .replace(/\b\w/g, c => c.toUpperCase());
}

function getAvailableExtraConcernOptions(activeTemplateId) {
  return EXTRA_CONCERN_OPTIONS.filter(opt => {
    if (activeTemplateId === "rf" && opt.key === "correction") return false;
    if (activeTemplateId === "cancellation" && opt.key === "cancellation") return false;
    if (activeTemplateId === "unnamed_passenger_cover" && opt.key === "unnamedPassenger") return false;
    return true;
  });
}

function renderConcernToggle(key, option, label, desc) {
  const opts = getExtraConcernOptions(key);
  const checked = !!opts[option];
  return `<label class="concern-setting-row">
    <span>
      <span class="concern-setting-label">${escapeHTML(label)}</span>
      ${desc ? `<span class="concern-setting-desc">${escapeHTML(desc)}</span>` : ""}
    </span>
    <span class="switch concern-switch">
      <input type="checkbox" class="concern-setting-toggle" data-concern="${escapeHTML(key)}" data-option="${escapeHTML(option)}"${checked ? " checked" : ""}>
      <span class="slider"></span>
    </span>
  </label>`;
}

function renderExtraConcernSettings(key) {
  if (key === "cancellation") {
    const opts = getExtraConcernOptions("cancellation");
    const docs = Array.isArray(opts.documentList) ? opts.documentList : [];
    const chips = docs.map((doc, idx) => `<span class="doc-chip concern-doc-chip">
      <span>${escapeHTML(documentTitle(doc))}</span>
      <button type="button" class="concern-doc-remove" data-concern="cancellation" data-index="${idx}" aria-label="Remove ${escapeHTML(doc)}">x</button>
    </span>`).join("");
    return `<div class="concern-settings-panel">
      <div class="concern-settings-title">Cancellation Settings</div>
      ${renderConcernToggle("cancellation", "documents", "Include Documents", "Ask for additional documents")}
      ${opts.documents ? `<div class="concern-inline-field">
        <div class="doc-input-row">
          <input type="text" class="text-input concern-doc-input" data-concern="cancellation" placeholder="Type document e.g. rc, aadhar, pan">
          <button type="button" class="doc-add-btn concern-doc-add" data-concern="cancellation">Add</button>
        </div>
        <div class="doc-chips concern-doc-chips">${chips}</div>
      </div>` : ""}
      ${renderConcernToggle("cancellation", "details", "Include Details", "Ask for custom details")}
      ${opts.details ? `<textarea class="text-area concern-details-input" data-concern="cancellation" placeholder="Enter details to request">${escapeHTML(opts.detailsText || "")}</textarea>` : ""}
      ${renderConcernToggle("cancellation", "consent", "Written Consent", "Consent with policy number")}
      ${renderConcernToggle("cancellation", "alternate", "Alternate Policy", "Alternate policy of same vehicle")}
      ${opts.alternate ? renderConcernToggle("cancellation", "includeBundle", "Bundle Word", "Use Alternate / Bundle policy") : ""}
      ${opts.alternate ? renderConcernToggle("cancellation", "alternateMayBe", "May Be Note", "Show insurer confirmation note") : ""}
      ${renderConcernToggle("cancellation", "neft", "Bank Proof", "Cancelled cheque or passbook")}
      ${renderConcernToggle("cancellation", "exactDate", "Exact Date", "Show 10-day expected date")}
      ${renderConcernToggle("cancellation", "irdaiNote", "Insurer Norms", "Show TP/comprehensive note")}
    </div>`;
  }

  if (key === "correction") {
    return `<div class="concern-settings-panel">
      <div class="concern-settings-title">Correction Settings</div>
      ${renderConcernToggle("correction", "chargesInspection", "Charges / Inspection", "Mention possible premium, charges or inspection")}
      ${renderConcernToggle("correction", "originalCopy", "Original + Endorsed Copy", "Keep both copies note")}
      ${renderConcernToggle("correction", "ncbNote", "NCB Note", "Mention NCB confirmation requirement")}
    </div>`;
  }

  if (key === "unnamedPassenger") {
    return `<div class="concern-settings-panel">
      <div class="concern-settings-title">Unnamed Passenger Settings</div>
      ${renderConcernToggle("unnamedPassenger", "option50", "Rs. 50 Option", "Sum insured Rs. 1,00,000")}
      ${renderConcernToggle("unnamedPassenger", "option100", "Rs. 100 Option", "Sum insured Rs. 2,00,000")}
    </div>`;
  }

  return "";
}

function wireExtraConcernSettings(menu) {
  menu.querySelectorAll(".concern-setting-toggle").forEach(input => {
    input.addEventListener("change", e => {
      e.stopPropagation();
      const key = input.dataset.concern;
      const option = input.dataset.option;
      const opts = getExtraConcernOptions(key);
      opts[option] = input.checked;
      renderPreviewConcernBar();
      updatePreview();
    });
  });

  menu.querySelectorAll(".concern-details-input").forEach(input => {
    input.addEventListener("input", () => {
      const opts = getExtraConcernOptions(input.dataset.concern);
      opts.detailsText = input.value;
      updatePreview();
    });
  });

  menu.querySelectorAll(".concern-doc-input").forEach(input => {
    const wrap = input.closest(".doc-input-row").parentElement;
    wireDocumentPicker(input, wrap.querySelector(".concern-doc-add"), wrap.querySelector(".concern-doc-chips"), doc => {
      const opts = getExtraConcernOptions(input.dataset.concern);
      if (!Array.isArray(opts.documentList)) opts.documentList = [];
      if (!opts.documentList.includes(doc)) opts.documentList.push(doc);
      renderPreviewConcernBar();
      updatePreview();
    });
  });
  menu.querySelectorAll(".concern-doc-remove").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      const opts = getExtraConcernOptions(btn.dataset.concern);
      if (Array.isArray(opts.documentList)) {
        opts.documentList.splice(Number(btn.dataset.index), 1);
      }
      renderPreviewConcernBar();
      updatePreview();
    });
  });
}

/* =========================================================
   TEMPLATE SELECTION
   ========================================================= */
function selectTemplate(id) {
  const tpl = mailTemplates.find(t => t.id === id);
  if (!tpl) return;

  lastAutoPreview = null;
  appState.activeTemplateId = id;
  if (tpl.category === "EMAIL") appState.emailFolderOpen = true;
  appState.fieldValues = {};
  appState.documents = [];
  appState.nameCorrectionDocs = [];
  appState.manualText = "";
  appState.manualTextVisible = false;
  appState.manualPreviewOverride = null;
  appState.previewEditing = false;
  appState.workingMode = false;
  appState.showUpdateDateOptions = false;
  appState.showTatOptions = false;
  appState.updateDateOffset = 10;
  appState.tatDays = 10;
  appState.insurerException = false;
  appState.extraNoteActive = false;
  appState.extraNoteText = "";
  appState.extraConcerns = {};
  appState.extraConcernOptions = {};
  appState.concernManagerOpen = false;

  // Init section selections
  if (tpl.id === "rf") {
    appState.sectionSelections = {
      greeting: true, reference: true, forwarded: false,
      documents: false, details: false, updateDate: true, tat: true,
      charges: true, chargesMode: "both", originalCopy: true, ncbNote: false
    };
  } else if (tpl.id === "tat_already_shared") {
    appState.sectionSelections = { ...tpl.defaultSelections };
  } else if (tpl.id === "m_parivahan_mail") {
    appState.sectionSelections = {
      greeting: true,
      reference: true,
      forwarded: false,
      documents: false,
      tat: true,
      showExactDate: true
    };
    appState.fieldValues.mParivahanTatMode = "10days";
    appState.documents = [];
  } else if (tpl.id === "ownership_transfer") {
    appState.sectionSelections = { clarification: false };
    appState.documents = [];
  } else if (tpl.id === "sbi_ot") {
    appState.sectionSelections = { ...tpl.defaultSelections };
    appState.nameCorrectionDocs = [];
    appState.documents = [
      "REGISTRATION CERTIFICATE",
      "AADHAAR CARD",
      "PAN CARD",
      "PROPOSAL FORM"
    ];
  } else if (tpl.defaultSelections) {
    appState.sectionSelections = { ...tpl.defaultSelections };
    if (tpl.id === "vehicle_subtype_confirmation") appState.documents = [CUSTOMER_FORM];
    if (tpl.id === "refund_done") {
      appState.workingDays = tpl.defaultSelections.workingDays || 7;
    }
  } else {
    appState.sectionSelections = {};
  }

  // Close search dropdown
  document.getElementById("resultsDropdown").classList.remove("visible");
  document.getElementById("searchInput").value = "";
  document.getElementById("clearSearchBtn").style.display = "none";

  // Turn off contenteditable
  const card = document.getElementById("previewCard");
  card.setAttribute("contenteditable", "false");

  renderControls();
  updatePreview();
}

/* =========================================================
   SEARCH DROPDOWN
   ========================================================= */
function showResults(query) {
  const dd = document.getElementById("resultsDropdown");
  const q = query.trim();
  if (!q) {
    dd.classList.remove("visible");
    dd.innerHTML = "";
    return;
  }
  const results = searchTemplates(q);
  dd.innerHTML = "";
  if (results.length === 0) {
    const nr = document.createElement("div");
    nr.className = "no-results";
    nr.textContent = "No matching templates found.";
    dd.appendChild(nr);
  } else {
    results.forEach((tpl, idx) => {
      const card = document.createElement("div");
      card.className = "result-card";
      card.setAttribute("role", "option");
      card.dataset.tplId = tpl.id;
      if (idx === 0) card.classList.add("highlighted");
      const h = document.createElement("div");
      h.className = "result-header";
      h.textContent = tpl.category ? `${tpl.category} / ${tpl.header}` : tpl.header;
      const d = document.createElement("div");
      d.className = "result-desc";
      d.textContent = tpl.description;
      card.appendChild(h);
      card.appendChild(d);
      card.addEventListener("click", () => selectTemplate(tpl.id));
      dd.appendChild(card);
    });
  }
  dd.classList.add("visible");
}

function getCopyButtons() {
  return ["copyBtn", "copyTopBtn"]
    .map(id => document.getElementById(id))
    .filter(Boolean);
}

function setCopyButtonsDisabled(disabled) {
  getCopyButtons().forEach(btn => {
    btn.disabled = disabled;
  });
  const subjectBtn = document.getElementById("copySubjectBtn");
  if (subjectBtn) {
    const showSubjectButton = getActiveTemplate()?.category === "EMAIL";
    subjectBtn.style.display = showSubjectButton ? "" : "none";
    subjectBtn.disabled = disabled || !showSubjectButton;
  }
}

function setCopyButtonsCopied(copied) {
  getCopyButtons().forEach(btn => {
    btn.classList.toggle("copied", copied);
    btn.textContent = copied ? "Copied" : "Copy Mail";
  });
}
/* =========================================================
   COPY LOGIC
   ========================================================= */
let copyMailFeedbackTimeout;
let lastAutoPreview = null;
let clipboardVersion = 0;
let clipboardQueue = Promise.resolve();
let autoCopyWarningShown = false;

// Both copy modes use the same raw mail, without preview badges or internal notes.
function mailClipboardText(preview) {
  let text = preview.replace(/\r\n/g, "\n").trim();
  if (getActiveTemplate()?.category === "EMAIL") {
    text = text.replace(/^(?:(?:To|CC|Subject):[^\n]*\n+)+/i, "").trim();
    text = text
      .replace(/^Attachment: Settlement Sheet \(Required\)\s*$/gim, "")
      .replace(/^Attachment: BMS PG Screenshot \(Required\)\s*$/gim, "")
      .replace(/^Attachment: Aadhaar, PAN, RC and Feedfile \(Required\)\s*$/gim, "")
      .replace(/^PFA Aadhaar, PAN, RC and Feedfile\.\s*$/gim, "")
      .replace(/^Internal Status: PB Pendency\s*$/gim, "")
      .replace(/^Internal Status: Tech Pendency\s*$/gim, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }
  return text;
}

// Serialize writes and skip outdated drafts during rapid typing or template changes.
function writeMailClipboard(text, html = "") {
  const version = ++clipboardVersion;
  clipboardQueue = clipboardQueue.then(async () => {
    if (version !== clipboardVersion) return null;
    if (html && navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
      try {
        await navigator.clipboard.write([new ClipboardItem({
          "text/plain": new Blob([text], { type: "text/plain" }),
          "text/html": new Blob([html], { type: "text/html" })
        })]);
        return version === clipboardVersion ? true : null;
      } catch {
        if (version !== clipboardVersion) return null;
      }
    }
    if (html && copyWithoutMovingFocus(text, html)) return true;
    try {
      await navigator.clipboard.writeText(text);
      return version === clipboardVersion ? true : null;
    } catch {
      if (version !== clipboardVersion) return null;
      return copyWithoutMovingFocus(text, html);
    }
  });
  return clipboardQueue;
}

function autoCopyPreview(preview) {
  if (!document.getElementById("autoCopyMail").checked) return;
  if (!appState.activeTemplateId || preview === lastAutoPreview) return;
  lastAutoPreview = preview;
  copyPreview(preview, true);
}

function copyMail() {
  const preview = appState.previewEditing ? document.getElementById("previewCard").innerText : buildPreview();
  return copyPreview(preview, false);
}

async function copyPreview(preview, automatic) {
  const text = mailClipboardText(preview);
  if (!text) {
    ++clipboardVersion;
    setCopyButtonsCopied(false);
    return;
  }
  const html = text.split("\n").map(line => formatMailLine(line)).join("<br>");
  const success = await writeMailClipboard(text, html.includes("<strong") ? html : "");
  if (success === null) return;
  clearTimeout(copyMailFeedbackTimeout);
  setCopyButtonsCopied(success);
  if (success) {
    autoCopyWarningShown = false;
    if (!automatic) showToast("Mail copied to clipboard", "success");
    copyMailFeedbackTimeout = setTimeout(() => setCopyButtonsCopied(false), 1500);
  } else if (!automatic) {
    showToast("Unable to copy. Please select & copy manually.", "error");
  } else if (!autoCopyWarningShown) {
    autoCopyWarningShown = true;
    showToast("Auto-copy blocked. Use Copy Mail or allow clipboard access.", "error");
  }
}

async function copyDoubleDeductionSubject() {
  if (getActiveTemplate()?.category !== "EMAIL") return;
  const f = appState.fieldValues;
  let subject;
  if (appState.activeTemplateId === "excess_amount_email") {
    subject = `Excess amount for Booking ID: ${(f.exBookingId || "").trim()}`.trim();
  } else if (appState.activeTemplateId === "bajaj_excess_refund_email") {
    const bId = (f.bjBookingId || "").trim();
    const pol = (f.bjPolicyNumber || "").trim();
    if (bId && pol) {
      subject = `Excess amount for Booking ID: ${bId} :: Policy No: ${pol}`;
    } else if (pol) {
      subject = `Excess amount :: Policy No: ${pol}`;
    } else {
      subject = `Excess amount for Booking ID: ${bId}`.trim();
    }
  } else if (appState.activeTemplateId === "national_excess_refund_email") {
    subject = `Excess Refund Approval Required : ${(f.neOrderNo || "").trim()}`.trim();
  } else if (appState.activeTemplateId === "bajaj_double_deduction_email") {
    subject = `Double Deduction :: ${(f.bdPolicyNumber || "").trim()} :: ${(f.bdBookingId || "").trim()}`.trim();
  } else if (appState.activeTemplateId === "four_w_order_id_email") {
    subject = `Double Deduction : ${(f.fwPolicyNumber || "").trim()} :: ${(f.fwBookingId || "").trim()}`.trim();
  } else if (appState.activeTemplateId === "sbi_policy_issuance_email") {
    subject = `Policy Issuance : ${(f.sbiPolicyNumber || "").trim()}`;
  } else {
    const policyNumber = (f.ndPolicyNumber || f.ddPolicyNumber || "").trim();
    const bookingId = (f.ndBookingId || f.ddBookingId || "").trim();
    subject = `Double Deduction : ${policyNumber} :: ${bookingId}`.trim();
  }
  if (!subject) return;
  try {
    const success = await writeMailClipboard(subject);
    if (success === null) return;
    if (!success) return showToast("Unable to copy subject", "error");
    setCopyButtonsCopied(false);
    const btn = document.getElementById("copySubjectBtn");
    if (btn) {
      btn.textContent = "Copied";
      btn.classList.add("copied");
      setTimeout(() => {
        btn.textContent = "Copy Subject";
        btn.classList.remove("copied");
      }, 1500);
    }
  } catch (e) {
    showToast("Unable to copy subject", "error");
  }
}

function copyWithoutMovingFocus(text, html = "") {
  // Keep the typing cursor and contenteditable selection in place.
  let copied = false;
  function handleCopy(event) {
    if (!event.clipboardData) return;
    event.preventDefault();
    event.clipboardData.setData("text/plain", text);
    if (html) event.clipboardData.setData("text/html", html);
    copied = true;
  }
  document.addEventListener("copy", handleCopy, true);
  try {
    return document.execCommand("copy") && copied;
  } catch { return false; }
  finally { document.removeEventListener("copy", handleCopy, true); }
}

function fallbackCopy(text) {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch (e) { return false; }
}

/* =========================================================
   RESET
   ========================================================= */
function resetTemplate() {
  const id = appState.activeTemplateId;
  if (!id) {
    showToast("No template selected", "error");
    return;
  }
  selectTemplate(id);
  showToast("Template reset", "success");
}

function returnToMailSearch() {
  appState.activeTemplateId = null;
  appState.emailFolderOpen = false;
  appState.previewEditing = false;
  document.getElementById("previewCard").setAttribute("contenteditable", "false");
  renderControls();
  updatePreview();
  document.getElementById("searchInput").focus();
}

/* =========================================================
   HIDE / RESTORE / CLOSE / PIP
   ========================================================= */
function getAppShell() {
  return document.getElementById("appShell") ||
    (pipWindow && !pipWindow.closed ? pipWindow.document.getElementById("appShell") : null);
}

function getMiniWidget() {
  return document.getElementById("miniWidget");
}

function resetShellToFullView(shell) {
  if (!shell) return;
  appState.isFloating = false;
  shell.classList.remove("floating");
  shell.style.top = "";
  shell.style.left = "";
  shell.style.right = "";
  shell.style.width = "";
  shell.style.height = "";
}

function hideToMini() {
  const shell = getAppShell();
  const mini = getMiniWidget();
  if (!shell || !mini) return;
  shell.style.display = "none";
  mini.style.display = "flex";
  // Restore last mini position
  if (appState.miniPos) {
    mini.style.top = appState.miniPos.y + "px";
    mini.style.left = appState.miniPos.x + "px";
    mini.style.right = "auto";
  }
  // Close PiP if active
  if (appState.isPiPActive) closePiP();
}

function restoreFromMini() {
  const shell = getAppShell();
  const mini = getMiniWidget();
  if (!shell || !mini) return;
  resetShellToFullView(shell);
  shell.style.display = "";
  mini.style.display = "none";
}

function closeApp() {
  const shell = getAppShell();
  const mini = getMiniWidget();
  const launcher = document.getElementById("reopenLauncher");
  if (!shell || !mini || !launcher) return;
  shell.style.display = "none";
  mini.style.display = "none";
  launcher.style.display = "flex";
  if (appState.isPiPActive) closePiP();
}

function reopenApp() {
  const shell = getAppShell();
  const launcher = document.getElementById("reopenLauncher");
  if (!shell || !launcher) return;
  resetShellToFullView(shell);
  shell.style.display = "";
  launcher.style.display = "none";
}

/* ---------- DOCUMENT PIP ---------- */
let pipWindow = null;
async function togglePiP() {
  if (appState.isPiPActive) { closePiP(); return; }

  if (!("documentPictureInPicture" in window)) {
    // Fallback: floating mode
    toggleFloating();
    showToast("PiP not supported � using floating fallback", "success");
    return;
  }

  try {
    const shell = document.getElementById("appShell");
    const rect = shell.getBoundingClientRect();
    pipWindow = await window.documentPictureInPicture.requestWindow({
      width: Math.min(900, Math.round(rect.width) || 900),
      height: Math.min(640, Math.round(rect.height) || 640)
    });

    // Copy stylesheets
    [...document.styleSheets].forEach(sheet => {
      try {
        const style = document.createElement("style");
        style.textContent = [...sheet.cssRules].map(r => r.cssText).join("\n");
        pipWindow.document.head.appendChild(style);
      } catch (e) {
        // Cross-origin sheets � link them
        if (sheet.href) {
          const link = document.createElement("link");
          link.rel = "stylesheet";
          link.href = sheet.href;
          pipWindow.document.head.appendChild(link);
        }
      }
    });

    pipWindow.document.body.classList.add("pip-mode");
    // Move shell into PiP
    pipWindow.document.body.appendChild(shell);
    appState.isPiPActive = true;

    pipWindow.addEventListener("pagehide", () => {
      // Move back
      document.body.appendChild(shell);
      pipWindow = null;
      appState.isPiPActive = false;
    });
  } catch (e) {
    showToast("Could not open PiP � using floating mode", "error");
    toggleFloating();
  }
}

function closePiP() {
  if (pipWindow && !pipWindow.closed) {
    try { pipWindow.close(); } catch (e) { }
  }
}

/* ---------- Floating fallback ---------- */
function toggleFloating() {
  const shell = document.getElementById("appShell");
  appState.isFloating = !appState.isFloating;
  shell.classList.toggle("floating", appState.isFloating);
  if (appState.isFloating) {
    enableShellDrag();
  }
}

let shellDragBound = false;
function enableShellDrag() {
  if (shellDragBound) return;
  shellDragBound = true;
  const shell = document.getElementById("appShell");
  const header = document.getElementById("appHeader");
  let dragging = false, offX = 0, offY = 0;

  header.addEventListener("pointerdown", e => {
    if (!appState.isFloating) return;
    // Ignore drags on action buttons
    if (e.target.closest(".header-actions")) return;
    dragging = true;
    const rect = shell.getBoundingClientRect();
    offX = e.clientX - rect.left;
    offY = e.clientY - rect.top;
    header.setPointerCapture(e.pointerId);
  });
  header.addEventListener("pointermove", e => {
    if (!dragging) return;
    let x = e.clientX - offX;
    let y = e.clientY - offY;
    const rect = shell.getBoundingClientRect();
    x = Math.max(0, Math.min(window.innerWidth - rect.width, x));
    y = Math.max(0, Math.min(window.innerHeight - 40, y));
    shell.style.left = x + "px";
    shell.style.top = y + "px";
  });
  header.addEventListener("pointerup", e => {
    dragging = false;
    try { header.releasePointerCapture(e.pointerId); } catch (err) { }
  });
}

/* =========================================================
   MINI WIDGET DRAG
   ========================================================= */
function initMiniDrag() {
  const mini = document.getElementById("miniWidget");
  let dragging = false;
  let startX = 0, startY = 0, offX = 0, offY = 0;
  let moved = false;

  // Load last position
  try {
    const saved = sessionStorage.getItem("pbmh_mini_pos");
    if (saved) {
      const p = JSON.parse(saved);
      if (p && typeof p.x === "number") {
        appState.miniPos = p;
      }
    }
  } catch (e) { }

  mini.addEventListener("pointerdown", e => {
    dragging = true;
    moved = false;
    startX = e.clientX;
    startY = e.clientY;
    const rect = mini.getBoundingClientRect();
    offX = e.clientX - rect.left;
    offY = e.clientY - rect.top;
    mini.setPointerCapture(e.pointerId);
    mini.classList.add("dragging");
  });

  mini.addEventListener("pointermove", e => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
    let x = e.clientX - offX;
    let y = e.clientY - offY;
    const rect = mini.getBoundingClientRect();
    x = Math.max(4, Math.min(window.innerWidth - rect.width - 4, x));
    y = Math.max(4, Math.min(window.innerHeight - rect.height - 4, y));
    mini.style.left = x + "px";
    mini.style.top = y + "px";
    mini.style.right = "auto";
    appState.miniPos = { x, y };
  });

  mini.addEventListener("pointerup", e => {
    dragging = false;
    mini.classList.remove("dragging");
    try { mini.releasePointerCapture(e.pointerId); } catch (err) { }
    if (appState.miniPos) {
      try { sessionStorage.setItem("pbmh_mini_pos", JSON.stringify(appState.miniPos)); } catch (err) { }
    }
    if (!moved) restoreFromMini();
  });

  mini.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      restoreFromMini();
    }
  });
}

/* =========================================================
   TOAST
   ========================================================= */
let toastTimer = null;
function showToast(msg, kind) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.className = "toast show " + (kind || "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.className = "toast";
  }, 2000);
}

function openPrivateNotes() {
  const modal = document.getElementById("privateNotesModal");
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.getElementById("closePrivateNotesBtn").focus();
}

function closePrivateNotes() {
  const modal = document.getElementById("privateNotesModal");
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

const NEW_OWNER_DETAIL_FIELDS = [
  "Registration No", "Email ID", "Owner Name", "Communication Address",
  "Nominee Name", "Nominee Age", "Salutation", "Mobile No", "Marital Status",
  "Date of Birth", "State", "City", "Pincode", "Nominee Relationship", "Vehicle Owned By",
  "RTO"
];

let customOwnerFieldCounter = 0;

function renderOwnerDetailsFields() {
  const host = document.getElementById("ownerDetailsFields");
  host.innerHTML = "";
  const header = document.createElement("div");
  header.className = "owner-details-table-head";
  header.innerHTML = "<span>Field Name</span><span>New Value</span>";
  host.appendChild(header);

  NEW_OWNER_DETAIL_FIELDS.forEach((field, index) => {
    const row = document.createElement("div");
    row.className = "owner-detail-row";
    row.innerHTML = `<label for="ownerDetail${index}">${field}</label><input id="ownerDetail${index}" type="text" placeholder="Enter new value" autocomplete="off">`;
    host.appendChild(row);
  });

  // Container for dynamic custom fields
  const customContainer = document.createElement("div");
  customContainer.id = "customOwnerFieldsContainer";
  host.appendChild(customContainer);

  // Add field button & quick presets bar
  const addBar = document.createElement("div");
  addBar.className = "owner-details-add-wrap";
  addBar.innerHTML = `
    <button type="button" class="add-custom-field-btn" id="addOwnerFieldBtn">
      <span>+</span> Add Custom Field
    </button>
    <div class="owner-field-presets">
      <span class="owner-field-preset-title">Quick add:</span>
      <button type="button" class="owner-field-preset-btn" data-preset="Chassis Number">+ Chassis Number</button>
      <button type="button" class="owner-field-preset-btn" data-preset="Engine Number">+ Engine Number</button>
    </div>
  `;
  host.appendChild(addBar);

  addBar.querySelector("#addOwnerFieldBtn").addEventListener("click", () => {
    addCustomOwnerFieldRow("");
  });

  addBar.querySelectorAll(".owner-field-preset-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      addCustomOwnerFieldRow(btn.dataset.preset);
    });
  });
}

function addCustomOwnerFieldRow(defaultName = "") {
  const container = document.getElementById("customOwnerFieldsContainer");
  if (!container) return;
  customOwnerFieldCounter++;
  const rowId = `customOwnerRow_${customOwnerFieldCounter}`;

  const row = document.createElement("div");
  row.className = "owner-detail-row custom-row";
  row.id = rowId;

  row.innerHTML = `
    <div class="custom-field-name-wrap">
      <input type="text" class="custom-field-name-input" placeholder="Field name e.g. Chassis Number" value="${escapeHTML(defaultName)}" autocomplete="off">
    </div>
    <div class="custom-val-wrap">
      <input type="text" class="custom-field-val-input" placeholder="Enter new value" autocomplete="off">
      <button type="button" class="custom-field-remove-btn" title="Remove this field" aria-label="Remove">&times;</button>
    </div>
  `;

  row.querySelector(".custom-field-remove-btn").addEventListener("click", () => {
    row.remove();
  });

  container.appendChild(row);

  const nameInput = row.querySelector(".custom-field-name-input");
  const valInput = row.querySelector(".custom-field-val-input");
  if (defaultName) {
    valInput.focus();
  } else {
    nameInput.focus();
  }
}

function openOwnerDetails() {
  if (!document.getElementById("ownerDetailsFields").children.length) {
    renderOwnerDetailsFields();
  }
  const modal = document.getElementById("ownerDetailsModal");
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.getElementById("ownerDetail0").focus();
}

function closeOwnerDetails() {
  const modal = document.getElementById("ownerDetailsModal");
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

function clearOwnerDetails() {
  document.querySelectorAll("#ownerDetailsFields input").forEach(input => { input.value = ""; });
  const firstInput = document.getElementById("ownerDetail0");
  if (firstInput) firstInput.focus();
}

async function copyOwnerDetails() {
  const fixedDetails = NEW_OWNER_DETAIL_FIELDS.map((field, index) => {
    const value = document.getElementById(`ownerDetail${index}`)?.value.trim();
    return value ? `${field}: ${value}` : "";
  }).filter(Boolean);

  const customRows = document.querySelectorAll(".owner-detail-row.custom-row");
  const customDetails = [];
  customRows.forEach(row => {
    const name = row.querySelector(".custom-field-name-input")?.value.trim();
    const val = row.querySelector(".custom-field-val-input")?.value.trim();
    if (name && val) {
      customDetails.push(`${name}: ${val}`);
    } else if (val) {
      customDetails.push(val);
    }
  });

  const allDetails = [...fixedDetails, ...customDetails].join(" | ");

  if (!allDetails) {
    showToast("Add at least one new value", "error");
    return;
  }

  let copied = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(allDetails);
      copied = true;
    } else {
      copied = fallbackCopy(allDetails);
    }
  } catch (error) {
    copied = fallbackCopy(allDetails);
  }
  showToast(copied ? "Owner details copied" : "Unable to copy details", copied ? "success" : "error");
}

const BAJAJ_CREDENTIALS = {
  id: "operation.policybazar01@general.bajajgeneral.com",
  word: "Prince@123"
};

async function copyBajajPortalId() {
  const value = BAJAJ_CREDENTIALS.id;
  let copied = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(value);
      copied = true;
    } else {
      copied = fallbackCopy(value);
    }
  } catch (error) {
    copied = fallbackCopy(value);
  }
  showToast(copied ? "ID copied" : "Unable to copy", copied ? "success" : "error");
}

async function copyBajajWord() {
  const value = BAJAJ_CREDENTIALS.word;
  let copied = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(value);
      copied = true;
    } else {
      copied = fallbackCopy(value);
    }
  } catch (error) {
    copied = fallbackCopy(value);
  }
  showToast(copied ? "Word copied" : "Unable to copy", copied ? "success" : "error");
}

/* =========================================================
   INITIALIZE
   ========================================================= */
function initMailTab() {
  const button = document.getElementById("mailTabBtn");
  const auto = document.getElementById("autoCopyMail");
  const url = new URL(window.location.href);
  if (url.hash === "#reference-mail") {
    auto.checked = false;
    document.title = "Reference Mail | PB Mail Helper";
    button.textContent = "\u00d7";
    button.title = "Close reference tab and return to main mail";
    button.setAttribute("aria-label", button.title);
    button.addEventListener("click", () => {
      if (window.parent === window) {
        window.close();
        return;
      }
      window.parent.postMessage("close-reference-mail", "*");
    });
    return;
  }

  button.addEventListener("click", () => {
    // Opening Extra Note on return must not overwrite the copied selection.
    if (auto.checked) {
      auto.checked = false;
      auto.dispatchEvent(new Event("change"));
    }
    url.hash = "reference-mail";
    // Leave the original editor mounted, including unsaved text and scroll position.
    const dialog = document.createElement("dialog");
    dialog.style.cssText = "position:fixed;inset:0;margin:0;padding:0;border:0;width:100%;height:100%;max-width:none;max-height:none;overflow:hidden";
    const frame = document.createElement("iframe");
    frame.title = "Reference Mail";
    frame.style.cssText = "display:block;width:100%;height:100%;border:0";
    frame.src = url.href;
    dialog.appendChild(frame);
    document.body.appendChild(dialog);
    const onMessage = event => {
      if (event.source === frame.contentWindow && event.data === "close-reference-mail") dialog.close();
    };
    window.addEventListener("message", onMessage);
    dialog.addEventListener("close", () => {
      window.removeEventListener("message", onMessage);
      dialog.remove();
      button.focus({ preventScroll: true });
    }, { once: true });
    dialog.showModal();
  });
}

function init() {
  initMailTab();
  // Always start with no selected template and no preview on a fresh page load.
  appState.activeTemplateId = null;
  appState.emailFolderOpen = false;
  appState.fieldValues = {};
  appState.sectionSelections = {};

  // Search
  const searchInput = document.getElementById("searchInput");
  const clearBtn = document.getElementById("clearSearchBtn");
  searchInput.addEventListener("input", () => {
    appState.searchQuery = searchInput.value;
    clearBtn.style.display = searchInput.value ? "" : "none";
    showResults(searchInput.value);
  });
  searchInput.addEventListener("focus", () => {
    if (searchInput.value.trim()) showResults(searchInput.value);
  });
  searchInput.addEventListener("keydown", e => {
    const dd = document.getElementById("resultsDropdown");
    const cards = [...dd.querySelectorAll(".result-card")];
    const highlighted = dd.querySelector(".result-card.highlighted");
    let idx = cards.indexOf(highlighted);

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (cards.length === 0) return;
      idx = (idx + 1) % cards.length;
      cards.forEach(c => c.classList.remove("highlighted"));
      cards[idx].classList.add("highlighted");
      cards[idx].scrollIntoView({ block: "nearest" });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (cards.length === 0) return;
      idx = idx <= 0 ? cards.length - 1 : idx - 1;
      cards.forEach(c => c.classList.remove("highlighted"));
      cards[idx].classList.add("highlighted");
      cards[idx].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      if (highlighted && dd.classList.contains("visible") && !e.isComposing) {
        e.preventDefault();
        selectTemplate(highlighted.dataset.tplId);
        searchInput.blur();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      dd.classList.remove("visible");
      searchInput.blur();
    }
  });
  const clearSearch = () => {
    searchInput.value = "";
    appState.searchQuery = "";
    clearBtn.style.display = "none";
    showResults("");
  };
  clearBtn.addEventListener("click", () => {
    clearSearch();
    searchInput.focus();
  });

  // Close dropdown on outside click
  document.addEventListener("click", e => {
    if (!e.target.closest(".search-section")) {
      document.getElementById("resultsDropdown").classList.remove("visible");
    }
  });

  // Header buttons
  document.getElementById("pipBtn").addEventListener("click", togglePiP);
  document.getElementById("hideBtn").addEventListener("click", hideToMini);
  document.getElementById("closeBtn").addEventListener("click", closeApp);

  const vahanDialog = document.getElementById("vahanDialog");
  document.getElementById("vahanBtn").addEventListener("click", () => vahanDialog.showModal());
  vahanDialog.addEventListener("click", e => {
    if (e.target.closest("a")) vahanDialog.close();
  });

  // Click the blue header to return to the main mail-search page.
  document.getElementById("appHeader").addEventListener("click", e => {
    if (appState.isFloating || e.target.closest(".header-actions, #privateNotesTrigger, #ownerDetailsBtn, #vahanBtn, #mailTabBtn")) return;
    returnToMailSearch();
  });

  // Change template
  document.getElementById("changeTplBtn").addEventListener("click", returnToMailSearch);

  // Action buttons
  document.getElementById("resetBtn").addEventListener("click", resetTemplate);
  document.getElementById("resetTopBtn").addEventListener("click", resetTemplate);
  document.getElementById("autoCopyMail").addEventListener("change", event => {
    lastAutoPreview = null;
    if (!event.target.checked) {
      ++clipboardVersion;
      setCopyButtonsCopied(false);
      return;
    }
    autoCopyPreview(appState.previewEditing ? document.getElementById("previewCard").innerText : buildPreview());
  });
  document.getElementById("copyBtn").addEventListener("click", copyMail);
  const copyTopBtn = document.getElementById("copyTopBtn");
  copyTopBtn.addEventListener("click", copyMail);
  document.getElementById("copySubjectBtn").addEventListener("click", copyDoubleDeductionSubject);

  // Private notes (Ctrl + Alt + N)
  const privateNotesModal = document.getElementById("privateNotesModal");
  document.getElementById("closePrivateNotesBtn").addEventListener("click", closePrivateNotes);
  document.getElementById("copyBajajIdBtn").addEventListener("click", copyBajajPortalId);
  document.getElementById("copyBajajWordBtn").addEventListener("click", copyBajajWord);
  document.getElementById("privateNotesTrigger").addEventListener("dblclick", openPrivateNotes);
  privateNotesModal.addEventListener("click", e => {
    if (e.target === privateNotesModal) closePrivateNotes();
  });

  // New owner details quick-copy tool
  const ownerDetailsModal = document.getElementById("ownerDetailsModal");
  document.getElementById("ownerDetailsBtn").addEventListener("click", openOwnerDetails);
  document.getElementById("closeOwnerDetailsBtn").addEventListener("click", closeOwnerDetails);
  document.getElementById("clearOwnerDetailsBtn").addEventListener("click", clearOwnerDetails);
  document.getElementById("copyOwnerDetailsBtn").addEventListener("click", copyOwnerDetails);
  ownerDetailsModal.addEventListener("click", e => {
    if (e.target === ownerDetailsModal) closeOwnerDetails();
  });

  // Preview editing
  const card = document.getElementById("previewCard");
  card.addEventListener("dblclick", () => {
    if (!appState.activeTemplateId) return;
    if (appState.previewEditing) return;
    card.textContent = buildPreview();
    card.setAttribute("contenteditable", "true");
    appState.previewEditing = true;
    card.focus();
    showToast("Editing enabled  click outside to save", "success");
  });

  card.addEventListener("click", e => {
    const btn = e.target.closest(".delete-line-btn");
    if (btn) {
      e.stopPropagation();
      const lineToDelete = btn.getAttribute("data-line");
      const documentToDelete = String(lineToDelete || "").replace(/^•\s*/, "").trim();
      const documentLists = [appState.documents, appState.nameCorrectionDocs];

      // Capture the current text BEFORE modifying document arrays,
      // otherwise buildPreview() won't contain the line we're trying to delete.
      let currentText = appState.manualPreviewOverride !== null ? appState.manualPreviewOverride : buildPreview();

      let removedFromControls = false;

      // Keep document chips in sync when their corresponding preview bullet is removed.
      documentLists.forEach(list => {
        if (!Array.isArray(list)) return;
        const documentIndex = list.findIndex(doc => documentTitle(doc) === documentToDelete);
        if (documentIndex !== -1) {
          list.splice(documentIndex, 1);
          removedFromControls = true;
        }
      });
      // Also check if line matches a detail in manualText
      if (!removedFromControls && appState.manualText) {
        const rawLines = appState.manualText.split(/\r?\n/);
        const matchIdx = rawLines.findIndex(l => {
          return formatDetailsList(l).split("\n").includes(lineToDelete);
        });
        if (matchIdx !== -1) {
          rawLines.splice(matchIdx, 1);
          appState.manualText = rawLines.join("\n").trim();
          removedFromControls = true;
        }
      }

      const lines = currentText.split("\n");
      const index = lines.indexOf(lineToDelete);
      if (index !== -1) {
        lines.splice(index, 1);
      }

      if (removedFromControls) {
        // Rebuild from state so the left-side document chip disappears too.
        if (appState.manualPreviewOverride !== null) {
          appState.manualPreviewOverride = lines.join("\n");
          updatePreview(false);
        } else {
          updatePreview();
        }
        renderControls();
        showToast("Document removed from preview and controls", "info");
      } else if (index !== -1) {
        appState.manualPreviewOverride = lines.join("\n");
        updatePreview(false);
        showToast("Line deleted from preview", "info");
      }
    }
  });
  card.addEventListener("input", () => {
    if (appState.previewEditing) autoCopyPreview(card.innerText);
  });
  card.addEventListener("blur", () => {
    if (appState.previewEditing) {
      appState.previewEditing = false;
      card.setAttribute("contenteditable", "false");
      appState.manualPreviewOverride = card.innerText;
      updatePreview(false);
    }
  });

  // Mini widget
  document.getElementById("miniWidget").addEventListener("click", e => {
    // handled by pointerdown/up
  });
  initMiniDrag();

  // Reopen launcher
  document.getElementById("reopenLauncher").addEventListener("click", reopenApp);
  document.getElementById("reopenLauncher").addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); reopenApp(); }
  });

  // Keyboard shortcuts
  const focusSearch = () => {
    searchInput.focus();
    searchInput.select();
  };
  const doubleSpaceDelay = 400;
  const doubleAltDelay = 800;
  let lastSpaceAt = -Infinity;
  let lastAltPressAt = -Infinity;
  let suppressAltRelease = false;
  const isAltKey = e => e.key === "Alt" || e.code === "AltLeft" || e.code === "AltRight";
  const resetAltShortcut = () => {
    lastAltPressAt = -Infinity;
    suppressAltRelease = false;
  };
  const resetShortcutGestures = () => {
    lastSpaceAt = -Infinity;
    resetAltShortcut();
  };
  document.addEventListener("pointerdown", resetShortcutGestures);
  document.addEventListener("focusin", resetShortcutGestures);
  window.addEventListener("blur", resetShortcutGestures);

  const mailShortcutsAvailable = () => {
    const shell = document.getElementById("appShell");
    return shell && shell.style.display !== "none" && !ownerDetailsModal.classList.contains("open") &&
      !privateNotesModal.classList.contains("open") && !document.getElementById("emailFolderModal");
  };
  const goHome = () => {
    clearSearch();
    returnToMailSearch();
    document.getElementById("controlsPane").scrollTop = 0;
    window.scrollTo(0, 0);
  };
  document.addEventListener("keyup", e => {
    if (!suppressAltRelease || !isAltKey(e)) return;
    suppressAltRelease = false;
    e.preventDefault();
  });

  document.addEventListener("keydown", e => {
    const previousSpaceAt = lastSpaceAt;
    if (!e.repeat) lastSpaceAt = -Infinity;
    if (vahanDialog.open) return;
    const altGraph = e.key === "AltGraph" || e.getModifierState("AltGraph");
    const unavailable = e.defaultPrevented || e.isComposing || altGraph;
    const ctrlAlt = e.ctrlKey && e.altKey && !e.metaKey && !e.shiftKey;
    if (!unavailable && isAltKey(e) && !e.ctrlKey && !e.metaKey && !e.shiftKey &&
        appState.activeTemplateId && mailShortcutsAvailable()) {
      e.preventDefault();
      if (e.repeat) return;
      if (e.timeStamp - lastAltPressAt <= doubleAltDelay) {
        resetAltShortcut();
        goHome();
      } else {
        lastAltPressAt = e.timeStamp;
      }
      suppressAltRelease = true;
      return;
    }
    resetAltShortcut();
    if (unavailable) return;

    const key = e.key.toLowerCase();
    if (ctrlAlt && key === "n") {
      e.preventDefault();
      if (e.repeat) return;
      if (privateNotesModal.classList.contains("open")) {
        closePrivateNotes();
      } else {
        openPrivateNotes();
      }
      return;
    }
    const unmodified = !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey;
    const target = e.target;
    const editing = target.isContentEditable || target.closest?.("input, textarea, select, [role='textbox']");
    if (key === "escape") {
      if (ownerDetailsModal.classList.contains("open")) {
        closeOwnerDetails();
        return;
      }
      if (privateNotesModal.classList.contains("open")) {
        closePrivateNotes();
        return;
      }
      const results = document.getElementById("resultsDropdown");
      if (results.classList.contains("visible")) {
        results.classList.remove("visible");
      } else if (unmodified && !e.repeat && !editing && appState.activeTemplateId && mailShortcutsAvailable()) {
        e.preventDefault();
        goHome();
      }
      return;
    }

    if (!mailShortcutsAvailable()) return;

    if (key === "c" && unmodified && !e.repeat && !editing && !copyTopBtn.disabled) {
      e.preventDefault();
      copyMail();
    } else if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && key === "f") {
      e.preventDefault();
      focusSearch();
    } else if (key === " " && unmodified && !e.repeat) {
      if (editing || target.closest?.("button, a, [role='button']")) return;
      if (e.timeStamp - previousSpaceAt <= doubleSpaceDelay) {
        e.preventDefault();
        focusSearch();
      } else {
        lastSpaceAt = e.timeStamp;
      }
    }
  });

  // Initial render
  renderControls();
  updatePreview();
  setCopyButtonsDisabled(true);
}

document.addEventListener("DOMContentLoaded", init);
