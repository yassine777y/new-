import type { AgentResponse, AnimationState, ChatMessage, EmotionState } from '../types/mascot';
import type { AgentProvider } from './types';

interface IntentRule {
  id: string;
  patterns: RegExp[];
  emotion: EmotionState;
  animation: AnimationState;
  enAnswer: string;
  arAnswer: string;
  followUps: string[];
}

function isArabicText(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

const INTENT_RULES: IntentRule[] = [
  {
    id: 'impossible_boundary',
    patterns: [
      /\bimpossible\b/i,
      /\btime\s*travel\b/i,
      /\bpredict\b.*\b(lottery|future|stock)\b/i,
      /\bhack\b/i,
      /\bbreak\s+(physics|laws)\b/i,
      /\bteleport\b/i,
      /\bread\s+my\s+mind\b/i,
      /مستحيل/,
      /اختراق|اخترق/,
      /السفر عبر الزمن/,
      /لا يمكن/,
    ],
    emotion: 'sorry',
    animation: 'sorry',
    enAnswer:
      "I'm really sorry, I can't do something impossible like breaking physics, accessing private systems, or predicting the future. I work best on practical tasks — like explaining concepts, planning web projects, brainstorming ideas, or guiding you step by step!",
    arAnswer:
      'أعتذر بصدق، لا أستطيع تنفيذ أمور مستحيلة أو تتجاوز حدود قدراتي مثل خرق القوانين الفيزيائية أو التنبؤ بالغيب أو الوصول لأنظمة خاصة. لكن يسعدني جداً مساعدتك في المهام العملية مثل شرح المفاهيم، تخطيط المشاريع، أو بناء التطبيقات خطوة بخطوة!',
    followUps: ['How can I build a website?', 'What can you do?'],
  },
  {
    id: 'gratitude_praise',
    patterns: [
      /\bthank(s|\s+you)?\b/i,
      /\bappreciate\b/i,
      /\bawesome\b|\bamazing\b|\bgreat\s+job\b|\blove\s+(this|it|you)\b|\bwell\s+done\b/i,
      /شكر[اً|ا]?/,
      /ممتاز|رائع|أحسنت|يعطيك العافية|مشكور/,
    ],
    emotion: 'happy',
    animation: 'happy',
    enAnswer:
      "You're very welcome! I'm really glad that helped. Whenever you want to explore another idea or test a new interaction, I'm right here!",
    arAnswer:
      'على الرحب والسعة! سعيد جداً أنني تمكنت من مساعدتك. في أي وقت تحتاج فيه لشرح أو فكرة جديدة، أنا هنا دائماً!',
    followUps: ['How can I build a website?', 'What makes a great 3D AI mascot?'],
  },
  {
    id: 'greeting',
    patterns: [
      /^(hi|hello|hey|yo|hiya|greetings|good\s+(morning|afternoon|evening))\b/i,
      /^(مرحبا|مرحباً|أهلا|أهلاً|السلام عليكم|هلا|سلام)/,
    ],
    emotion: 'happy',
    animation: 'wave',
    enAnswer:
      "Hey there! I'm Kido, your interactive 3D AI Mascot. Ask me anything — like how to build a website, a tricky brainstorming question, or even something impossible — and watch how my expressions and body language respond in real time!",
    arAnswer:
      'أهلاً بك! أنا Kido، مساعدك الذكي بشخصية ثلاثية الأبعاد تفاعلية. اسألني أي سؤال — مثل كيفية بناء موقع ويب، أو سؤال للتفكير، أو حتى طلب مستحيل — وشاهد كيف تتفاعل حركاتي وتعابير وجهي مباشرة!',
    followUps: ['How can I build a website?', 'Can you do something impossible?', 'Thank you!'],
  },
  {
    id: 'build_website',
    patterns: [
      /\b(build|create|make|design)\b.*\b(website|web\s*app|site|landing\s*page|portfolio)\b/i,
      /\bhtml\b|\bcss\b|\breact\b|\bvite\b|\bthree\.?js\b/i,
      /(بناء|إنشاء|انشاء|تصميم|برمجة).*(موقع|ويب|صفحة|تطبيق)/,
      /كيف أبني موقع|كيف أنشئ موقع/,
    ],
    emotion: 'explaining',
    animation: 'explaining',
    enAnswer:
      'To build a modern website cleanly, break it into 4 focused steps:\n\n1. Define structure & goal — outline your hero section, key value, and user flow.\n2. Pick a crisp stack — React + TypeScript + Vite gives instant reloads and maintainable components.\n3. Style with clarity — establish a clean color system, clear typography hierarchy, and responsive layouts for desktop & mobile.\n4. Ship & iterate — test across screen sizes, optimize assets, and deploy on Vercel, Netlify, or Cloudflare Pages.',
    arAnswer:
      'لبناء موقع ويب احترافي بوضوح، قسّم العمل إلى 4 خطوات أساسية:\n\n1. تحديد الهدف والبنية — ارسم هيكل الصفحات وتجربة المستخدم أولاً.\n2. اختيار التقنيات المناسبة — React مع TypeScript وVite يمنحك سرعة تطوير وتنظيم عالٍ.\n3. تصميم واجهة متجاوبة — اعتمد نظام ألوان متناسق وتدرج خطوط واضح يعمل بسلاسة على الحاسوب والهاتف.\n4. الاختبار والنشر — تحقق من الأداء وسرعة التحميل ثم انشر الموقع على منصة مثل Vercel أو Netlify.',
    followUps: ['Thank you!', 'What makes a great 3D AI mascot?'],
  },
  {
    id: 'thinking_analysis',
    patterns: [
      /\bwhat\s+do\s+you\s+think\b/i,
      /\bcompare\b|\bpros\s+and\s+cons\b|\btrade-?offs?\b|\bstrategy\b|\bidea(s)?\b|\bfuture\b/i,
      /\bwhat\s+makes\s+a\s+great\b/i,
      /\bwhy\b/i,
      /ما رأيك|قارن|فكّر|فكر|مستقبل|أفضل طريقة|لماذا/,
    ],
    emotion: 'thinking',
    animation: 'thinking',
    enAnswer:
      "Hmm, that's a really thoughtful question! When designing a 3D AI Mascot product, the magic comes from three subtle layers working together: (1) unmistakable character silhouette and tactile matte lighting, (2) smooth state-blended body language & eye contact so transitions never feel robotic, and (3) a structured AI response contract (`{ answer, emotion, animation }`) that keeps visuals effortlessly synced with meaning.",
    arAnswer:
      'سؤال عميق يستحق التفكير! في منتج AI Agent بشخصية ثلاثية الأبعاد، سر التجربة المميزة يعتمد على ثلاثة عناصر متكاملة: (1) هوية بصرية واضحة للشخصية مع إضاءة وخامات Matte احترافية، (2) انتقالات حركة ناعمة وتعابير وجه طبيعية غير مفاجئة، و(3) بنية بيانات منظمة (`answer`, `emotion`, `animation`) تربط المعنى بالحركة بسلاسة.',
    followUps: ['How can I connect a real LLM API later?', 'Thank you!'],
  },
  {
    id: 'api_extensibility',
    patterns: [
      /\b(api|llm|openai|claude|gemini|backend|connect|real\s+ai|extend|extensible)\b/i,
      /ربط|توسيع|ذكاء اصطناعي حقيقي|API/i,
    ],
    emotion: 'explaining',
    animation: 'explaining',
    enAnswer:
      'This demo is already architected around a clean `AgentProvider` interface! Today it runs `MockAgentProvider`, and to connect a real LLM later you just configure `HttpAgentProvider` to request structured JSON `{ answer, emotion, animation }` from your backend — zero changes needed in the 3D scene or Animation Controller.',
    arAnswer:
      'تم تصميم النظام مسبقاً بواجهة `AgentProvider` نظيفة وقابلة للتوسّع! حالياً يعمل عبر `MockAgentProvider`، ولاحقاً يمكنك تفعيل `HttpAgentProvider` وربطه بأي نموذج LLM حقيقي يرجع JSON منظم يحتوي على `answer` و`emotion` و`animation` دون تعديل مشهد الـ 3D أو نظام الحركة.',
    followUps: ['Thank you!', 'Can you do something impossible?'],
  },
  {
    id: 'identity_capabilities',
    patterns: [
      /\bwho\s+are\s+you\b|\bwhat\s+are\s+you\b|\bwhat\s+can\s+you\s+do\b|\babout\s+you\b/i,
      /من أنت|من انت|ماذا تستطيع|وش تقدر|عرفني/,
    ],
    emotion: 'explaining',
    animation: 'explaining',
    enAnswer:
      "I'm a live 3D AI Mascot prototype! Instead of plain text bubbles, I'm rendered as a real-time 3D character you can orbit 360°, animate across 8 smooth states (Idle, Blink, Happy, Thinking, Explaining, Sorry, Wave, Listening), and even export or swap via GLB/GLTF.",
    arAnswer:
      'أنا نموذج أولي لـ AI Agent بشخصية ثلاثية الأبعاد حقيقية! بدلاً من واجهة محادثة نصية تقليدية، يمكنك تدويري بزاوية 360 درجة، ومشاهدة 8 حالات حركة سلسة (Idle, Blink, Happy, Thinking, Explaining, Sorry, Wave, Listening)، وحتى تصدير أو استيراد المجسم بصيغة GLB/GLTF.',
    followUps: ['How can I build a website?', 'What makes a great 3D AI mascot?'],
  },
];

/**
 * Deterministic bilingual Mock AI Agent returning structured `{ answer, emotion, animation }`
 * responses suitable for driving the 3D Animation Controller in real time.
 */
export class MockAgentProvider implements AgentProvider {
  public readonly id = 'mock-agent';
  public readonly name = 'Mock AI Agent (Structured Local)';

  public async respond(input: string, _history: ChatMessage[]): Promise<AgentResponse> {
    const started = performance.now();
    const trimmed = input.trim();
    const arabic = isArabicText(trimmed);

    // Realistic short thinking delay so the user sees the character enter the 'thinking' pose
    const delayMs = 620 + Math.min(380, trimmed.length * 6);
    await new Promise((resolve) => window.setTimeout(resolve, delayMs));

    for (const rule of INTENT_RULES) {
      if (rule.patterns.some((rx) => rx.test(trimmed))) {
        return {
          answer: arabic ? rule.arAnswer : rule.enAnswer,
          emotion: rule.emotion,
          animation: rule.animation,
          intent: rule.id,
          confidence: 0.94,
          suggestedFollowUps: rule.followUps,
          metadata: {
            provider: this.id,
            latencyMs: Math.round(performance.now() - started),
          },
        };
      }
    }

    // Check if the user asked a question vs general statement for smart neutral/explaining fallback
    const looksLikeQuestion = /[?؟]|^(how|what|when|where|can|could|should|do|does|is|are|كيف|ما|هل|متى|أين)/i.test(
      trimmed,
    );

    if (looksLikeQuestion) {
      return {
        answer: arabic
          ? `فهمت سؤالك حول «${trimmed}». في هذا العرض التجريبي أعمل بوضع Mock Agent منظّم يرجع الإجابة مع حالتها العاطفية وحركتها ثلاثية الأبعاد — جرّب سؤالي عن بناء موقع ويب، أو قل شكراً، أو اطلب شيئاً مستحيلاً لترى تفاعل جميع الحركات!`
          : `Great question about "${trimmed}"! In this interactive demo I'm running as a structured Mock AI Agent that pairs every answer with an emotion and 3D animation. Try asking "How can I build a website?", saying "Thank you!", or asking "Can you do something impossible?" to see all character reactions in action.`,
        emotion: 'explaining',
        animation: 'explaining',
        intent: 'general_question',
        confidence: 0.78,
        suggestedFollowUps: [
          'How can I build a website?',
          'Can you do something impossible?',
          'Thank you!',
        ],
        metadata: {
          provider: this.id,
          latencyMs: Math.round(performance.now() - started),
        },
      };
    }

    return {
      answer: arabic
        ? `وصلتني رسالتك: «${trimmed}». أنا مستمع ومتابع معك! يمكنك أيضاً تجربة أزرار الحركات أسفل الشخصية أو سؤالي أي سؤال لاختبار التفاعل الفوري.`
        : `Got it — "${trimmed}". I'm listening and right here with you! Feel free to ask a question or test any animation state directly from the stage dock.`,
      emotion: 'neutral',
      animation: 'idle',
      intent: 'general_statement',
      confidence: 0.75,
      suggestedFollowUps: ['Hi there!', 'How can I build a website?'],
      metadata: {
        provider: this.id,
        latencyMs: Math.round(performance.now() - started),
      },
    };
  }
}
