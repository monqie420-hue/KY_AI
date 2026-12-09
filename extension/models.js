// Generated from models.json — do not edit by hand.
const MODELS = {
  "gpt-4o": {
    "name": "GPT-4o",
    "vendor": "OpenAI",
    "archetype": "standard",
    "context": "128K tokens",
    "behavior": "Fast general-purpose chat model. Pattern-matching rather than deep reasoning; follows explicit step-by-step instructions very well but can skip steps if the prompt is vague. Prone to lazy placeholders ('// rest unchanged') unless output boundaries are stated.",
    "strengths": [
      "Very fast responses",
      "Strong instruction following",
      "Good vision/audio support",
      "Cheap enough for high volume"
    ],
    "weaknesses": [
      "Pattern-matches instead of reasoning deeply",
      "Hallucinates niche facts",
      "Lazy on long outputs unless pinned down"
    ],
    "bestFor": "Everyday coding, chat products, quick iterations, vision tasks",
    "pricing": "~$2.50 in / $10 out per 1M tokens (list price — verify on OpenAI's pricing page)",
    "speed": "Fast (near-instant chat feel)",
    "access": "OpenAI API, ChatGPT (free tier gets limited access)",
    "agentic": "Moderate — usable in agent loops but not the strongest planner",
    "multimodal": "Text, image, audio",
    "alternatives": "Claude 3.5 Sonnet, Gemini 2.5 Flash",
    "tips": [
      "Use explicit numbered steps and strict output formatting rules.",
      "State whether you want complete code or only changed lines.",
      "Chunk large features: plan first, then build one function per message."
    ],
    "good": "You are a senior Python engineer. Task: add JWT auth to this Flask app. Steps: 1) outline files, 2) implement one module at a time, 3) list edge cases. Output the complete final code, no placeholders.",
    "bad": "Build me a full authentication system.",
    "origin": "OpenAI - San Francisco, USA",
    "tunedFor": "Speed-optimized general chat: instruction following, multimodal assistants, real-time voice/vision",
    "pricingIn": 2.5,
    "pricingOut": 10.0,
    "pricingUnit": "USD per 1M tokens (list price, approx)",
    "released": "May 2024"
  },
  "gpt-4.1": {
    "name": "GPT-4.1",
    "vendor": "OpenAI",
    "archetype": "standard",
    "context": "1M tokens",
    "behavior": "Instruction-tuned for coding and long context. Very literal: does exactly what you ask, so ambiguous prompts produce ambiguous results. Responds strongly to structured prompts with explicit sections.",
    "strengths": [
      "1M token context",
      "Extremely literal instruction following",
      "Strong front-end and code generation"
    ],
    "weaknesses": [
      "Won't infer missing requirements",
      "Needs precise prompts or it drifts"
    ],
    "bestFor": "Whole-codebase analysis, long document work, precise refactors",
    "pricing": "~$2 in / $8 out per 1M tokens (verify current pricing)",
    "speed": "Fast",
    "access": "OpenAI API",
    "agentic": "Moderate",
    "multimodal": "Text, image",
    "alternatives": "Gemini 2.5 Pro, Claude Sonnet 4",
    "tips": [
      "Be extremely literal; the model won't infer missing requirements.",
      "Give it the whole relevant file — it can handle very large context.",
      "Specify output format explicitly (diff vs full file)."
    ],
    "good": "Rewrite this function to be async. Keep the signature. Return only the changed function, no extra commentary.",
    "bad": "Make this better.",
    "origin": "OpenAI - San Francisco, USA",
    "tunedFor": "Long-context coding and instruction precision; API-first, tuned for developers rather than chat",
    "pricingIn": 2.0,
    "pricingOut": 8.0,
    "pricingUnit": "USD per 1M tokens (list price, approx)",
    "released": "April 2025"
  },
  "o1": {
    "name": "o1",
    "vendor": "OpenAI",
    "archetype": "reasoning",
    "context": "200K tokens",
    "behavior": "Reasoning model: generates long internal chains of thought before answering. System-style micromanagement of steps hurts it; rich context, constraints, and the end goal help it. Slower and more expensive, but much stronger on algorithms, math, and debugging.",
    "strengths": [
      "Deep reasoning on hard problems",
      "Excellent at math, algorithms, debugging",
      "Rarely misses hidden edge cases"
    ],
    "weaknesses": [
      "Slow (can take minutes)",
      "Expensive",
      "Verbose; overthinks simple tasks",
      "Micromanaged prompts make it worse"
    ],
    "bestFor": "Hard logic, algorithm design, root-cause debugging, planning",
    "pricing": "~$15 in / $60 out per 1M tokens (verify current pricing)",
    "speed": "Slow — think seconds to minutes",
    "access": "OpenAI API, ChatGPT Pro/Plus",
    "agentic": "Moderate; strong single-shot reasoning",
    "multimodal": "Text, image",
    "alternatives": "o3-mini (cheaper), DeepSeek R1 (open)",
    "tips": [
      "Give the goal and constraints, then let the model plan its own steps.",
      "Don't ask for 'think step by step' — it already does this internally.",
      "Reserve it for hard logic, planning, and debugging, not boilerplate."
    ],
    "good": "Optimize this scheduler for minimal missed deadlines. Constraints: single-threaded, O(n log n) preferred, must handle ties. State trade-offs you rejected.",
    "bad": "Think step by step: first do X, then Y, then Z...",
    "origin": "OpenAI - San Francisco, USA",
    "tunedFor": "Deep chain-of-thought reasoning via reinforcement learning: math, science, competitive programming, hard debugging",
    "pricingIn": 15.0,
    "pricingOut": 60.0,
    "pricingUnit": "USD per 1M tokens (list price, approx)",
    "released": "December 2024"
  },
  "o3-mini": {
    "name": "o3-mini",
    "vendor": "OpenAI",
    "archetype": "reasoning",
    "context": "200K tokens",
    "behavior": "Cheaper, faster reasoning model with adjustable reasoning effort. Same profile as o1: goal + constraints beats step-by-step micromanagement.",
    "strengths": [
      "Cheap reasoning",
      "Adjustable effort (low/medium/high)",
      "Much faster than o1"
    ],
    "weaknesses": [
      "Weaker on broad/world knowledge",
      "Still not ideal for long prose"
    ],
    "bestFor": "Logic-heavy coding on a budget, STEM problems, quick hard debug",
    "pricing": "~$1.10 in / $4.40 out per 1M tokens (verify current pricing)",
    "speed": "Moderate — faster than o1, slower than chat models",
    "access": "OpenAI API, ChatGPT",
    "agentic": "Moderate",
    "multimodal": "Text only",
    "alternatives": "o1 (stronger), DeepSeek R1 (open)",
    "tips": [
      "Set reasoning effort to high for hard bugs, low for simple logic.",
      "State the end goal and constraints, not the procedure."
    ],
    "good": "Find the root cause of this race condition. Constraint: fix must not change the public API.",
    "bad": "Step 1: read the code. Step 2: suggest a fix. Step 3: explain.",
    "origin": "OpenAI - San Francisco, USA",
    "tunedFor": "Cost-efficient reasoning with adjustable effort; STEM and logic tasks",
    "pricingIn": 1.1,
    "pricingOut": 4.4,
    "pricingUnit": "USD per 1M tokens (list price, approx)",
    "released": "January 2025"
  },
  "gpt-5": {
    "name": "GPT-5",
    "vendor": "OpenAI",
    "archetype": "reasoning",
    "context": "400K tokens",
    "behavior": "Hybrid: routes between fast answers and deeper reasoning automatically. Handles both structured instructions and open-ended goals; benefits from a clear definition of done and explicit output boundaries.",
    "strengths": [
      "Auto-selects fast vs deep mode",
      "Strong agentic coding",
      "Very large context"
    ],
    "weaknesses": [
      "Routing can feel unpredictable",
      "Premium pricing on heavy tiers"
    ],
    "bestFor": "Multi-step refactors, agentic coding sessions, mixed workloads",
    "pricing": "Varies by tier (~$1.25 in / $10 out per 1M — verify)",
    "speed": "Variable — fast for easy calls, slower when reasoning",
    "access": "OpenAI API, ChatGPT",
    "agentic": "Strong — built for tool use and long tasks",
    "multimodal": "Text, image",
    "alternatives": "Claude Sonnet 4, Gemini 2.5 Pro",
    "tips": [
      "Define 'done' precisely (tests passing, no placeholders).",
      "For big refactors, ask for a plan first, then approve before code."
    ],
    "good": "Migrate this app from REST to tRPC. Done means: all existing endpoints work, types shared end-to-end. Plan first; wait for approval before writing code.",
    "bad": "Convert my app to tRPC.",
    "origin": "OpenAI - San Francisco, USA",
    "tunedFor": "Hybrid routing between fast answers and deep reasoning; agentic tool use",
    "pricingIn": 1.25,
    "pricingOut": 10.0,
    "pricingUnit": "USD per 1M tokens (list price, approx)",
    "released": "August 2025"
  },
  "claude-3.5-sonnet": {
    "name": "Claude 3.5 Sonnet",
    "vendor": "Anthropic",
    "archetype": "standard",
    "context": "200K tokens",
    "behavior": "Strong coding model with careful, low-verbosity style. Follows structured prompts (XML-ish tags, clear sections) extremely well. Tends to be conservative and explain trade-offs.",
    "strengths": [
      "Excellent code quality-to-verbosity ratio",
      "Follows structured prompts precisely",
      "Careful, explains trade-offs"
    ],
    "weaknesses": [
      "More conservative than peers",
      "Occasionally over-refuses"
    ],
    "bestFor": "Production code edits, documentation, careful refactors",
    "pricing": "~$3 in / $15 out per 1M tokens (verify current pricing)",
    "speed": "Moderate",
    "access": "Anthropic API, Claude.ai, Amazon Bedrock, Google Vertex",
    "agentic": "Moderate",
    "multimodal": "Text, image",
    "alternatives": "GPT-4o, Claude Sonnet 4",
    "tips": [
      "Use structured sections (Task / Context / Constraints / Output).",
      "It respects output boundaries well — ask for diff-only to save tokens."
    ],
    "good": "<task>Add pagination to this endpoint</task><constraints>Cursor-based, max 50/page, backward-compatible response</constraints><output>Complete updated file</output>",
    "bad": "Add pagination.",
    "origin": "Anthropic - San Francisco, USA",
    "tunedFor": "Careful, low-verbosity coding and document work; structured instruction following",
    "pricingIn": 3.0,
    "pricingOut": 15.0,
    "pricingUnit": "USD per 1M tokens (list price, approx)",
    "released": "June 2024"
  },
  "claude-sonnet-4": {
    "name": "Claude Sonnet 4",
    "vendor": "Anthropic",
    "archetype": "standard",
    "context": "200K tokens",
    "behavior": "Successor to 3.5 Sonnet with notably better multi-file agentic coding and instruction following. Works best with clear scope boundaries and explicit success criteria.",
    "strengths": [
      "Strong multi-file edits",
      "Long-horizon task stamina",
      "Good instruction following"
    ],
    "weaknesses": [
      "Needs scope boundaries or it over-edits"
    ],
    "bestFor": "Feature work across files, agentic coding, migrations",
    "pricing": "~$3 in / $15 out per 1M tokens (verify current pricing)",
    "speed": "Moderate",
    "access": "Anthropic API, Claude.ai, Bedrock, Vertex",
    "agentic": "Strong — one of the best for agentic coding",
    "multimodal": "Text, image",
    "alternatives": "GPT-5, Gemini 2.5 Pro",
    "tips": [
      "Give it the repo layout and it will handle multi-file changes well.",
      "Ask it to stop and confirm the plan before large refactors."
    ],
    "good": "Here is the repo layout: ... Refactor auth out of the API layer. Touch only src/auth and src/middleware. Confirm the plan before editing.",
    "bad": "Refactor my whole project.",
    "origin": "Anthropic - San Francisco, USA",
    "tunedFor": "Multi-file agentic coding and long-horizon software tasks",
    "pricingIn": 3.0,
    "pricingOut": 15.0,
    "pricingUnit": "USD per 1M tokens (list price, approx)",
    "released": "May 2025"
  },
  "claude-opus-4": {
    "name": "Claude Opus 4",
    "vendor": "Anthropic",
    "archetype": "reasoning",
    "context": "200K tokens",
    "behavior": "Frontier model with extended thinking. Plans deeply on complex, ambiguous tasks. Same rule as other reasoning models: provide context and goals, avoid procedural micromanagement.",
    "strengths": [
      "Frontier reasoning + coding in one",
      "Excellent at ambiguous, open tasks",
      "Sustains long complex plans"
    ],
    "weaknesses": [
      "Expensive",
      "Slower than Sonnet",
      "Overkill for routine edits"
    ],
    "bestFor": "Architecture decisions, gnarly debugging, high-stakes refactors",
    "pricing": "~$15 in / $75 out per 1M tokens (verify current pricing)",
    "speed": "Slow to moderate",
    "access": "Anthropic API, Claude.ai (paid tiers)",
    "agentic": "Strong",
    "multimodal": "Text, image",
    "alternatives": "o1, GPT-5, Claude Sonnet 4 (cheaper)",
    "tips": [
      "Best for architecture decisions and gnarly debugging.",
      "Let it plan; review the plan before letting it write code."
    ],
    "good": "We see p99 latency spikes under load (metrics attached). Diagnose likely causes and propose a fix ordering by impact/effort.",
    "bad": "Fix the latency. First read file A, then file B...",
    "origin": "Anthropic - San Francisco, USA",
    "tunedFor": "Frontier extended-thinking reasoning for complex, ambiguous engineering problems",
    "pricingIn": 15.0,
    "pricingOut": 75.0,
    "pricingUnit": "USD per 1M tokens (list price, approx)",
    "released": "May 2025"
  },
  "gemini-2.5-pro": {
    "name": "Gemini 2.5 Pro",
    "vendor": "Google",
    "archetype": "reasoning",
    "context": "1M tokens",
    "behavior": "Hybrid model with toggleable thinking and a huge context window. Excellent at whole-repo analysis and multimodal input. Reasoning depth and answer style are controllable via a budget parameter.",
    "strengths": [
      "1M token context",
      "Strong multimodal (video too)",
      "Controllable thinking budget"
    ],
    "weaknesses": [
      "Style can be dry",
      "Occasionally over-verbose on simple asks"
    ],
    "bestFor": "Whole-repo analysis, multimodal debugging (screenshots, traces), long docs",
    "pricing": "~$1.25 in / $10 out per 1M tokens (verify current pricing)",
    "speed": "Moderate",
    "access": "Google AI Studio, Vertex AI, Gemini app",
    "agentic": "Moderate to strong",
    "multimodal": "Text, image, audio, video",
    "alternatives": "GPT-4.1, Claude Sonnet 4",
    "tips": [
      "Feed it large context (whole files, traces, screenshots) — it's built for it.",
      "Adjust thinking budget: high for planning, low for quick edits."
    ],
    "good": "Attached: 6 files + error logs. Identify why the export job fails for >10k rows and propose the smallest fix.",
    "bad": "Why does my code fail? (no code attached)",
    "origin": "Google DeepMind - Mountain View, USA",
    "tunedFor": "Long-context multimodal analysis; controllable thinking budget for reasoning",
    "pricingIn": 1.25,
    "pricingOut": 10.0,
    "pricingUnit": "USD per 1M tokens (list price, approx)",
    "released": "March 2025"
  },
  "gemini-2.5-flash": {
    "name": "Gemini 2.5 Flash",
    "vendor": "Google",
    "archetype": "standard",
    "context": "1M tokens",
    "behavior": "Speed-optimized workhorse. Fine for routine edits and boilerplate; loses reliability on hard reasoning. Keep prompts explicit and tasks small.",
    "strengths": [
      "Extremely fast",
      "Very cheap",
      "Huge context for its price"
    ],
    "weaknesses": [
      "Shallow on hard reasoning",
      "Needs small, well-defined tasks"
    ],
    "bestFor": "High-volume routine edits, classification, boilerplate, batch jobs",
    "pricing": "~$0.15 in / $0.60 out per 1M tokens (verify current pricing)",
    "speed": "Very fast",
    "access": "Google AI Studio, Vertex AI, Gemini app",
    "agentic": "Moderate",
    "multimodal": "Text, image, audio, video",
    "alternatives": "GPT-4o mini-class models, DeepSeek V3",
    "tips": [
      "Use for chunked, well-defined tasks, not architecture.",
      "Explicit output format rules reduce drift."
    ],
    "good": "Convert these 3 class components to hooks. Output: full replacement code for each, no commentary.",
    "bad": "Modernize my codebase.",
    "origin": "Google DeepMind - Mountain View, USA",
    "tunedFor": "High-throughput, low-cost routine tasks with huge context",
    "pricingIn": 0.15,
    "pricingOut": 0.6,
    "pricingUnit": "USD per 1M tokens (list price, approx)",
    "released": "March 2025"
  },
  "deepseek-r1": {
    "name": "DeepSeek R1",
    "vendor": "DeepSeek",
    "archetype": "reasoning",
    "context": "128K tokens",
    "behavior": "Open reasoning model that shows its chain of thought visibly. Strong at math and algorithms; visible thinking means verbose output — ask for a summarized answer if you only need code.",
    "strengths": [
      "Open weights (self-hostable)",
      "Visible chain of thought",
      "Strong math/algorithms per dollar"
    ],
    "weaknesses": [
      "Very verbose (visible CoT)",
      "Slower",
      "Chinese/English mixing in some outputs"
    ],
    "bestFor": "Math, algorithms, cost-sensitive reasoning, self-hosted setups",
    "pricing": "Open weights (self-host); DeepSeek API ~$0.55 in / $2.19 out per 1M (varies)",
    "speed": "Slow",
    "access": "Open weights, DeepSeek API, most cloud hosters",
    "agentic": "Moderate",
    "multimodal": "Text only",
    "alternatives": "o1, o3-mini, QwQ",
    "tips": [
      "Goal + constraints prompts work best; skip step-by-step scripts.",
      "Ask it to put the final code in one block after its reasoning."
    ],
    "good": "Solve: implement LFU cache with O(1) ops. Constraints: no external libs. Put the final code in a single block after your analysis.",
    "bad": "First outline, then implement, then review your own work, then...",
    "origin": "DeepSeek - Hangzhou, China",
    "tunedFor": "Open reasoning via RL-trained visible chain of thought; math and algorithms",
    "pricingIn": 0.55,
    "pricingOut": 2.19,
    "pricingUnit": "USD per 1M tokens (list price, approx)",
    "released": "January 2025"
  },
  "deepseek-v3": {
    "name": "DeepSeek V3",
    "vendor": "DeepSeek",
    "archetype": "standard",
    "context": "128K tokens",
    "behavior": "Strong open general model, cost-efficient. Behaves like a standard chat model: explicit instructions and output rules improve reliability noticeably.",
    "strengths": [
      "Excellent price/performance",
      "Open weights",
      "Solid general coding"
    ],
    "weaknesses": [
      "Not a deep reasoner",
      "Needs explicit output rules"
    ],
    "bestFor": "Budget coding workloads, self-hosting, batch processing",
    "pricing": "Open weights (self-host); DeepSeek API ~$0.27 in / $1.10 out per 1M (varies)",
    "speed": "Fast",
    "access": "Open weights, DeepSeek API, cloud hosters",
    "agentic": "Moderate",
    "multimodal": "Text only",
    "alternatives": "Llama 4, Qwen 2.5 Coder (for code)",
    "tips": [
      "Numbered steps and explicit output format pay off.",
      "Guard against placeholder code by requiring 'complete, runnable'."
    ],
    "good": "Write a Python CLI that watches a folder and syncs changes to S3. Steps: 1) outline modules, 2) implement, 3) list edge cases. Complete runnable code only.",
    "bad": "S3 sync tool.",
    "origin": "DeepSeek - Hangzhou, China",
    "tunedFor": "Cost-efficient general-purpose language tasks; Mixture-of-Experts architecture",
    "pricingIn": 0.27,
    "pricingOut": 1.1,
    "pricingUnit": "USD per 1M tokens (list price, approx)",
    "released": "December 2024"
  },
  "llama-4": {
    "name": "Llama 4",
    "vendor": "Meta",
    "archetype": "standard",
    "context": "up to 10M tokens (Scout)",
    "behavior": "Open-weights family; behavior varies heavily by which fine-tune/host you use. Base instruction tuning is decent; explicit prompts and few-shot examples help most.",
    "strengths": [
      "Open weights",
      "Massive context (Scout)",
      "Huge ecosystem of fine-tunes"
    ],
    "weaknesses": [
      "Quality varies wildly by host/fine-tune",
      "Needs few-shot examples more than peers"
    ],
    "bestFor": "Self-hosting, privacy-sensitive deployments, fine-tuning projects",
    "pricing": "Free weights (license terms apply); hosted pricing varies by provider",
    "speed": "Depends on host/hardware",
    "access": "Open weights, all major cloud hosters",
    "agentic": "Varies by variant",
    "multimodal": "Text, image (most variants)",
    "alternatives": "DeepSeek V3, Qwen 2.5, Mistral models",
    "tips": [
      "Include 1-2 examples of desired input/output when possible.",
      "Repeat critical constraints at the end of the prompt."
    ],
    "good": "Example input: ... Example output: ... Now convert this function the same way. Constraints: ES modules, TypeScript.",
    "bad": "Convert this function. (no example, no constraints)",
    "origin": "Meta AI - Menlo Park, USA",
    "tunedFor": "Open-weights foundation family: multilingual, multimodal, extreme context via interleaved RoPE",
    "pricingIn": 0.3,
    "pricingOut": 0.9,
    "pricingUnit": "USD per 1M tokens (list price, approx)",
    "released": "April 2025"
  },
  "codestral": {
    "name": "Codestral",
    "vendor": "Mistral AI",
    "archetype": "code",
    "context": "256K tokens",
    "behavior": "Code-specialist built for fill-in-the-middle (FIM) and low-latency completion. Excels at completing functions inside a file; not a conversational architect.",
    "strengths": [
      "Fill-in-the-middle completion",
      "Low latency",
      "80+ programming languages"
    ],
    "weaknesses": [
      "Not built for conversation or architecture",
      "Narrow scope by design"
    ],
    "bestFor": "IDE autocompletion, function-level generation, code editor integration",
    "pricing": "~$0.30 in / $0.90 out per 1M tokens (verify current pricing)",
    "speed": "Very fast — built for autocomplete",
    "access": "Mistral API, La Plateforme, IDE plugins",
    "agentic": "Weak — single-shot completer",
    "multimodal": "Text/code only",
    "alternatives": "Qwen 2.5 Coder, StarCoder-based models",
    "tips": [
      "Give surrounding code context; it's tuned for in-file completion.",
      "Keep prompts short and local to the function being written."
    ],
    "good": "// Complete this function: debounce with leading+trailing options. Types: (fn, wait=300, {leading, trailing})",
    "bad": "Design the caching strategy for our microservices platform.",
    "origin": "Mistral AI - Paris, France",
    "tunedFor": "Fill-in-the-middle code completion across 80+ languages; low-latency IDE serving",
    "pricingIn": 0.3,
    "pricingOut": 0.9,
    "pricingUnit": "USD per 1M tokens (list price, approx)",
    "released": "May 2024"
  },
  "mistral-large": {
    "name": "Mistral Large",
    "vendor": "Mistral AI",
    "archetype": "standard",
    "context": "128K tokens",
    "behavior": "Concise, instruction-faithful general model. Prefers tight prompts; verbose prompts with filler degrade focus.",
    "strengths": [
      "Concise output",
      "Faithful to instructions",
      "EU hosting options (GDPR-friendly)"
    ],
    "weaknesses": [
      "Slightly behind frontier peers on hard reasoning"
    ],
    "bestFor": "European deployments, concise production outputs, cost-balanced coding",
    "pricing": "~$2 in / $6 out per 1M tokens (verify current pricing)",
    "speed": "Fast",
    "access": "Mistral La Plateforme, Azure AI",
    "agentic": "Moderate",
    "multimodal": "Text, image",
    "alternatives": "GPT-4o, Claude 3.5 Sonnet",
    "tips": [
      "Be terse and structural; cut pleasantries.",
      "Explicitly demand complete code to avoid truncation."
    ],
    "good": "Implement retry with exponential jitter for this fetch wrapper. Output: full updated file.",
    "bad": "Hey! I was wondering if you could maybe help me add some kind of retry logic somehow?",
    "origin": "Mistral AI - Paris, France",
    "tunedFor": "Concise, instruction-faithful general assistant; European data residency options",
    "pricingIn": 2.0,
    "pricingOut": 6.0,
    "pricingUnit": "USD per 1M tokens (list price, approx)",
    "released": "February 2024"
  },
  "qwen-2.5-coder": {
    "name": "Qwen 2.5 Coder",
    "vendor": "Alibaba",
    "archetype": "code",
    "context": "128K tokens",
    "behavior": "Open code-specialist, competitive on repo-level tasks for its size. Works well with explicit contracts and tests; weaker at open-ended design talk.",
    "strengths": [
      "Open weights",
      "Punches above its size on code",
      "Good repo-level understanding"
    ],
    "weaknesses": [
      "Weak at open-ended design discussion",
      "Sizes vary a lot (0.5B to 32B)"
    ],
    "bestFor": "Self-hosted code assistants, local IDE completions, batch code tasks",
    "pricing": "Free weights (Apache 2.0 for most sizes); hosted pricing varies",
    "speed": "Fast (smaller sizes run on consumer GPUs)",
    "access": "Open weights (Hugging Face), hosted by various providers",
    "agentic": "Weak to moderate",
    "multimodal": "Text/code only",
    "alternatives": "Codestral, DeepSeek V3",
    "tips": [
      "State input/output contracts and error behavior explicitly.",
      "Ask for edge-case list — it complies well with checklists."
    ],
    "good": "Write parseDuration(s: string): number. Handles '1h30m', '45s', invalid -> throw Error. Then list edge cases handled.",
    "bad": "Write some time utilities.",
    "origin": "Alibaba Qwen team - Hangzhou, China",
    "tunedFor": "Code generation and repo-level understanding in sizes from 0.5B to 32B",
    "pricingIn": 0.3,
    "pricingOut": 1.2,
    "pricingUnit": "USD per 1M tokens (list price, approx)",
    "released": "November 2024"
  },
  "github-copilot": {
    "name": "GitHub Copilot (IDE)",
    "vendor": "GitHub",
    "archetype": "ide",
    "context": "small, editor-scoped",
    "behavior": "Inline completion + chat bound to your open files. Behavior driven heavily by hidden system prompts tuned for short, local suggestions. Long prompts get truncated or ignored; naming conventions in open files steer it more than instructions do.",
    "strengths": [
      "Deep IDE integration",
      "Zero-friction inline suggestions",
      "Learns your file's style"
    ],
    "weaknesses": [
      "Small effective context",
      "Long prompts get truncated",
      "Chat weaker than standalone models"
    ],
    "bestFor": "In-editor autocomplete, small function generation, boilerplate",
    "pricing": "Subscription: ~$10/mo Pro, free tier available",
    "speed": "Instant (inline)",
    "access": "VS Code, JetBrains, Neovim and more; GitHub subscription",
    "agentic": "Moderate (agent mode exists, but scope-limited)",
    "multimodal": "Text/code",
    "alternatives": "Cursor, Continue (open-source)",
    "tips": [
      "Keep prompts short, local, and tied to the current file/function.",
      "Open the files with naming/style patterns you want it to mimic.",
      "Write a comment describing the next function, then let it complete."
    ],
    "good": "// validate ISO-8601 date string, returns {valid: boolean, reason?: string}",
    "bad": "Here is the 4000-word PRD for our platform; build the auth service.",
    "origin": "GitHub (Microsoft) - San Francisco, USA",
    "tunedFor": "Inline editor completions from local file context; short, local suggestions",
    "pricingIn": null,
    "pricingOut": null,
    "pricingUnit": "subscription-based",
    "released": "June 2021 (GA)"
  },
  "cursor": {
    "name": "Cursor (IDE agent)",
    "vendor": "Anysphere",
    "archetype": "ide",
    "context": "repo-aware, retrieved per edit",
    "behavior": "Agent-style IDE tool that retrieves relevant files itself. Best with concise intent + explicit scope ('only touch these files'). Long static context pasted into chat is usually wasted — it fetches what it needs.",
    "strengths": [
      "Repo-aware retrieval",
      "Multi-file agentic edits with diffs",
      "Model choice under the hood"
    ],
    "weaknesses": [
      "Can over-edit without explicit scope",
      "Subscription cost",
      "Dependent on underlying model choice"
    ],
    "bestFor": "Multi-file feature work inside an editor, refactors with review",
    "pricing": "Subscription: ~$20/mo Pro, free tier limited",
    "speed": "Fast for edits; agent tasks take longer",
    "access": "Cursor editor (VS Code fork)",
    "agentic": "Strong for an IDE tool",
    "multimodal": "Text/code, image context",
    "alternatives": "GitHub Copilot, Windsurf, Cline",
    "tips": [
      "State intent and file scope; don't paste large context manually.",
      "One task per prompt; use its plan/diff review before accepting."
    ],
    "good": "Add rate limiting to the /api/upload route. Only touch middleware/ and that route. Show the diff before applying.",
    "bad": "Improve security across the codebase.",
    "origin": "Anysphere - San Francisco, USA",
    "tunedFor": "Agent-style IDE editing with repo-aware retrieval and multi-file diffs",
    "pricingIn": null,
    "pricingOut": null,
    "pricingUnit": "subscription-based",
    "released": "2023"
  },
  "grok-4": {
    "name": "Grok 4",
    "vendor": "xAI",
    "archetype": "reasoning",
    "context": "256K tokens",
    "behavior": "Reasoning-first frontier model with tool use. Treats prompts as goal specifications; benefits from constraints and evaluation criteria rather than procedures.",
    "strengths": [
      "Frontier reasoning",
      "Tool use",
      "Realtime X/Twitter data access"
    ],
    "weaknesses": [
      "Premium pricing",
      "Fewer integrations than peers"
    ],
    "bestFor": "Reasoning-heavy tasks needing current events/social data, tool-use chains",
    "pricing": "~$3 in / $15 out per 1M tokens (verify current pricing)",
    "speed": "Moderate",
    "access": "xAI API, X (Premium+)",
    "agentic": "Strong with tools",
    "multimodal": "Text, image",
    "alternatives": "o1, Claude Opus 4",
    "tips": [
      "Give success criteria; it will pick its own method.",
      "Good fit for research + code combos (docs lookup then implement)."
    ],
    "good": "Implement a rate limiter. Success criteria: passes these 5 test cases, O(1) memory per client, no external deps.",
    "bad": "Please implement a rate limiter step by step, first read about rate limiting...",
    "origin": "xAI - Palo Alto, USA",
    "tunedFor": "Reasoning-first responses with tool use and realtime X/Twitter data",
    "pricingIn": 3.0,
    "pricingOut": 15.0,
    "pricingUnit": "USD per 1M tokens (list price, approx)",
    "released": "July 2025"
  },
  "command-r-plus": {
    "name": "Command R+",
    "vendor": "Cohere",
    "archetype": "standard",
    "context": "128K tokens",
    "behavior": "RAG- and tooling-oriented model. Very faithful to provided documents; tends to ground answers in supplied context over its own knowledge. Cite-based style.",
    "strengths": [
      "Best-in-class RAG grounding",
      "Inline citations",
      "Strong tool/API calling"
    ],
    "weaknesses": [
      "Less creative",
      "Not aimed at casual chat"
    ],
    "bestFor": "Document Q&A, RAG pipelines, enterprise search, tool orchestration",
    "pricing": "~$2.50 in / $10 out per 1M tokens (verify current pricing)",
    "speed": "Fast",
    "access": "Cohere API, major cloud marketplaces",
    "agentic": "Strong tool-calling focus",
    "multimodal": "Text only",
    "alternatives": "GPT-4o, Mistral Large",
    "tips": [
      "Put authoritative context in the prompt; it will stick to it.",
      "Ask for grounded answers with citations when fact-sensitivity matters."
    ],
    "good": "Using ONLY the API docs below, write a client for the /jobs endpoint. Cite the doc lines you relied on.",
    "bad": "Write a client for the /jobs endpoint. (docs not provided)",
    "origin": "Cohere - Toronto, Canada",
    "tunedFor": "Retrieval-augmented generation, inline citations, and tool/API orchestration for enterprises",
    "pricingIn": 2.5,
    "pricingOut": 10.0,
    "pricingUnit": "USD per 1M tokens (list price, approx)",
    "released": "April 2024"
  }
};
