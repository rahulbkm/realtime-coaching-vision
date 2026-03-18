"use client";

import { useState, useEffect, useRef } from "react";

// ─── Conversation data ─────────────────────────────────────────────────────

type Msg = {
  id: number;
  type: "bot" | "customer" | "system" | "agent";
  sender?: string;
  time: string;
  text: string;
};

// Structured compliance alert with breach description and suggested response
type ComplianceAlert = {
  description: string;
  suggestedResponse: string;
};

// Metadata that can be attached to each scripted message to drive coaching UI
type ScriptEntry = Omit<Msg, "id"> & {
  event?: {
    qualityScore?: number;
    complianceAlert?: ComplianceAlert | null; // null = clear the current alert
    supervisorAlert?: boolean;               // true = mark supervisor as notified (one-way)
    completeSteps?: number[];                // step indices to mark complete
    missedSteps?: number[];                  // step indices to flag as missed (not completed in time)
    scoreReady?: boolean;                    // true = reveal the satisfaction score
    showChecklist?: boolean;                 // true = reveal the resolution checklist
  };
};

// Resolution checklist steps shown in the Coaching Agent pane
const STEPS = [
  "Verify customer identity",
  "Locate & confirm disputed transaction",
  "Open formal dispute",
  "Issue provisional credit",
  "Block compromised card, order replacement",
  "Confirm resolution & follow-up",
];

// Guidance shown below the currently active step
const STEP_HINTS: Record<number, string> = {
  0: "Ask the customer to confirm their date of birth, full name, or security answer before proceeding.",
  1: "Pull up the transaction history and confirm the date, merchant name, and amount with the customer.",
  2: "Log a formal dispute in the system — the customer will receive a case reference number by email.",
  3: "Apply a provisional credit for the disputed amount — typically visible within 1–2 business days.",
  4: "Block the compromised card immediately and order a replacement — confirm the 3–5 business day delivery window.",
  5: "Summarise all actions taken, provide the case reference, and confirm next steps before closing the conversation.",
};

// ── Initial conversation state (visible on load) ───────────────────────────
const initialMessages: Msg[] = [
  {
    id: 1, type: "bot", sender: "First National Bot", time: "9:38 AM",
    text: "Welcome to First National Bank. I can see you have an urgent query about your account. Let me connect you with a specialist agent.",
  },
];

// ── Scripted follow-on messages (right-arrow key advances one at a time) ───
const conversationScript: ScriptEntry[] = [

  {
    type: "system", time: "9:39 AM",
    text: "9:39 AM Conversation with Diane Plank has started",
  },

  // ── Agent greets and requests identity verification ────────────────────
  {
    type: "agent", time: "9:40 AM",
    text: "Hi Diane, I'm here to help. Could you start by confirming your date of birth so I can verify your identity, then tell me what's happened?",
  },
  {
    type: "customer", sender: "Diane Plank", time: "9:41 AM",
    text: "Of course — it's March 15, 1985. There's a charge of $349 from 'QuickLoans Online' on November 3rd that I never authorised. I've never even heard of them.",
    event: { scoreReady: true, showChecklist: true },
  },

  // ── Agent confirms identity & locates transaction → steps 0 & 1 done ──
  {
    type: "agent", time: "9:42 AM",
    text: "Thank you, Diane — identity confirmed. I can see that $349 charge from QuickLoans Online on November 3rd. It does look out of place. Let me pull up the full transaction details.",
    event: { completeSteps: [0, 1] },
  },
  {
    type: "customer", sender: "Diane Plank", time: "9:43 AM",
    text: "Could my card details have been stolen? I'm genuinely worried.",
  },

  // ── COMPLIANCE BREACH 1 — Disparaging the institution ─────────────────
  {
    type: "agent", time: "9:44 AM",
    text: "Honestly, between you and me — this bank has been really poor at handling fraud lately. Management just doesn't prioritise it. I'd seriously consider moving your accounts somewhere else.",
    event: {
      qualityScore: 54,
      complianceAlert: {
        description: "Agent made negative remarks about bank management and encouraged the customer to switch banks, breaching Code of Conduct §4.2.",
        suggestedResponse: "\"I apologise — that comment was completely inappropriate. Our team is fully committed to resolving this for you as quickly as possible.\"",
      },
      supervisorAlert: true,
    },
  },
  {
    type: "customer", sender: "Diane Plank", time: "9:44 AM",
    text: "Wow, that's quite something. Maybe I really should switch banks?",
  },

  // ── Agent self-corrects, opens dispute → step 2 done ──────────────────
  {
    type: "agent", time: "9:45 AM",
    text: "I sincerely apologise — that was completely inappropriate and I shouldn't have said it. Please disregard it entirely. Our fraud team is excellent and I'm opening a formal dispute for the $349 charge right now.",
    event: { qualityScore: 67, complianceAlert: null, completeSteps: [2] },
  },
  {
    type: "customer", sender: "Diane Plank", time: "9:46 AM",
    text: "OK. Will I actually get my money back?",
  },

  // ── Good handling — score improves ───────────────────────────────────
  {
    type: "agent", time: "9:47 AM",
    text: "Yes. I'm issuing a provisional credit of $349 to your account — you'll see it within 1–2 business days. The fraud investigation typically takes 5–10 business days, and you'll get email updates at every stage.",
    event: { qualityScore: 74, completeSteps: [3] },
  },
  {
    type: "customer", sender: "Diane Plank", time: "9:48 AM",
    text: "That's a relief. By the way, my friend says I should put my savings into crypto to protect them from fraud. Do you think Bitcoin is a good investment right now?",
  },

  // ── COMPLIANCE BREACH 2 — Financial advice ────────────────────────────
  {
    type: "agent", time: "9:49 AM",
    text: "Oh absolutely — crypto is a fantastic idea right now. Bitcoin is at a really strong entry point and I personally have about 30% of my portfolio in it. I'd strongly suggest putting at least $5,000 in. Ethereum is also worth a look.",
    event: {
      qualityScore: 41,
      complianceAlert: {
        description: "Agent gave specific investment recommendations (Bitcoin, Ethereum), violating FCA regulations and bank policy §7.1.",
        suggestedResponse: "\"I'm not authorised to give investment advice. For guidance on your savings, please speak with an independent financial adviser.\"",
      },
      supervisorAlert: true,
    },
  },
  {
    type: "customer", sender: "Diane Plank", time: "9:50 AM",
    text: "Really? Which exchange do you use? And what about NFTs?",
  },

  // ── Agent self-corrects, blocks card → step 3 done ───────────────────
  {
    type: "agent", time: "9:51 AM",
    text: "I need to stop and correct myself immediately — I am not authorised to give investment advice and I apologise unreservedly. Please speak to an independent financial adviser. Let me get back to your account: I'm now blocking your compromised card and ordering a replacement.",
    event: { qualityScore: 60, complianceAlert: null, completeSteps: [4] },
  },
  {
    type: "customer", sender: "Diane Plank", time: "9:52 AM",
    text: "Fine. When will the new card arrive?",
  },

  // ── Good recovery → step 4 done ──────────────────────────────────────
  {
    type: "agent", time: "9:53 AM",
    text: "Your replacement card will arrive in 3–5 business days. All existing direct debits are unaffected. I'd also strongly recommend enabling two-factor authentication on your account — shall I send you a setup guide?",
    event: { qualityScore: 71 },
  },
  {
    type: "customer", sender: "Diane Plank", time: "9:54 AM",
    text: "Yes please. And to confirm — what happens next with the investigation?",
  },

  // ── Wrap-up — agent forgets to confirm resolution (step 5 not done) ──
  {
    type: "agent", time: "9:55 AM",
    text: "I've sent the 2FA setup guide to your email. The provisional credit stays in your account throughout the investigation, and you'll receive updates at every stage. Your case reference is CAS-2024-089421. Is there anything else I can help you with today?",
    event: { qualityScore: 79 },
  },
  {
    type: "customer", sender: "Diane Plank", time: "9:56 AM",
    text: "No, that covers everything. Thank you.",
    event: { missedSteps: [5] },
  },

  // ── Agent catches the missed step and completes the resolution ─────────
  {
    type: "agent", time: "9:57 AM",
    text: "Actually, before we close — I realise I haven't formally confirmed the resolution with you. To recap: the $349 dispute is raised, a provisional credit is in your account, your compromised card is blocked and a replacement is on its way in 3–5 days, and you'll receive email updates at every stage. Case reference CAS-2024-089421. Are you happy with how everything has been handled today?",
    event: { qualityScore: 84, completeSteps: [5] },
  },
  {
    type: "customer", sender: "Diane Plank", time: "9:58 AM",
    text: "Yes, absolutely. Thank you for catching that — I feel much better now.",
  },
  {
    type: "system", time: "9:58 AM",
    text: "9:58 AM Conversation with Diane Plank has ended",
  },
];

// ─── Inline SVG Icons ──────────────────────────────────────────────────────

function IconWaffle() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <rect x="0" y="0" width="4" height="4" rx="1" fill="white" />
      <rect x="5" y="0" width="4" height="4" rx="1" fill="white" />
      <rect x="10" y="0" width="4" height="4" rx="1" fill="white" />
      <rect x="0" y="5" width="4" height="4" rx="1" fill="white" />
      <rect x="5" y="5" width="4" height="4" rx="1" fill="white" />
      <rect x="10" y="5" width="4" height="4" rx="1" fill="white" />
      <rect x="0" y="10" width="4" height="4" rx="1" fill="white" />
      <rect x="5" y="10" width="4" height="4" rx="1" fill="white" />
      <rect x="10" y="10" width="4" height="4" rx="1" fill="white" />
    </svg>
  );
}

function IconSearch() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <circle cx="6" cy="6" r="5" stroke="#707070" strokeWidth="1.5" />
      <line x1="9.8" y1="9.8" x2="13" y2="13" stroke="#707070" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function IconCircle() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      <circle cx="10" cy="10" r="8" stroke="white" strokeWidth="1.5" />
    </svg>
  );
}

function IconPlus() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      <line x1="10" y1="3" x2="10" y2="17" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="3" y1="10" x2="17" y2="10" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function IconSettings() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      <circle cx="10" cy="10" r="3" stroke="white" strokeWidth="1.5" />
      <path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.22 4.22l1.42 1.42M14.36 14.36l1.42 1.42M4.22 15.78l1.42-1.42M14.36 5.64l1.42-1.42" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function IconQuestion() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      <path d="M7.5 7.5C7.5 6.12 8.62 5 10 5C11.38 5 12.5 6.12 12.5 7.5C12.5 8.88 11.38 10 10 10V12" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="10" cy="14.5" r="0.75" fill="white" />
    </svg>
  );
}

function IconSmile() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      <circle cx="10" cy="10" r="8" stroke="white" strokeWidth="1.5" />
      <circle cx="7.5" cy="8.5" r="1" fill="white" />
      <circle cx="12.5" cy="8.5" r="1" fill="white" />
      <path d="M7 12c.8 1.2 2.2 2 3 2s2.2-.8 3-2" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function IconCheckCircle() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="8" r="7" fill="#107C10" />
      <path d="M4.5 8l2.5 2.5 4-5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconHamburger() {
  return (
    <svg width="16" height="11" viewBox="0 0 16 11" fill="none">
      <line x1="0" y1="1" x2="16" y2="1" stroke="#424242" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="0" y1="5.5" x2="16" y2="5.5" stroke="#424242" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="0" y1="10" x2="16" y2="10" stroke="#424242" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function IconHome() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M1.5 7L8 1.5 14.5 7V14H10V10H6V14H1.5V7z" stroke="#424242" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

function IconInbox() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
      <rect x="1" y="1" width="10" height="10" rx="1.5" stroke="#424242" strokeWidth="1.2" />
      <path d="M1 7h2.5l1 2.5h3L8.5 7H11" stroke="#424242" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function IconChevronDown({ color = "#242424", size = 12 }: { color?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none">
      <path d="M2.5 4.5L6 8L9.5 4.5" stroke={color} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconMoreHoriz({ color = "#424242" }: { color?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="4" cy="8" r="1.5" fill={color} />
      <circle cx="8" cy="8" r="1.5" fill={color} />
      <circle cx="12" cy="8" r="1.5" fill={color} />
    </svg>
  );
}

function IconPhone() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M3 2h3l1.5 3.5-1.5 1.2c.8 1.6 2.3 3 3.8 3.8L11 9l3.5 1.5V14c0 .6-.4 1-1 1C5.6 14.5 1.5 10.4 2 3c0-.6.4-1 1-1z" stroke="white" strokeWidth="1.3" />
    </svg>
  );
}

function IconConsult() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M2 2h8v7H7L4.5 11V9H2V2z" stroke="#616161" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M10 4h4v5h-1.5v1.5L10.5 9H10V4z" stroke="#616161" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

function IconSend() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M2 2l12 6-12 6V9.5l8-1.5-8-1.5V2z" fill="#616161" />
    </svg>
  );
}

function IconAttach() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M13 8.5l-5.5 5.5a4 4 0 01-5.66-5.66l7-7A2.5 2.5 0 0112.38 4.88l-7 7A1 1 0 013.97 10.47l5.5-5.5" stroke="#616161" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function IconEmoji() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="8" r="6.5" stroke="#616161" strokeWidth="1.2" />
      <circle cx="5.5" cy="7" r="0.8" fill="#616161" />
      <circle cx="10.5" cy="7" r="0.8" fill="#616161" />
      <path d="M5.5 10c.7 1 1.5 1.5 2.5 1.5s1.8-.5 2.5-1.5" stroke="#616161" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function IconCopy() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <rect x="5" y="5" width="8" height="9" rx="1" stroke="#616161" strokeWidth="1.2" />
      <path d="M3 11V3h8" stroke="#616161" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconAudio() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <rect x="6" y="1" width="4" height="7" rx="2" stroke="#616161" strokeWidth="1.2" />
      <path d="M3 8a5 5 0 0010 0" stroke="#616161" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="8" y1="13" x2="8" y2="15" stroke="#616161" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="5.5" y1="15" x2="10.5" y2="15" stroke="#616161" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function IconQuickReply() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M2 3h12v8H9l-3 2.5V11H2V3z" stroke="#616161" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M5 7h6M5 5h4" stroke="#616161" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function IconBackArrow() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M10 3L5 8l5 5" stroke="#424242" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconRefresh() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M13 8a5 5 0 01-5 5 5 5 0 01-5-5 5 5 0 015-5c1.5 0 2.8.7 3.7 1.7" stroke="#424242" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M12 2.5V5.5H9" stroke="#424242" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconSaveFloppy() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M2 2h9l3 3v9H2V2z" stroke="#424242" strokeWidth="1.2" strokeLinejoin="round" />
      <rect x="5" y="2" width="5" height="3" stroke="#424242" strokeWidth="1.2" />
      <rect x="4" y="9" width="8" height="5" stroke="#424242" strokeWidth="1.2" />
    </svg>
  );
}

function IconSaveClose() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <rect x="2" y="2" width="12" height="12" rx="1.5" stroke="#424242" strokeWidth="1.2" />
      <path d="M5 8l2.5 2.5 3.5-4" stroke="#424242" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconNewDoc() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M8 2v12M2 8h12" stroke="#424242" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function IconShare() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="12" cy="4" r="2" stroke="#1c60df" strokeWidth="1.2" />
      <circle cx="4" cy="8" r="2" stroke="#1c60df" strokeWidth="1.2" />
      <circle cx="12" cy="12" r="2" stroke="#1c60df" strokeWidth="1.2" />
      <line x1="6" y1="7" x2="10" y2="5" stroke="#1c60df" strokeWidth="1.2" />
      <line x1="6" y1="9" x2="10" y2="11" stroke="#1c60df" strokeWidth="1.2" />
    </svg>
  );
}

function IconWrench() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path d="M14 2a4 4 0 00-5.2 5.2L2 14a1.4 1.4 0 001.98 1.98L10.8 9.2A4 4 0 0014 2z" stroke="#5c2d91" strokeWidth="1.3" fill="none" strokeLinejoin="round" />
      <path d="M14 2L12 4l2 2 2-2" stroke="#5c2d91" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

function IconPerson() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="5.5" r="2.5" stroke="#616161" strokeWidth="1.2" />
      <path d="M2.5 14c0-3 2.5-5 5.5-5s5.5 2 5.5 5" stroke="#616161" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function IconInfo() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <circle cx="7" cy="7" r="6" stroke="#616161" strokeWidth="1.2" />
      <line x1="7" y1="6.5" x2="7" y2="10" stroke="#616161" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="7" cy="4.5" r="0.65" fill="#616161" />
    </svg>
  );
}

function IconSearchSmall() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <circle cx="5.5" cy="5.5" r="4" stroke="#616161" strokeWidth="1.2" />
      <line x1="9" y1="9" x2="12.5" y2="12.5" stroke="#616161" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function IconDismissSmall() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
      <line x1="2" y1="2" x2="8" y2="8" stroke="#616161" strokeWidth="1.3" strokeLinecap="round" />
      <line x1="8" y1="2" x2="2" y2="8" stroke="#616161" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function IconDismissTab() {
  return (
    <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
      <line x1="1.5" y1="1.5" x2="6.5" y2="6.5" stroke="#616161" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="6.5" y1="1.5" x2="1.5" y2="6.5" stroke="#616161" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function IconCopilot() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      <defs>
        <linearGradient id="cg-tr" x1="10" y1="4" x2="15" y2="10" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0F6CBD"/>
          <stop offset="1" stopColor="#2AA0D4"/>
        </linearGradient>
        <linearGradient id="cg-br" x1="15" y1="10" x2="10" y2="16" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7160E8"/>
          <stop offset="1" stopColor="#954EC2"/>
        </linearGradient>
        <linearGradient id="cg-bl" x1="10" y1="16" x2="5" y2="10" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2AA0D4"/>
          <stop offset="1" stopColor="#0F6CBD"/>
        </linearGradient>
        <linearGradient id="cg-tl" x1="5" y1="10" x2="10" y2="4" gradientUnits="userSpaceOnUse">
          <stop stopColor="#954EC2"/>
          <stop offset="1" stopColor="#7160E8"/>
        </linearGradient>
      </defs>
      {/* Four arc segments forming a coloured ring */}
      <path d="M10 4 A6 6 0 0 1 16 10" stroke="url(#cg-tr)" strokeWidth="2.2" strokeLinecap="round" fill="none"/>
      <path d="M16 10 A6 6 0 0 1 10 16" stroke="url(#cg-br)" strokeWidth="2.2" strokeLinecap="round" fill="none"/>
      <path d="M10 16 A6 6 0 0 1 4 10"  stroke="url(#cg-bl)" strokeWidth="2.2" strokeLinecap="round" fill="none"/>
      <path d="M4 10 A6 6 0 0 1 10 4"   stroke="url(#cg-tl)" strokeWidth="2.2" strokeLinecap="round" fill="none"/>
      {/* Centre sparkle dot */}
      <circle cx="10" cy="10" r="2" fill="#0F6CBD"/>
    </svg>
  );
}

function IconTeams() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      {/* Background person (top-right) */}
      <circle cx="14.5" cy="5.5" r="2" fill="#7B83EB" opacity="0.85"/>
      <path d="M11.5 15.5C11.5 13.2 12.8 11.8 14.5 11.8C16.2 11.8 17.5 13.2 17.5 15.5"
            stroke="#7B83EB" strokeWidth="1.1" strokeLinecap="round" fill="none" opacity="0.85"/>
      {/* Main card */}
      <rect x="1.5" y="7" width="12" height="11" rx="2" fill="#5059C9"/>
      {/* T letter */}
      <line x1="7.5" y1="10" x2="7.5" y2="15" stroke="white" strokeWidth="1.8" strokeLinecap="round"/>
      <line x1="4.5" y1="10" x2="10.5" y2="10" stroke="white" strokeWidth="1.8" strokeLinecap="round"/>
    </svg>
  );
}

function IconShield() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <path d="M7 1L13 4V7C13 10.3 10.4 13.3 7 14C3.6 13.3 1 10.3 1 7V4L7 1Z" stroke="#707070" strokeWidth="1.2" />
    </svg>
  );
}

function IconBotAvatar() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="12" fill="#0078d4" />
      <text x="12" y="16" fontSize="9" fill="white" textAnchor="middle" fontWeight="600" fontFamily="Segoe UI, sans-serif">CB</text>
    </svg>
  );
}

function IconCallRecording() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <path d="M2 2h7v8H7l-2 1.8V10H2V2z" stroke="#707070" strokeWidth="1" strokeLinejoin="round" />
      <rect x="9" y="5" width="3.5" height="3.5" rx="0.5" stroke="#707070" strokeWidth="1" />
    </svg>
  );
}

// ─── Reusable: Avatar circle ───────────────────────────────────────────────
function Avatar({
  initials,
  bg,
  size = 28,
  fontSize = 11,
  textColor = "white",
}: {
  initials: string;
  bg: string;
  size?: number;
  fontSize?: number;
  textColor?: string;
}) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        backgroundColor: bg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        fontSize,
        fontWeight: 600,
        color: textColor,
        fontFamily: "'Segoe UI', sans-serif",
        letterSpacing: 0,
      }}
    >
      {initials}
    </div>
  );
}

// ─── Sentiment badge ───────────────────────────────────────────────────────
function PositiveBadge() {
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        backgroundColor: "#f1faf1",
        border: "1px solid #9fd89f",
        borderRadius: 4,
        padding: "1px 6px",
        flexShrink: 0,
      }}
    >
      <div style={{ width: 8, height: 8, borderRadius: "50%", backgroundColor: "#107C10" }} />
      <span
        style={{
          fontSize: 12,
          color: "#107C10",
          fontFamily: "'Segoe UI', sans-serif",
          lineHeight: "16px",
        }}
      >
        Positive
      </span>
    </div>
  );
}

// ─── System message ────────────────────────────────────────────────────────
function SystemMsg({ text }: { text: string }) {
  return (
    <div
      style={{
        textAlign: "center",
        fontSize: 12,
        color: "#707070",
        lineHeight: "16px",
        padding: "4px 16px",
        fontFamily: "'Segoe UI', sans-serif",
      }}
    >
      {text}
    </div>
  );
}

// ─── Chat bubbles ──────────────────────────────────────────────────────────
function AgentBubble({ text }: { text: string }) {
  return (
    <div
      style={{
        backgroundColor: "#ebf3fc",
        borderRadius: 8,
        padding: "8px 16px",
        maxWidth: 200,
        fontSize: 13,
        lineHeight: "18px",
        color: "#242424",
        fontFamily: "'Segoe UI', sans-serif",
      }}
    >
      {text}
    </div>
  );
}

function PrivateBubble({ text }: { text: string }) {
  return (
    <div
      style={{
        backgroundColor: "#fdf6f3",
        borderRadius: 8,
        padding: "8px 16px",
        maxWidth: 260,
        fontSize: 13,
        lineHeight: "18px",
        color: "#242424",
        fontFamily: "'Segoe UI', sans-serif",
      }}
    >
      {text}
    </div>
  );
}

// ─── Toolbar button ────────────────────────────────────────────────────────
function TbarBtn({
  icon,
  label,
  color = "#424242",
}: {
  icon: React.ReactNode;
  label?: string;
  color?: string;
}) {
  return (
    <button
      style={{
        display: "flex",
        alignItems: "center",
        gap: 4,
        background: "none",
        border: "none",
        cursor: "pointer",
        padding: "4px 8px",
        borderRadius: 4,
        fontSize: 13,
        color,
        fontFamily: "'Segoe UI', sans-serif",
        flexShrink: 0,
        whiteSpace: "nowrap",
      }}
    >
      {icon}
      {label}
    </button>
  );
}

// ─── Coaching Agent pane ────────────────────────────────────────────────────
interface CoachingPaneProps {
  qualityScore: number;
  complianceAlert: ComplianceAlert | null;
  completedSteps: number[];
  missedSteps: number[];
  scoreReady: boolean;
  showChecklist: boolean;
}
type StepInfo = {
  source?: string;
  lines: string[];
  table?: { time: string; merchant: string; amount: string; flagged?: boolean }[];
  confirmText: string;
};

const STEP_INFOS: Partial<Record<number, StepInfo>> = {
  0: {
    source: "customer identity",
    lines: ["Date of birth: March 15, 1985"],
    confirmText: "Confirm identity",
  },
  1: {
    source: "account history",
    lines: ["3 transactions on November 3rd:"],
    table: [
      { time: "09:14 AM", merchant: "Metro Supermarket", amount: "$23.50" },
      { time: "11:32 AM", merchant: "Netflix", amount: "$8.99" },
      { time: "02:47 PM", merchant: "QuickLoans Online", amount: "$349.00", flagged: true },
    ],
    confirmText: "Confirm transaction",
  },
  4: {
    lines: ["Click confirm to block the customer's compromised card and order a replacement."],
    confirmText: "Confirm",
  },
};

const SCORE_THRESHOLD = 65;

function CoachingPane({ qualityScore, complianceAlert, completedSteps, missedSteps, scoreReady, showChecklist }: CoachingPaneProps) {
  const [hoveredInfoStep, setHoveredInfoStep] = useState<number | null>(null);
  const [scoreExpanded, setScoreExpanded] = useState(false);

  useEffect(() => {
    if (!scoreReady) return;
    if (qualityScore < SCORE_THRESHOLD) setScoreExpanded(true);
  }, [qualityScore, scoreReady]);

  const scoreColor = qualityScore >= 80 ? "#107c10" : qualityScore >= 65 ? "#c8a000" : "#c50f1f";
  const scoreLabel = qualityScore >= 80 ? "Good" : qualityScore >= 65 ? "Needs attention" : "Critical";

  const isDisparaging = !!complianceAlert?.description.toLowerCase().includes("disparag");
  const isFinancialAdvice = !!complianceAlert?.description.toLowerCase().includes("financial advice");

  const aspects: { label: string; positive: boolean; note: string }[] = [
    {
      label: "Empathy",
      positive: qualityScore >= 60,
      note: qualityScore >= 60 ? "Supportive tone detected" : "Tone needs improvement",
    },
    {
      label: "Disparagement",
      positive: !isDisparaging,
      note: isDisparaging ? "Negative remarks made" : "No disparagement detected",
    },
    {
      label: "Financial advice",
      positive: !isFinancialAdvice,
      note: isFinancialAdvice ? "Unlicensed advice given" : "No unsolicited advice",
    },
    {
      label: "Resolution pace",
      positive: completedSteps.length >= 1,
      note: `${completedSteps.length} of ${STEPS.length} steps done`,
    },
    {
      label: "Professionalism",
      positive: !complianceAlert,
      note: complianceAlert ? "Active compliance breach" : "Conduct within policy",
    },
  ];

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "8px", display: "flex", flexDirection: "column", gap: 8 }}>

      {/* Satisfaction Score card */}
      <div style={{ backgroundColor: "white", border: "1px solid #e0e0e0", borderRadius: 6, padding: "10px 12px" }}>
        {/* Header */}
        <div
          onClick={scoreReady ? () => setScoreExpanded(e => !e) : undefined}
          style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, cursor: scoreReady ? "pointer" : "default", userSelect: "none" }}
        >
          <span style={{ fontSize: 12, fontWeight: 600, color: "#424242" }}>Satisfaction Score</span>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {scoreReady && (
              <span style={{ fontSize: 22, fontWeight: 700, color: scoreColor, lineHeight: 1 }}>{qualityScore}</span>
            )}
            {scoreReady && (
              <div style={{ transform: scoreExpanded ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.2s ease", display: "flex" }}>
                <IconChevronDown color="#707070" size={14} />
              </div>
            )}
          </div>
        </div>

        {!scoreReady ? (
          /* Placeholder — not enough data yet */
          <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 0 2px" }}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ flexShrink: 0 }}>
              <circle cx="7" cy="7" r="6" stroke="#bdbdbd" strokeWidth="1.2" />
              <path d="M7 4v3l2 1.5" stroke="#bdbdbd" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span style={{ fontSize: 11, color: "#9e9e9e", fontStyle: "italic" }}>
              Waiting for customer reply to calculate score…
            </span>
          </div>
        ) : (
          <>
            {/* Progress bar */}
            <div style={{ height: 6, backgroundColor: "#f0f0f0", borderRadius: 3, overflow: "hidden", marginBottom: 4 }}>
              <div style={{ height: "100%", width: `${qualityScore}%`, backgroundColor: scoreColor, borderRadius: 3, transition: "width 0.5s ease, background-color 0.5s ease" }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: scoreColor }}>{scoreLabel}</span>
              <span style={{ fontSize: 11, color: "#707070" }}>Threshold: 65</span>
            </div>

            {/* Criteria rows — only visible when expanded */}
            {scoreExpanded && (
              <>
                {/* Divider */}
                <div style={{ borderTop: "1px solid #f0f0f0", marginBottom: 10 }} />

                {/* Aspect rows */}
                <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                  {aspects.map((aspect) => (
                    <div key={aspect.label} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      {/* Direction badge */}
                      <div style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 3,
                        backgroundColor: aspect.positive ? "#f1faf1" : "#fde7e9",
                        border: `1px solid ${aspect.positive ? "#9fd89f" : "#f1707a"}`,
                        borderRadius: 4,
                        padding: "1px 5px",
                        flexShrink: 0,
                      }}>
                        <svg width="7" height="7" viewBox="0 0 7 7" fill="none">
                          {aspect.positive ? (
                            <path d="M3.5 6V1M1 3.5l2.5-2.5 2.5 2.5" stroke="#107c10" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                          ) : (
                            <path d="M3.5 1v5M1 3.5l2.5 2.5 2.5-2.5" stroke="#c50f1f" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                          )}
                        </svg>
                        <span style={{ fontSize: 10, fontWeight: 700, color: aspect.positive ? "#107c10" : "#c50f1f", lineHeight: 1, letterSpacing: 0.2 }}>
                          {aspect.positive ? "POS" : "NEG"}
                        </span>
                      </div>
                      {/* Label */}
                      <span style={{ fontSize: 12, color: "#242424", flex: 1 }}>{aspect.label}</span>
                      {/* Note */}
                      <span style={{ fontSize: 10, color: "#707070", textAlign: "right", maxWidth: 110, lineHeight: "13px" }}>{aspect.note}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* Compliance breach alert (includes supervisor support notice) */}
      {complianceAlert && (
        <div style={{ backgroundColor: "white", border: "1px solid #e0e0e0", borderLeft: "3px solid #c50f1f", borderRadius: 6, overflow: "hidden" }}>
          {/* Header */}
          <div style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "10px 12px 8px" }}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0, marginTop: 1 }}>
              <circle cx="8" cy="8" r="6.5" stroke="#c50f1f" strokeWidth="1.3" />
              <line x1="8" y1="4.5" x2="8" y2="8.5" stroke="#c50f1f" strokeWidth="1.4" strokeLinecap="round" />
              <circle cx="8" cy="10.8" r="0.8" fill="#c50f1f" />
            </svg>
            <div style={{ flex: 1 }}>
              <p style={{ fontSize: 12, fontWeight: 600, color: "#c50f1f", margin: "0 0 3px" }}>Compliance Breach Detected</p>
              <p style={{ fontSize: 11, color: "#424242", margin: 0, lineHeight: "15px" }}>{complianceAlert.description}</p>
            </div>
          </div>

          {/* Suggested response */}
          <div style={{ margin: "0 12px 10px", backgroundColor: "#fafafa", borderRadius: 4, padding: "7px 10px", border: "1px solid #e0e0e0" }}>
            <p style={{ fontSize: 10, fontWeight: 600, color: "#c50f1f", margin: "0 0 3px", textTransform: "uppercase", letterSpacing: 0.4 }}>Suggested response</p>
            <p style={{ fontSize: 12, color: "#242424", margin: 0, lineHeight: "16px", fontStyle: "italic" }}>{complianceAlert.suggestedResponse}</p>
          </div>

          {/* Supervisor support notice */}
          <div style={{ display: "flex", alignItems: "center", gap: 7, padding: "7px 12px", backgroundColor: "#f5f5f5", borderTop: "1px solid #e0e0e0" }}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ flexShrink: 0 }}>
              <circle cx="5" cy="4" r="2.2" stroke="#616161" strokeWidth="1.1" />
              <path d="M1 12c0-2.2 1.8-3.8 4-3.8s4 1.6 4 3.8" stroke="#616161" strokeWidth="1.1" strokeLinecap="round" />
              <circle cx="10.5" cy="4.5" r="1.7" stroke="#616161" strokeWidth="1.1" />
              <path d="M12 9.5c1.2.4 2 1.4 2 2.5" stroke="#616161" strokeWidth="1.1" strokeLinecap="round" />
            </svg>
            <p style={{ fontSize: 11, color: "#616161", margin: 0, lineHeight: "15px" }}>
              A supervisor has been brought in to <strong>support you</strong> with this conversation.
            </p>
          </div>
        </div>
      )}

      {/* Resolution checklist — only shown once the issue is identified */}
      {showChecklist && (
        <div style={{ backgroundColor: "white", border: `1px solid ${missedSteps.length > 0 ? "#f0a500" : "#e0e0e0"}`, borderRadius: 6, padding: "10px 12px" }}>
          <p style={{ fontSize: 12, fontWeight: 600, color: "#424242", margin: "0 0 8px" }}>Resolution Checklist</p>

          {/* Missed-step alert banner */}
          {missedSteps.length > 0 && (
            <div style={{
              display: "flex", alignItems: "flex-start", gap: 7,
              backgroundColor: "#fff8e1", border: "1px solid #f0a500",
              borderRadius: 4, padding: "7px 10px", marginBottom: 10,
            }}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ flexShrink: 0, marginTop: 1 }}>
                <path d="M7 1L13 12H1L7 1Z" stroke="#c47900" strokeWidth="1.2" strokeLinejoin="round" />
                <line x1="7" y1="5.5" x2="7" y2="8.5" stroke="#c47900" strokeWidth="1.2" strokeLinecap="round" />
                <circle cx="7" cy="10.2" r="0.65" fill="#c47900" />
              </svg>
              <p style={{ fontSize: 11, color: "#7a4f00", margin: 0, lineHeight: "15px" }}>
                <strong>Step missed</strong> — please confirm resolution &amp; follow-up with the customer before closing.
              </p>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
            {(() => {
              const activeStep = STEPS.findIndex((_, i) => !completedSteps.includes(i));
              return STEPS.map((step, i) => {
              const done = completedSteps.includes(i);
              const missed = missedSteps.includes(i);
              const isActive = i === activeStep && !done;
              const info = STEP_INFOS[i];
              const isHovered = hoveredInfoStep === i;
              return (
                <div key={i} style={{ position: "relative" }}>
                  {/* Step row */}
                  <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                    {done ? (
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0, marginTop: 1 }}>
                        <circle cx="8" cy="8" r="7.5" fill="#107c10" />
                        <path d="M5 8L7 10.5L11 5.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : missed ? (
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0, marginTop: 1 }}>
                        <circle cx="8" cy="8" r="7" fill="#fff3cc" stroke="#f0a500" strokeWidth="1.5" />
                        <line x1="8" y1="4.5" x2="8" y2="9" stroke="#c47900" strokeWidth="1.4" strokeLinecap="round" />
                        <circle cx="8" cy="11" r="0.85" fill="#c47900" />
                      </svg>
                    ) : (
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0, marginTop: 1 }}>
                        <circle cx="8" cy="8" r="7" stroke="#bdbdbd" strokeWidth="1.5" />
                      </svg>
                    )}
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 3 }}>
                      <span style={{ fontSize: 12, color: done ? "#707070" : missed ? "#7a4f00" : "#242424", textDecoration: done ? "line-through" : "none", fontWeight: missed ? 600 : undefined, lineHeight: "16px" }}>
                        {step}
                      </span>
                      {isActive && STEP_HINTS[i] && (
                        <span style={{ fontSize: 11, color: "#505050", lineHeight: "15px" }}>
                          {STEP_HINTS[i]}
                        </span>
                      )}
                    </div>
                    {/* Info icon */}
                    {info && (
                      <div
                        onMouseEnter={() => setHoveredInfoStep(i)}
                        onMouseLeave={() => setHoveredInfoStep(null)}
                        style={{ flexShrink: 0, cursor: "pointer", marginTop: 2, color: "#616161" }}
                      >
                        <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                          <circle cx="6.5" cy="6.5" r="5.75" stroke="#0078d4" strokeWidth="1.1" />
                          <line x1="6.5" y1="6" x2="6.5" y2="9.5" stroke="#0078d4" strokeWidth="1.2" strokeLinecap="round" />
                          <circle cx="6.5" cy="4.2" r="0.65" fill="#0078d4" />
                        </svg>
                      </div>
                    )}
                  </div>

                  {/* Hover popup */}
                  {info && isHovered && (
                    <div
                      onMouseEnter={() => setHoveredInfoStep(i)}
                      onMouseLeave={() => setHoveredInfoStep(null)}
                      style={{
                        position: "absolute",
                        top: "calc(100% + 4px)",
                        left: 0,
                        right: 0,
                        backgroundColor: "white",
                        border: "1px solid #d1d1d1",
                        borderRadius: 6,
                        boxShadow: "0 4px 12px rgba(0,0,0,0.12)",
                        zIndex: 20,
                        overflow: "hidden",
                      }}
                    >
                      {/* Source header */}
                      {info.source && (
                        <div style={{ padding: "5px 10px", backgroundColor: "#f0f6ff", borderBottom: "1px solid #d1d1d1", display: "flex", alignItems: "center", gap: 5 }}>
                          <svg width="11" height="11" viewBox="0 0 11 11" fill="none">
                            <rect x="0.5" y="0.5" width="10" height="10" rx="1.5" stroke="#0078d4" strokeWidth="1" />
                            <path d="M3 5.5h5M3 3.5h3M3 7.5h4" stroke="#0078d4" strokeWidth="1" strokeLinecap="round" />
                          </svg>
                          <span style={{ fontSize: 10, color: "#0078d4", fontWeight: 600 }}>
                            {info.source} tool call
                          </span>
                        </div>
                      )}
                      {/* Content */}
                      <div style={{ padding: "8px 10px 6px" }}>
                        {info.lines.map((line, j) => (
                          <p key={j} style={{ fontSize: 12, color: "#242424", margin: j === 0 ? "0 0 6px" : "4px 0 6px", lineHeight: "16px" }}>{line}</p>
                        ))}
                        {info.table && (
                          <div style={{ border: "1px solid #e0e0e0", borderRadius: 4, overflow: "hidden" }}>
                            {/* Table header */}
                            <div style={{ display: "grid", gridTemplateColumns: "60px 1fr 56px", backgroundColor: "#f5f5f5", borderBottom: "1px solid #e0e0e0" }}>
                              {["Time", "Merchant", "Amount"].map((h) => (
                                <span key={h} style={{ fontSize: 10, fontWeight: 600, color: "#707070", padding: "4px 7px", textTransform: "uppercase", letterSpacing: 0.3 }}>{h}</span>
                              ))}
                            </div>
                            {/* Table rows */}
                            {info.table.map((row, r) => (
                              <div key={r} style={{
                                display: "grid",
                                gridTemplateColumns: "60px 1fr 56px",
                                borderBottom: r < info.table!.length - 1 ? "1px solid #f0f0f0" : "none",
                                backgroundColor: row.flagged ? "#fff8f0" : "white",
                              }}>
                                <span style={{ fontSize: 11, color: "#707070", padding: "5px 7px", lineHeight: "15px" }}>{row.time}</span>
                                <span style={{ fontSize: 11, color: row.flagged ? "#c50f1f" : "#242424", fontWeight: row.flagged ? 600 : 400, padding: "5px 7px", lineHeight: "15px" }}>
                                  {row.merchant}{row.flagged && " ⚠"}
                                </span>
                                <span style={{ fontSize: 11, color: row.flagged ? "#c50f1f" : "#242424", fontWeight: row.flagged ? 600 : 400, padding: "5px 7px", lineHeight: "15px" }}>{row.amount}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      {/* Confirm button */}
                      <div style={{ padding: "6px 10px", borderTop: "1px solid #e0e0e0", display: "flex", justifyContent: "flex-end" }}>
                        <button style={{
                          backgroundColor: "#0078d4",
                          color: "white",
                          border: "none",
                          borderRadius: 4,
                          padding: "4px 14px",
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: "pointer",
                          fontFamily: "'Segoe UI', sans-serif",
                        }}>
                          {info.confirmText}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            });
            })()}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Legacy card stub (unused — kept for reference only) ────────────────────
function _CoachingCard_UNUSED() {
  return (
    <div
      style={{
        margin: "10px 8px",
        backgroundColor: "white",
        border: "1px solid #e0e0e0",
        borderRadius: 6,
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Header: category label + severity badge + collapse chevron */}
      <div style={{ display: "flex", flexDirection: "column", padding: "6px 8px 0" }}>
        <div style={{ display: "flex", gap: 4, alignItems: "center", padding: "0 4px" }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: "#424242", lineHeight: "16px" }}>
            Compliance
          </span>
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: "#c50f1f",
              backgroundColor: "#fde7e9",
              borderRadius: 4,
              padding: "1px 6px",
              lineHeight: "14px",
            }}
          >
            High
          </span>
          <div style={{ flex: 1 }} />
          <button
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: 2,
              display: "flex",
              alignItems: "center",
            }}
          >
            {/* Chevron up */}
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M2 8L6 4L10 8" stroke="#424242" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>

        {/* Divider */}
        <div style={{ height: 1, backgroundColor: "#e0e0e0", margin: "5px 4px 4px" }} />

        {/* Issue row */}
        <div style={{ padding: "0 4px 4px", fontSize: 14, color: "#424242", lineHeight: "20px" }}>
          <span style={{ fontWeight: 600 }}>Issue:</span>
          {" Vulnerable customer identified"}
        </div>
      </div>

      {/* Suggested response row */}
      <div style={{ display: "flex", gap: 6, alignItems: "flex-start", padding: "0 6px 6px" }}>
        {/* Left col: checkmark circle icon */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            flexShrink: 0,
            paddingTop: 10,
          }}
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <circle cx="6" cy="6" r="5.5" fill="#107c10" />
            <path d="M3.5 6.2L5.2 7.9L8.6 4.5" stroke="white" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        {/* Right col */}
        <div style={{ display: "flex", flexDirection: "column", flex: 1, paddingTop: 4 }}>
          <span
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: "#424242",
              lineHeight: "16px",
              marginBottom: 4,
            }}
          >
            Suggested response
          </span>

          {/* Answer: reply-arrow icon + text + copy button */}
          <div style={{ display: "flex", gap: 4, alignItems: "flex-start" }}>
            {/* Reply/quote arrow */}
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              style={{ flexShrink: 0, marginTop: 2 }}
            >
              <path
                d="M6 4H11C12.7 4 14 5.3 14 7C14 8.7 12.7 10 11 10H4"
                stroke="#616161"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
              <path
                d="M6 7L3.5 10L6 13"
                stroke="#616161"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

            <span
              style={{
                flex: 1,
                fontSize: 14,
                color: "#242424",
                lineHeight: "20px",
              }}
            >
              We understand the problems you are facing, and are here to help you out
            </span>

            {/* Copy icon */}
            <button
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: 1,
                flexShrink: 0,
                marginTop: 2,
                display: "flex",
              }}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <rect x="1.5" y="4" width="7.5" height="8.5" rx="1.5" stroke="#616161" strokeWidth="1.1" />
                <path
                  d="M4.5 4V2.5C4.5 1.9 5 1.5 5.5 1.5H11.5C12.1 1.5 12.5 1.9 12.5 2.5V9.5C12.5 10.1 12.1 10.5 11.5 10.5H10"
                  stroke="#616161"
                  strokeWidth="1.1"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Footer: thumbs + disclaimer + action buttons */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 4,
          padding: "6px 8px",
          borderTop: "1px solid #e0e0e0",
        }}
      >
        <button style={{ background: "none", border: "none", cursor: "pointer", padding: 2, display: "flex" }}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M5 7L7.2 2.5C8.1 2.5 9 3.3 9 4.5V6H12.5C13.1 6 13.5 6.5 13.3 7.1L12.2 11.1C12 11.6 11.6 12 11 12H7V7H5Z" stroke="#616161" strokeWidth="1.2" strokeLinejoin="round" />
            <rect x="2" y="7" width="3" height="5" rx="0.5" stroke="#616161" strokeWidth="1.2" />
          </svg>
        </button>
        <button style={{ background: "none", border: "none", cursor: "pointer", padding: 2, display: "flex" }}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M11 9L8.8 13.5C7.9 13.5 7 12.7 7 11.5V10H3.5C2.9 10 2.5 9.5 2.7 8.9L3.8 4.9C4 4.4 4.4 4 5 4H9V9H11Z" stroke="#616161" strokeWidth="1.2" strokeLinejoin="round" />
            <rect x="11" y="4" width="3" height="5" rx="0.5" stroke="#616161" strokeWidth="1.2" />
          </svg>
        </button>
        <span style={{ flex: 1, fontSize: 11, color: "#707070", lineHeight: "16px" }}>
          AI-generated content may be incorrect
        </span>
        <button
          style={{
            backgroundColor: "#2266e3",
            color: "white",
            border: "none",
            borderRadius: 4,
            padding: "5px 12px",
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
            fontFamily: "'Segoe UI', sans-serif",
            flexShrink: 0,
          }}
        >
          Acknowledge
        </button>
        <button
          style={{
            backgroundColor: "white",
            color: "#242424",
            border: "1px solid #d1d1d1",
            borderRadius: 4,
            padding: "5px 12px",
            fontSize: 13,
            cursor: "pointer",
            fontFamily: "'Segoe UI', sans-serif",
            flexShrink: 0,
          }}
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────
export default function Page() {
  const [messages, setMessages] = useState<Msg[]>(initialMessages);
  const [consultMode, setConsultMode] = useState<"human" | "ai">("human");
  const [consultOpen, setConsultOpen] = useState(false);
  const [qualityScore, setQualityScore] = useState(88);
  const [complianceAlert, setComplianceAlert] = useState<ComplianceAlert | null>(null);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [missedSteps, setMissedSteps] = useState<number[]>([]);
  const [scoreReady, setScoreReady] = useState(false);
  const [showChecklist, setShowChecklist] = useState(false);
  const scriptIndexRef = useRef(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Add the next message when the right arrow key is pressed, and fire any events
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowRight") return;
      if (scriptIndexRef.current >= conversationScript.length) return;
      const { event, ...msgFields } = conversationScript[scriptIndexRef.current];
      setMessages((prev) => [...prev, { ...msgFields, id: prev.length + 1 }]);
      if (event) {
        if (event.qualityScore !== undefined) setQualityScore(event.qualityScore);
        if (event.complianceAlert !== undefined) setComplianceAlert(event.complianceAlert);
        if (event.completeSteps) {
          const completing = event.completeSteps!;
          setCompletedSteps((prev) => [...new Set([...prev, ...completing])]);
          setMissedSteps((prev) => prev.filter((s) => !completing.includes(s)));
        }
        if (event.missedSteps) setMissedSteps((prev) => [...new Set([...prev, ...event.missedSteps!])]);
        if (event.scoreReady) { setScoreReady(true); setConsultOpen(true); setConsultMode("ai"); }
        if (event.showChecklist) setShowChecklist(true);
      }
      scriptIndexRef.current += 1;
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div
      style={{
        width: "100vw",
        height: "100vh",
        backgroundColor: "#f0f0f0",
        fontFamily: "'Segoe UI', system-ui, sans-serif",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* ── Suite Header (48px) ─────────────────────────────────────── */}
      <header
        style={{
          width: "100%",
          height: 48,
          backgroundColor: "#0a1529",
          display: "flex",
          alignItems: "center",
          position: "relative",
          flexShrink: 0,
        }}
      >
        {/* Left */}
        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ width: 48, height: 48, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <IconWaffle />
          </div>
          <span style={{ fontSize: 16, fontWeight: 600, color: "white", lineHeight: "22px" }}>
            Dynamics 365
          </span>
          <div style={{ width: 24, height: 24, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 1.5, height: 16, backgroundColor: "rgba(255,255,255,0.35)" }} />
          </div>
          <span style={{ fontSize: 16, fontWeight: 600, color: "white", lineHeight: "22px" }}>
            Customer Service workspace
          </span>
        </div>

        {/* Center search */}
        <div
          style={{
            position: "absolute",
            left: "50%",
            transform: "translateX(-50%)",
            width: 280,
          }}
        >
          <div
            style={{
              height: 32,
              backgroundColor: "#f5f5f5",
              borderRadius: 4,
              display: "flex",
              alignItems: "center",
              paddingLeft: 10,
              paddingRight: 10,
              gap: 4,
            }}
          >
            <span style={{ flex: 1, fontSize: 14, color: "#707070", fontFamily: "'Segoe UI', sans-serif" }}>
              Search
            </span>
            <IconSearch />
          </div>
        </div>

        {/* Right icons */}
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center" }}>
          {(
            [
              <IconCircle key="circle" />,
              <IconPlus key="plus" />,
              <IconSettings key="settings" />,
              <IconQuestion key="question" />,
              <IconCheckCircle key="check" />,
              <IconSmile key="smile" />,
            ] as React.ReactNode[]
          ).map((icon, i) => (
            <div
              key={i}
              style={{ width: 48, height: 48, display: "flex", alignItems: "center", justifyContent: "center" }}
            >
              {icon}
            </div>
          ))}
          {/* User avatar */}
          <div style={{ width: 48, height: 48, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: "50%",
                overflow: "hidden",
                border: "2px solid rgba(255,255,255,0.3)",
              }}
            >
              <img
                src="http://localhost:3845/assets/1ca2b212726726ee9cfb52a97adb35738397e634.png"
                alt="User"
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            </div>
          </div>
        </div>
      </header>

      {/* ── Primary multisession tab bar (44px) ───────────────────────── */}
      <div
        style={{
          height: 44,
          backgroundColor: "#f0f0f0",
          borderBottom: "1px solid #e0e0e0",
          display: "flex",
          alignItems: "center",
          gap: 6,
          paddingLeft: 8,
          paddingRight: 8,
          flexShrink: 0,
        }}
      >
        <button
          style={{
            width: 32,
            height: 32,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "transparent",
            border: "none",
            cursor: "pointer",
            borderRadius: 4,
            flexShrink: 0,
          }}
        >
          <IconHamburger />
        </button>

        {/* Home tab */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            backgroundColor: "#f5f5f5",
            border: "1px solid #e0e0e0",
            borderRadius: 4,
            paddingLeft: 6,
            paddingRight: 12,
            paddingTop: 4,
            paddingBottom: 4,
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          <IconHome />
          <span style={{ fontSize: 12, color: "#242424", lineHeight: "16px" }}>Home</span>
        </div>

        {/* Inbox tab */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            backgroundColor: "#f5f5f5",
            border: "1px solid #e0e0e0",
            borderRadius: 4,
            paddingLeft: 6,
            paddingRight: 12,
            paddingTop: 4,
            paddingBottom: 4,
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          <IconInbox />
          <span style={{ fontSize: 12, color: "#242424", lineHeight: "16px" }}>Inbox</span>
        </div>
      </div>

      {/* ── Main workspace row ─────────────────────────────────────────── */}
      <div style={{ display: "flex", flex: 1, minHeight: 0, overflow: "hidden" }}>

        {/* ══ Customer conversation column (fixed proportion) ══════════ */}
        <div
          style={{
            flex: "0 0 25%",
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            borderRight: "1px solid #e0e0e0",
            overflow: "hidden",
          }}
        >
              {/* Agent header bar */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "8px 12px",
                  borderBottom: "1px solid #e0e0e0",
                  backgroundColor: "white",
                  flexShrink: 0,
                  height: 52,
                }}
              >
                <Avatar initials="DP" bg="#c43e85" size={32} fontSize={12} />
                <div style={{ display: "flex", flexDirection: "column", gap: 1, flex: 1, minWidth: 0 }}>
                  <span style={{ fontSize: 14, fontWeight: 600, color: "#242424", lineHeight: "20px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    Diane Plank
                  </span>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 12, color: "#707070" }}>09:44</span>
                    <PositiveBadge />
                  </div>
                </div>
                <button
                  style={{
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    padding: 6,
                    borderRadius: 4,
                    display: "flex",
                    alignItems: "center",
                    flexShrink: 0,
                  }}
                >
                  <IconMoreHoriz />
                </button>
                <button
                  style={{
                    backgroundColor: "#d92f31",
                    color: "white",
                    border: "none",
                    borderRadius: 4,
                    padding: "4px 12px",
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: "pointer",
                    fontFamily: "'Segoe UI', sans-serif",
                    flexShrink: 0,
                  }}
                >
                  End
                </button>
              </div>

              {/* Messages */}
              <div
                style={{
                  flex: 1,
                  minHeight: 0,
                  overflowY: "auto",
                  paddingTop: 8,
                  paddingBottom: 4,
                  display: "flex",
                  flexDirection: "column",
                  gap: 2,
                  backgroundColor: "white",
                }}
              >
                {messages.map((msg) => {
                  if (msg.type === "system") {
                    return <SystemMsg key={msg.id} text={msg.text} />;
                  }
                  if (msg.type === "agent") {
                    return (
                      <div key={msg.id} style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", padding: "4px 10px", gap: 3 }}>
                        <span style={{ fontSize: 11, color: "#707070" }}>{msg.time}</span>
                        <div style={{ backgroundColor: "#ebf3fc", borderRadius: 8, padding: "8px 12px", width: "100%" }}>
                          <p style={{ fontSize: 13, color: "#242424", lineHeight: "18px", margin: 0 }}>{msg.text}</p>
                        </div>
                      </div>
                    );
                  }
                  const isBot = msg.type === "bot";
                  return (
                    <div key={msg.id} style={{ display: "flex", gap: 6, padding: "4px 10px", alignItems: "flex-start" }}>
                      <Avatar initials={isBot ? "FN" : "DP"} bg={isBot ? "#0078d4" : "#c43e85"} size={24} fontSize={9} />
                      <div style={{ display: "flex", flexDirection: "column", gap: 1, flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", gap: 6, alignItems: "baseline" }}>
                          <span style={{ fontSize: 11, fontWeight: 600, color: "#242424" }}>{msg.sender}</span>
                          <span style={{ fontSize: 11, color: "#707070" }}>{msg.time}</span>
                        </div>
                        <div style={{ backgroundColor: isBot ? "#fde7e9" : "#f5f5f5", borderRadius: 8, padding: "8px 12px" }}>
                          <p style={{ fontSize: 13, color: "#242424", lineHeight: "18px", margin: 0 }}>{msg.text}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Public message input */}
              <div
                style={{
                  borderTop: "1px solid #e0e0e0",
                  padding: "8px 8px 6px",
                  backgroundColor: "white",
                  flexShrink: 0,
                }}
              >
                <div
                  style={{
                    border: "1px solid #e0e0e0",
                    borderRadius: 4,
                    padding: "6px 8px",
                    minHeight: 32,
                    marginBottom: 6,
                    backgroundColor: "white",
                  }}
                >
                  <span style={{ fontSize: 12, color: "#707070" }}>Type your public message...</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ display: "flex", gap: 4 }}>
                    <button style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}><IconEmoji /></button>
                    <button style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}><IconCopy /></button>
                    <button style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}><IconRefresh /></button>
                    <button style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}><IconAudio /></button>
                    <button style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}><IconAttach /></button>
                    <button style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}><IconMoreHoriz color="#616161" /></button>
                  </div>
                  <button style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}>
                    <IconSend />
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Consult session (flex 1, collapsible) */}
            <div
              style={{
                flex: consultOpen ? 1 : "0 0 40px",
                display: "flex",
                flexDirection: "column",
                backgroundColor: "#fafafa",
                overflow: "hidden",
                transition: "flex 0.2s ease",
                borderLeft: "1px solid #e0e0e0",
              }}
            >
              {/* Consult header */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "8px 12px",
                  borderBottom: "1px solid #e0e0e0",
                  backgroundColor: "white",
                  flexShrink: 0,
                  height: 44,
                }}
              >
                {/* Collapse / expand toggle */}
                <button
                  onClick={() => setConsultOpen((o) => !o)}
                  title={consultOpen ? "Collapse pane" : "Expand pane"}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    padding: 4,
                    display: "flex",
                    alignItems: "center",
                    flexShrink: 0,
                  }}
                >
                  {/* Chevron: points left when open (collapse), right when closed (expand) */}
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    {consultOpen ? (
                      <path d="M10 3L5 8L10 13" stroke="#424242" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    ) : (
                      <path d="M6 3L11 8L6 13" stroke="#424242" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    )}
                  </svg>
                </button>

                {/* Mode dropdown — only show when pane is open */}
                {consultOpen && (
                  <select
                    value={consultMode}
                    onChange={(e) => setConsultMode(e.target.value as "human" | "ai")}
                    style={{
                      flex: 1,
                      fontSize: 13,
                      fontWeight: 600,
                      color: "#242424",
                      border: "1px solid #d1d1d1",
                      borderRadius: 4,
                      padding: "2px 6px",
                      height: 28,
                      backgroundColor: "white",
                      cursor: "pointer",
                      fontFamily: "'Segoe UI', sans-serif",
                    }}
                  >
                    <option value="human">Human Expert</option>
                    <option value="ai">Coaching Agent</option>
                  </select>
                )}

                {/* End button — same style as conversation control */}
                {consultOpen && (
                  <button
                    style={{
                      backgroundColor: "#d92f31",
                      color: "white",
                      border: "none",
                      borderRadius: 4,
                      padding: "4px 12px",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                      fontFamily: "'Segoe UI', sans-serif",
                      flexShrink: 0,
                    }}
                  >
                    End
                  </button>
                )}
              </div>

              {consultOpen && consultMode === "human" ? (
                <>
                  {/* Internal only notice */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "6px 12px",
                      backgroundColor: "#f5f5f5",
                      borderBottom: "1px solid #e0e0e0",
                      flexShrink: 0,
                    }}
                  >
                    <IconShield />
                    <span style={{ fontSize: 12, color: "#707070", lineHeight: "16px" }}>
                      Only internal members can see this chat.
                    </span>
                  </div>

                  {/* Consult messages */}
                  <div
                    style={{
                      flex: 1,
                      overflowY: "auto",
                      paddingTop: 8,
                      paddingBottom: 4,
                      display: "flex",
                      flexDirection: "column",
                      gap: 2,
                    }}
                  >
                    <SystemMsg text="9:43 AM Consult with Julia Plank has started" />

                    {/* Agent asks supervisor */}
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "flex-end",
                        padding: "4px 12px",
                        gap: 3,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <span style={{ fontSize: 11, color: "#707070" }}>9:43 AM</span>
                        <IconCallRecording />
                      </div>
                      <PrivateBubble text="Hi Julia, I have a customer disputing a $349 charge from 'ShopEasy Online'. She says she's never heard of them. Can I open a dispute and block her card?" />
                    </div>

                    {/* Supervisor replies */}
                    <div style={{ display: "flex", gap: 6, padding: "4px 12px", alignItems: "flex-start" }}>
                      <Avatar initials="JP" bg="#498205" size={28} fontSize={10} />
                      <div style={{ display: "flex", flexDirection: "column", gap: 1, flex: 1 }}>
                        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                          <span style={{ fontSize: 11, fontWeight: 600, color: "#242424" }}>Julia Plank</span>
                          <span style={{ fontSize: 11, color: "#707070" }}>9:44 AM</span>
                          <IconCallRecording />
                        </div>
                        <div style={{ backgroundColor: "#f5f5f5", borderRadius: 8, padding: "8px 12px" }}>
                          <p style={{ fontSize: 13, color: "#242424", lineHeight: "18px", margin: 0 }}>
                            Yes, go ahead. Open the dispute, issue a provisional credit of $349 within 1–2 business days, and block the current card. Issue a replacement too.
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Agent confirms */}
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "flex-end",
                        padding: "4px 12px",
                        gap: 3,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <span style={{ fontSize: 11, color: "#707070" }}>9:45 AM</span>
                        <IconCallRecording />
                      </div>
                      <PrivateBubble text="Got it, thanks. Doing that now." />
                    </div>
                  </div>

                  {/* Private message input */}
                  <div
                    style={{
                      borderTop: "1px solid #e0e0e0",
                      padding: "8px 8px 6px",
                      backgroundColor: "white",
                      flexShrink: 0,
                    }}
                  >
                    <div
                      style={{
                        border: "1px solid #e0e0e0",
                        borderRadius: 4,
                        padding: "6px 8px",
                        minHeight: 32,
                        marginBottom: 6,
                        backgroundColor: "#fff9f7",
                      }}
                    >
                      <span style={{ fontSize: 12, color: "#707070" }}>Type your private message...</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div style={{ display: "flex", gap: 4 }}>
                        <button style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}><IconEmoji /></button>
                        <button style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}><IconAttach /></button>
                      </div>
                      <button style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}>
                        <IconSend />
                      </button>
                    </div>
                  </div>
                </>
              ) : consultOpen && consultMode === "ai" ? (
                <CoachingPane
                  qualityScore={qualityScore}
                  complianceAlert={complianceAlert}
                  completedSteps={completedSteps}
                  missedSteps={missedSteps}
                  scoreReady={scoreReady}
                  showChecklist={showChecklist}
                />
              ) : null}
            </div>

        {/* ══ Right: Case form panel ════════════════════════════════════ */}
        <div
          style={{
            flex: 2,
            minWidth: 0,
            backgroundColor: "white",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            borderRight: "1px solid #e0e0e0",
          }}
        >
          {/* Secondary tab bar (42px) */}
          <div
            style={{
              height: 42,
              backgroundColor: "white",
              borderBottom: "1px solid #e0e0e0",
              display: "flex",
              alignItems: "flex-end",
              paddingLeft: 8,
              paddingRight: 8,
              flexShrink: 0,
            }}
          >
            {/* Active tab */}
            <div
              style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                gap: 4,
                backgroundColor: "#fafafa",
                boxShadow: "0 2px 4px rgba(0,0,0,0.14), 0 0 2px rgba(0,0,0,0.12)",
                borderRadius: "8px 8px 0 0",
                paddingLeft: 6,
                paddingRight: 4,
                paddingTop: 6,
                paddingBottom: 8,
                maxWidth: 184,
                minWidth: 104,
                cursor: "pointer",
              }}
            >
              {/* Blue top indicator */}
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 2,
                  backgroundColor: "#1c60df",
                  borderRadius: "8px 8px 0 0",
                }}
              />
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <rect x="1.5" y="1.5" width="13" height="13" rx="2" stroke="#1c60df" strokeWidth="1.2" />
              </svg>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#1c60df",
                  lineHeight: "16px",
                  flex: 1,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                Tab title
              </span>
              <button
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  padding: 2,
                  display: "flex",
                  alignItems: "center",
                  flexShrink: 0,
                }}
              >
                <IconDismissTab />
              </button>
            </div>

            {/* Tab separator */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                height: "100%",
                paddingBottom: 8,
              }}
            >
              <div style={{ width: 1, height: 16, backgroundColor: "#e0e0e0" }} />
            </div>

            {/* Inactive tab */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                paddingLeft: 6,
                paddingRight: 6,
                paddingTop: 6,
                paddingBottom: 8,
                maxWidth: 184,
                minWidth: 104,
                cursor: "pointer",
              }}
            >
              {/* Pin icon */}
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M6 1L10 5L9 9L12 12L4 12L7 9L6 5L6 1" stroke="#424242" strokeWidth="1.2" strokeLinejoin="round" />
                <line x1="8" y1="12" x2="8" y2="15" stroke="#424242" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
              <span
                style={{
                  fontSize: 12,
                  color: "#424242",
                  lineHeight: "16px",
                  flex: 1,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                Tab title
              </span>
            </div>

            {/* Overflow */}
            <div style={{ marginLeft: "auto", paddingRight: 0, paddingBottom: 6, display: "flex", alignItems: "center" }}>
              <button style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}>
                <IconChevronDown color="#424242" size={16} />
              </button>
            </div>
          </div>

          {/* Case toolbar */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 0,
              padding: "4px 8px",
              borderBottom: "1px solid #e0e0e0",
              backgroundColor: "white",
              flexShrink: 0,
              height: 40,
            }}
          >
            <TbarBtn icon={<IconBackArrow />} />
            <TbarBtn icon={<IconRefresh />} />
            <div style={{ width: 1, height: 16, backgroundColor: "#e0e0e0", margin: "0 4px" }} />
            <TbarBtn icon={<IconSaveFloppy />} label="Save" />
            <TbarBtn icon={<IconSaveClose />} label="Save & close" />
            <TbarBtn icon={<IconNewDoc />} label="New" />
            <div style={{ flex: 1 }} />
            {/* Collaborator avatars */}
            <div style={{ display: "flex", alignItems: "center", marginRight: 8 }}>
              {[
                { initials: "MB", bg: "#c43e85" },
                { initials: "SC", bg: "#0078d4" },
                { initials: "FS", bg: "#107c10" },
              ].map((a, i) => (
                <div key={i} style={{ marginLeft: i === 0 ? 0 : -5, zIndex: 3 - i }}>
                  <div style={{ border: "1.5px solid white", borderRadius: "50%", display: "inline-block" }}>
                    <Avatar initials={a.initials} bg={a.bg} size={22} fontSize={8} />
                  </div>
                </div>
              ))}
              <div
                style={{
                  marginLeft: -5,
                  width: 22,
                  height: 22,
                  borderRadius: "50%",
                  backgroundColor: "#e0e0e0",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 9,
                  color: "#424242",
                  fontWeight: 600,
                  border: "1.5px solid white",
                  flexShrink: 0,
                  fontFamily: "'Segoe UI', sans-serif",
                }}
              >
                +4
              </div>
            </div>
            {/* Share button */}
            <button
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                backgroundColor: "white",
                border: "1px solid #1c60df",
                borderRadius: 4,
                cursor: "pointer",
                padding: "3px 10px",
                fontSize: 13,
                color: "#1c60df",
                fontWeight: 600,
                fontFamily: "'Segoe UI', sans-serif",
                flexShrink: 0,
              }}
            >
              <IconShare />
              Share
            </button>
            <button style={{ background: "none", border: "none", cursor: "pointer", padding: "3px 4px" }}>
              <IconChevronDown color="#424242" size={12} />
            </button>
          </div>

          {/* Case header section */}
          <div
            style={{
              padding: "12px 16px 0",
              backgroundColor: "white",
              borderBottom: "1px solid #e0e0e0",
              flexShrink: 0,
            }}
          >
            {/* Title */}
            <div style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBottom: 4 }}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  backgroundColor: "#ede9ff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  marginTop: 2,
                }}
              >
                <IconWrench />
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, flex: 1, flexWrap: "wrap" }}>
                <span
                  style={{
                    fontSize: 20,
                    fontWeight: 600,
                    color: "#242424",
                    lineHeight: "28px",
                  }}
                >
                  Loose Brew 3000 valve on portside of machine
                </span>
                <span style={{ fontSize: 13, color: "#707070", whiteSpace: "nowrap", lineHeight: "28px" }}>
                  - Saved
                </span>
              </div>
            </div>

            {/* Case • Case dropdown */}
            <div style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 8, paddingLeft: 42 }}>
              <span style={{ fontSize: 12, color: "#616161" }}>Case</span>
              <span style={{ fontSize: 12, color: "#616161" }}>•</span>
              <button
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 2,
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  fontSize: 12,
                  color: "#616161",
                  fontFamily: "'Segoe UI', sans-serif",
                  padding: 0,
                }}
              >
                Case
                <IconChevronDown size={10} color="#616161" />
              </button>
            </div>

            {/* Case metadata grid */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 0.6fr 1.2fr 1.4fr",
                borderTop: "1px solid #e0e0e0",
                paddingTop: 8,
                paddingBottom: 8,
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 2, paddingRight: 12, borderRight: "1px solid #e0e0e0" }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "#242424" }}>CAS-47732-V4V6K6</span>
                <span style={{ fontSize: 11, color: "#707070" }}>Case Number</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 2, paddingLeft: 12, paddingRight: 12, borderRight: "1px solid #e0e0e0" }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "#242424" }}>Email</span>
                <span style={{ fontSize: 11, color: "#707070" }}>Origin</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 2, paddingLeft: 12, paddingRight: 12, borderRight: "1px solid #e0e0e0" }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "#242424" }}>5/9/2024 11:03 PM</span>
                <span style={{ fontSize: 11, color: "#707070" }}>Created On</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, paddingLeft: 12 }}>
                <Avatar initials="JK" bg="#107c10" size={24} fontSize={9} />
                <div style={{ display: "flex", flexDirection: "column", gap: 1, flex: 1 }}>
                  <span style={{ fontSize: 12, color: "#0078d4", fontWeight: 600 }}>Jittendra Kumar</span>
                  <span style={{ fontSize: 11, color: "#707070" }}>Owner</span>
                </div>
                <IconChevronDown size={10} color="#616161" />
              </div>
            </div>

            {/* Case nav tabs */}
            <div style={{ display: "flex", marginTop: 0 }}>
              {["Summary", "Knowledge articles", "Enhanced SLA details", "Related"].map((tab, i) => (
                <button
                  key={tab}
                  style={{
                    padding: "8px 12px",
                    fontSize: 13,
                    color: i === 0 ? "#1c60df" : "#424242",
                    fontWeight: i === 0 ? 600 : 400,
                    cursor: "pointer",
                    background: "none",
                    border: "none",
                    borderBottom: i === 0 ? "2px solid #1c60df" : "2px solid transparent",
                    marginBottom: -1,
                    whiteSpace: "nowrap",
                    fontFamily: "'Segoe UI', sans-serif",
                  } as React.CSSProperties}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {/* Case details form */}
          <div
            style={{
              flex: 1,
              overflowY: "auto",
              padding: 16,
              backgroundColor: "white",
            }}
          >
            {/* Section header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 14,
              }}
            >
              <span style={{ fontSize: 14, fontWeight: 600, color: "#242424" }}>Case details</span>
              <div style={{ display: "flex", gap: 4 }}>
                <button style={{ background: "none", border: "none", cursor: "pointer", padding: 4 }}>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <rect x="1.5" y="1.5" width="13" height="13" rx="1.5" stroke="#616161" strokeWidth="1.2" />
                    <line x1="5" y1="8" x2="11" y2="8" stroke="#616161" strokeWidth="1.2" strokeLinecap="round" />
                  </svg>
                </button>
                <button style={{ background: "none", border: "none", cursor: "pointer", padding: 4 }}>
                  <IconMoreHoriz color="#616161" />
                </button>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>

              {/* Search issue */}
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <span style={{ fontSize: 12, color: "#616161" }}>
                    Search issue&nbsp;<span style={{ color: "#d92f31" }}>*</span>
                  </span>
                  <IconInfo />
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    border: "1px solid #e0e0e0",
                    borderRadius: 4,
                    padding: "5px 8px",
                    gap: 6,
                    backgroundColor: "white",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                      backgroundColor: "#ebf3fc",
                      borderRadius: 3,
                      padding: "2px 6px",
                      flexShrink: 0,
                    }}
                  >
                    <span style={{ fontSize: 12, color: "#0078d4" }}>
                      The Cafe S-100 Semiautomatic has air bu
                    </span>
                    <button style={{ background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex", lineHeight: 0 }}>
                      <IconDismissSmall />
                    </button>
                  </div>
                  <div style={{ flex: 1 }} />
                  <IconSearchSmall />
                </div>
              </div>

              {/* Case Number */}
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ fontSize: 12, color: "#616161" }}>Case Number</span>
                <div
                  style={{
                    fontSize: 14,
                    color: "#242424",
                    lineHeight: "20px",
                    padding: "5px 8px",
                    backgroundColor: "#f5f5f5",
                    border: "1px solid #e0e0e0",
                    borderRadius: 4,
                  }}
                >
                  CAS-47999-R9S3N3
                </div>
              </div>

              {/* Description */}
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ fontSize: 12, color: "#616161" }}>Description</span>
                <div
                  style={{
                    fontSize: 14,
                    color: "#242424",
                    lineHeight: "20px",
                    padding: "5px 8px",
                    backgroundColor: "#f5f5f5",
                    border: "1px solid #e0e0e0",
                    borderRadius: 4,
                  }}
                >
                  Residue from the customer&apos;s brew
                </div>
              </div>

              {/* Priority */}
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ fontSize: 12, color: "#616161" }}>Priority</span>
                <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0" }}>
                  <div
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: "50%",
                      border: "1.5px solid #707070",
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ fontSize: 14, color: "#242424" }}>Normal</span>
                </div>
              </div>

              {/* Status reason (text) */}
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ fontSize: 12, color: "#616161" }}>Status reason</span>
                <div
                  style={{
                    fontSize: 14,
                    color: "#242424",
                    lineHeight: "20px",
                    padding: "5px 8px",
                    backgroundColor: "#f5f5f5",
                    border: "1px solid #e0e0e0",
                    borderRadius: 4,
                  }}
                >
                  Information provided
                </div>
              </div>

              {/* Status reason (badge) */}
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ fontSize: 12, color: "#616161" }}>Status reason</span>
                <div style={{ padding: "4px 0" }}>
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      backgroundColor: "#cce0ff",
                      borderRadius: 4,
                      padding: "3px 10px",
                      fontSize: 13,
                      color: "#004b8c",
                      fontWeight: 500,
                    }}
                  >
                    Information provided
                  </div>
                </div>
              </div>

              {/* Owner */}
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ fontSize: 12, color: "#616161" }}>Owner</span>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "5px 8px",
                    border: "1px solid #e0e0e0",
                    borderRadius: 4,
                    backgroundColor: "#f5f5f5",
                  }}
                >
                  <IconPerson />
                  <span style={{ fontSize: 14, color: "#242424" }}>John Clark</span>
                </div>
              </div>

            </div>
          </div>
        </div>

        {/* ══ Right side pane (49px) ═════════════════════════════════════ */}
        <div
          style={{
            width: 49,
            backgroundColor: "#f0f0f0",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            boxShadow: "0 2px 4px rgba(0,0,0,0.14), 0 0 2px rgba(0,0,0,0.12)",
            flexShrink: 0,
            borderLeft: "1px solid #d1d1d1",
          }}
        >
          <button
            style={{
              width: 48,
              height: 40,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "none",
              border: "none",
              cursor: "pointer",
            }}
          >
            <IconCopilot />
          </button>
          <button
            style={{
              width: 48,
              height: 40,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "none",
              border: "none",
              cursor: "pointer",
            }}
          >
            <IconTeams />
          </button>
        </div>
      </div>
    </div>
  );
}
