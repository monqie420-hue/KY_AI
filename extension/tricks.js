// Generated from tricks.json — do not edit by hand.
const TRICKS = [
  {
    "id": "strip-micromanage",
    "title": "Removed step-by-step micromanagement",
    "type": "strip",
    "triggers": {
      "always": true
    },
    "archetypes": [
      "reasoning"
    ],
    "why": "Reasoning models plan internally; procedural scripts ('think step by step', numbered instructions) conflict with their own planning and degrade output."
  },
  {
    "id": "json-report",
    "title": "JSON schema lock",
    "triggers": {
      "any": [
        "report",
        "analysis",
        "compare",
        "research",
        "audit",
        "summarize",
        "summarise",
        "findings",
        "review",
        "evaluate",
        "assess"
      ]
    },
    "archetypes": [
      "standard",
      "reasoning",
      "code"
    ],
    "text": "Structure the final answer as JSON: {\"summary\": str, \"findings\": [{\"claim\": str, \"evidence\": str, \"confidence\": 0.0-1.0}], \"assumptions\": [str]}. A fixed schema makes every claim explicit and machine-checkable.",
    "why": "JSON does not stop a model from inventing facts, but it forces each claim into its own field with stated evidence and confidence - so fabrications become visible and auditable instead of blending into fluent prose."
  },
  {
    "id": "cite",
    "title": "Citation / anti-hallucination lock",
    "triggers": {
      "any": [
        "who",
        "what",
        "when",
        "why",
        "history",
        "latest",
        "fact",
        "true",
        "source",
        "according",
        "version",
        "release",
        "current"
      ]
    },
    "archetypes": [
      "standard",
      "reasoning",
      "code"
    ],
    "text": "For every factual claim, cite a source; if you don't know, say 'unknown' instead of guessing.",
    "why": "Models default to fluent guessing. Explicit permission to say 'unknown' plus a citation requirement trades confidence for verifiability."
  },
  {
    "id": "uncertainty",
    "title": "Confidence flagging",
    "triggers": {
      "any": [
        "debug",
        "bug",
        "why",
        "fails",
        "root cause",
        "error"
      ],
      "no_criteria": true
    },
    "archetypes": [
      "reasoning"
    ],
    "text": "Flag anything you are less than ~90% confident about.",
    "why": "Reasoning models produce confident-sounding chains even on thin evidence. A confidence threshold forces the weak links to the surface."
  },
  {
    "id": "dod",
    "title": "Definition of done",
    "triggers": {
      "no_criteria": true
    },
    "archetypes": [
      "reasoning",
      "standard"
    ],
    "text": "If success criteria are ambiguous, state your interpretation in one line, then proceed.",
    "why": "Reasoning models optimize for whatever goal they infer. A one-line interpretation keeps that goal aligned without a clarification round-trip."
  },
  {
    "id": "assumptions",
    "title": "Assumption surfacing",
    "triggers": {
      "no_criteria": true
    },
    "archetypes": [
      "standard",
      "code",
      "reasoning"
    ],
    "text": "State any assumptions you make in a short list before the answer.",
    "why": "Every ambiguous prompt gets answered under hidden assumptions. Forcing them into the open lets you correct course cheaply."
  },
  {
    "id": "contract",
    "title": "Input/output contract",
    "triggers": {
      "any": [
        "implement",
        "function",
        "write",
        "code",
        "class",
        "endpoint",
        "api",
        "script",
        "component",
        "refactor",
        "sql",
        "regex",
        "parse",
        "convert"
      ]
    },
    "archetypes": [
      "standard",
      "code",
      "reasoning"
    ],
    "text": "State the input/output contract first (types, expected errors), then implement.",
    "why": "Code models drift when the shape of inputs and outputs is left implicit. An explicit contract pins the interface before any logic is written."
  },
  {
    "id": "edge-cases",
    "title": "Edge-case checklist",
    "triggers": {
      "any": [
        "implement",
        "function",
        "write",
        "code",
        "class",
        "endpoint",
        "api",
        "script",
        "component",
        "refactor",
        "fix",
        "bug",
        "handle",
        "validate"
      ]
    },
    "archetypes": [
      "standard",
      "code",
      "reasoning"
    ],
    "text": "List the edge cases you handle and any you deliberately skip.",
    "why": "Models silently drop edge cases unless asked. Requiring an explicit list (including deliberate skips) turns silent gaps into visible decisions."
  },
  {
    "id": "tests",
    "title": "Concrete test cases",
    "triggers": {
      "any": [
        "implement",
        "function",
        "write",
        "code",
        "class",
        "endpoint",
        "refactor",
        "fix",
        "bug",
        "algorithm",
        "optimize"
      ]
    },
    "archetypes": [
      "standard",
      "code",
      "reasoning"
    ],
    "text": "Include 2-3 concrete test cases (input -> expected output).",
    "why": "Test cases are checkable artifacts. If the model wrote them itself, it also has a self-consistency target to verify against."
  },
  {
    "id": "self-verify",
    "title": "Self-verification pass",
    "triggers": {
      "any": [
        "implement",
        "write",
        "code",
        "fix",
        "bug",
        "error",
        "debug",
        "fails",
        "crash",
        "wrong",
        "broken",
        "refactor",
        "algorithm"
      ]
    },
    "archetypes": [
      "standard",
      "code"
    ],
    "text": "Before answering, trace your code against the test cases; fix anything that fails, then output only the final version.",
    "why": "Standard models rarely re-check their work unprompted. A forced verification pass catches the majority of simple logic slips."
  },
  {
    "id": "no-placeholder",
    "title": "No-placeholder rule",
    "triggers": {
      "always": true
    },
    "archetypes": [
      "standard",
      "code",
      "ide"
    ],
    "mode": "full",
    "text": "Deliver complete, runnable code - no placeholders like '// rest unchanged'.",
    "why": "The most common failure mode on long outputs: the model elides 'unchanged' sections. Stating the boundary verbatim prevents it."
  },
  {
    "id": "diff-only",
    "title": "Diff-only output",
    "triggers": {
      "always": true
    },
    "archetypes": [
      "standard",
      "code",
      "reasoning",
      "ide"
    ],
    "mode": "diff",
    "text": "Return only the changed lines as a minimal diff; do not reprint unchanged code.",
    "why": "Reprinting entire files wastes tokens and hides the actual change. A diff-only boundary makes the delta reviewable at a glance."
  },
  {
    "id": "brevity",
    "title": "Prose cap",
    "triggers": {
      "always": true
    },
    "archetypes": [
      "standard",
      "code",
      "reasoning"
    ],
    "text": "Lead with the artifact; keep explanations under 5 sentences.",
    "why": "Models pad answers with restatement and disclaimers. A hard cap shifts tokens from prose to substance."
  }
];
