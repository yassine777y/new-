# 📋 Master Prompt — بناء شخصية 3D AI Mascot تفاعلية متكاملة

> **الهدف:** هذا الـ Prompt احترافي وكامل. انسخه بالكامل وأعطه لأي AI مساعد (ChatGPT / Claude / Gemini) ليُنشئ لك مشروع **3D AI Mascot** متكامل يتفاعل مع كل إجابة + صوت حقيقي.

---

## 1) الهدف العام للمشروع

أريد بناء **تطبيق ويب تفاعلي** يحتوي على **شخصية ثلاثية الأبعاد (3D AI Mascot)** اسمها **"Convenience Kid" / "Kido"**. الشخصية:
- تُبنى **برمجياً (procedurally)** عبر Three.js (ليست موديل خارجي جاهز).
- **تتحرك وتتفاعل** مع كل إجابة من الـ AI Agent حسب المعنى (`emotion` + `animation`).
- **تتكلّم بصوت حقيقي** عبر Text-to-Speech (Web Speech API) مع مزامنة حركة الفم (lip-sync).
- واجهة **Dark Modern SaaS** تقسم الشاشة: مسرح 3D (يسار) + لوحة محادثة (يمين).
- تدعم **الإنجليزية والعربية (RTL)**.
- قابلة للتوسعة: يمكن ربطها بـ LLM حقيقي لاحقاً بدون إعادة كتابة الكود.

---

## 2) مواصفات الشخصية (Visual Identity)

بنِ الشخصية برمجياً بهذه المواصفات الدقيقة:

### القياسات والنسب
- **نسبة الرأس:** ~4.2 إلى 4.5 رأس (chibi / vinyl-toy silhouette) — رأس كبير بالنسبة للجسم.
- **الارتفاع الكلي:** ~1.60m، القاع عند `y = 0` (نعل الحذاء)، الورك عند `y = 0.67`، مركز الرأس عند `y = 1.37`.
- **اتجاه المواجهة:** الشخصية تواجه `+Z` (نحو الكاميرا الافتراضية).
- **الشبكة (mesh):** ~60 جزء (mesh)، ~43,500 مثلث (triangle)، **صفر** قمم NaN، والنعل يبقى فوق الأرض (`ShoeMinY >= 0`) في كل وضعية حركة.

### الألوان والخامات (PBR Matte Materials)
كل الخامات **matte** (غير لامعة) باستثناء العيون:

| الجزء | اللون (HEX) | ملاحظة |
|---|---|---|
| الجلد (بشرة) | `#AC4E22` | terracotta-brown دافئ |
| الشعر (buzz-cut cap) | `#19191B` | أسود فحمي، خط شعر مستقيم |
| القميص البرتقالي | `#F56416` | T-shirt بأكمام قصيرة |
| أسوار القميص السوداء | `#1A1A1D` | ribbed cuffs |
| القميص الداخلي (كريمي) | `#E8D5BC` | long-sleeve undershirt |
| البنطال | `#1F2024` | charcoal-black واسع |
| الأحذية | `#DE5E19` | برتقالي + أبيض |
| العيون | `#131212` | لامعة (glossy) |
| الأقراط | أبيض | مسمار سداسي (hexagonal stud) مزدوج في كل أذن |

### تفاصيل الوجه
- عيون داكنة بسيطة + حواجب أفقية سميكة.
- أنف خفيف + **فم قابل للتشكيل (morphable pill mouth)** يتحرك أثناء الكلام (lip-sync).
- أذنان دائريتان، كل أذن فيها **قرطين أبيضين سداسيين** على الحافة السفلية الخارجية.

### الأحذية
- أحذية برتقالية مع **white toe cap** + **white foxing midsole** + **4 أربطة (laces) أفقية بيضاء**.

---

## 3) البيئة الثلاثية الأبعاد (Studio Stage)

بنِ مسرح استوديو احترافي:

- **الإضاءة:** ثلاثية النقاط (three-point lighting):
  - **Key light** دافئة (`#fff4e8`, 2.2) مع ظلال (`PCFSoftShadowMap`, 2048×2048).
  - **Fill light** باردة (`#b4d0ff`, 0.68).
  - **Warm rim** برتقالي (`#ff9a52`) + **Cool rim** أزرق (`#60a5fa`) لفصل الشخصية عن الخلفية الداكنة.
  - **Hemisphere light** (`#fff5ec` / `#1a2033`, 0.68).
- **البيئة (IBL):** `RoomEnvironment` عبر `PMREMGenerator` لانعكاسات ناعمة (`environmentIntensity: 0.44`).
- **الأرضية:**
  - `ShadowMaterial` لالتقاط ظل التلامس (contact shadow).
  - **قاعدة (plinth)** أسطوانية داكنة (`#111520`, matte).
  - **حلقة شعرية (hairline ring)** برتقالية حول القاعدة.
  - **هالة (aura) دائرية** تحت القاعدة **تتغير لونها حسب الانفعال (emotion)** — ناعمة انتقالية (lerp).
- **الكاميرا:** `PerspectiveCamera` (fov 34°) مع `OrbitControls`:
  - dampingFactor 0.07، لا pan، minDistance 0.85، maxDistance 4.6.
  - 5 **camera presets** بانتقال سلس (lerp): `front` / `threeQuarter` / `side` / `back` / `face`.
- **الرندر:** `ACESFilmicToneMapping`, exposure 1.06, `SRGBColorSpace`, antialias, pixel ratio ≤ 2.
- **تتبع النظر (gaze tracking):** العيون تتبع مؤشر الماوس على المسرح (`pointermove`).

---

## 4) نظام الحركة — 8 Animation States

بنِ `CharacterAnimationController` يقود **8 حالات حركة سلسة** مع:
- **خمود أُسي (exponential damping)** للانتقالات الناعمة.
- **رمشة تلقائية (auto blink)** + يدوية.
- **تتبع النظر (gaze)**.
- **طبقة انفعال (emotion overlay)** فوق الحركة.
- **lip-sync أثناء الكلام** (تحريك الفم).
- **تعويض انخفاض الورك** عند ثني الركبة (حتى لا يغرق الحذاء في الأرض).

### الحالات الثمانية:

| الحالة | الاستخدام | الانفعال المرتبط |
|---|---|---|
| `idle` | الوقوف الافتراضي (تنفس خفيف) | `neutral` |
| `blink` | رمشة واضحة | `neutral` |
| `happy` | فرح/شكر | `happy` |
| `thinking` | تفكير (يد قرب الذقن) | `thinking` |
| `explaining` | شرح/تكلم + lip-sync | `explaining` |
| `sorry` | اعتذار/طلب مستحيل | `sorry` |
| `wave` | ترحيب/تحية | `happy` |
| `listening` | استماع للمستخدم يكتب | `neutral` |

### قواعد الحركة الدقيقة:
- اليد في `wave` ترفرف **بجانب الوجه نحو الأمام** (`Z = +0.15`) وليس خلف الكتف.
- اليد في `thinking` تستقر **قرب الذقن** (`~y = 1.11`, `z = 0.24`).
- في `sorry`، **لا يغرق الحذاء** تحت الأرض (`ShoeMinY >= 0`).
- الكاحل يعاكس دوران الورك+الركبة: `ankle = -(hipX + kneeX)`.

---

## 5) نظام التفاعل مع الـ AI Agent (Reactivity) ⭐

**هذا هو قلب المشروع:** كل إجابة من الـ Agent تُحرّك الشخصية فوراً.

### عقد البيانات (Response Contract)
الـ Agent يُرجع دائماً هذا الـ JSON المنظّم:

```json
{
  "answer": "نص الإجابة (EN أو AR)",
  "emotion": "happy | sorry | thinking | explaining | neutral",
  "animation": "idle | wave | listening | thinking | explaining | happy | sorry | blink",
  "intent": "greeting | build_website | gratitude | impossible | thinking_analysis | ...",
  "confidence": 0.94,
  "suggestedFollowUps": ["..."]
}
```

### تدفق التفاعل (Flow)
1. المستخدم يكتب رسالة → الشخصية تدخل `listening`.
2. عند الإرسال → الشخصية تدخل `thinking` (تفكير).
3. الـ Agent يُرجع `{ answer, emotion, animation }`.
4. الشخصية **فوراً**:
   - تنتقل لـ `animation` المُرجَعة.
   - تُطبّق `emotion` على الوجه وهالة الأرضية.
   - `setSpeaking(true)` → **lip-sync الفم + تشغيل الصوت**.
5. بعد انتهاء الصوت → `setSpeaking(false)` → العودة لـ `idle`.

### جدول نوايا (Intents) مثالي:

| Intent | emotion | animation | متى؟ |
|---|---|---|---|
| `greeting` | happy | wave | "Hi" / "مرحبا" |
| `gratitude` | happy | happy | "Thank you" / "شكرا" |
| `build_website` | explaining | explaining | "كيف أبني موقع؟" |
| `impossible` | sorry | sorry | طلب مستحيل |
| `thinking_analysis` | thinking | thinking | "ما رأيك؟" / سؤال تحليلي |
| `api_extensibility` | explaining | explaining | "كيف أربط LLM؟" |
| `identity` | explaining | explaining | "من أنت؟" |
| `general` | explaining/neutral | explaining/idle | باقي الأسئلة |

### واجهة قابلة للتوسعة (AgentProvider)
```ts
interface AgentProvider {
  respond(input: string, history: ChatMessage[]): Promise<AgentResponse>;
}
```
- `MockAgentProvider` للعرض التجريبي (قواعد بسيطة/regex ثنائية اللغة).
- `HttpAgentProvider` لاحقاً لربط LLM حقيقي — **بدون تعديل مشهد الـ 3D**.
- `AgentService` (facade singleton) قابل للتبديل عبر `setProvider()`.

---

## 6) نظام الصوت (Voice / TTS) 🔊

أضف **صوتاً حقيقياً** للشخصية باستخدام **Web Speech API** (`window.speechSynthesis`) — مجاني، بلا API key، يدعم العربية والإنجليزية، ويعمل مباشرة في المتصفح.

### الميزات المطلوبة:
1. **تشغيل تلقائي:** عند وصول إجابة الـ Agent، يُقرأ `answer` بصوت عالٍ.
2. **كشف اللغة (auto-detect):** إذا كان النص عربياً (`/[\u0600-\u06FF]/`) → `lang = 'ar-SA'` (أو `ar-MA`)؛ إنجليزي → `lang = 'en-US'`.
3. **اختيار الصوت:** ابحث في `speechSynthesis.getVoices()` عن صوت يطابق اللغة (تفضيل أصوات طبيعية).
4. **مزامنة lip-sync:** عند `speak.start` → `controller.setSpeaking(true)`؛ عند `speak.end` → `controller.setSpeaking(false)`. هذا يجعل **الفم يتحرك بالضبط مع الصوت**.
5. **زر كتم/تشغيل (Mute/Unmute):** في رأس لوحة المحادثة:
   - عند الكتم: `speechSynthesis.cancel()` فوراً ولا يُشغّل صوت جديد.
   - حالة الزر محفوظة (toggle) مع أيقونة `Volume2` / `VolumeX`.
6. **إيقاف محادثة سابقة:** قبل تشغيل جملة جديدة، `speechSynthesis.cancel()` لتجنب التداخل.
7. **حدّ السرعة (rate):** عربي `~0.92`، إنجليزي `~1.0`؛ pitch ثابت.
8. **معالجة الدعم:** إذا لم يدعم المتصفح `speechSynthesis`، تابع العمل بصمت (الصورة تتحرك بلا صوت) مع تعطيل زر الصوت.

### مثال كود مرجعي:
```ts
function detectLang(text: string): string {
  return /[\u0600-\u06FF]/.test(text) ? 'ar-SA' : 'en-US';
}

function speakAnswer(text: string, opts: {
  enabled: boolean;
  onSpeakStart: () => void;
  onSpeakEnd: () => void;
}) {
  if (!opts.enabled || !('speechSynthesis' in window)) {
    opts.onSpeakEnd();
    return;
  }
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = detectLang(text);
  u.rate = u.lang.startsWith('ar') ? 0.92 : 1.0;
  u.onstart = () => opts.onSpeakStart();
  u.onend = () => opts.onSpeakEnd();
  // اختر صوت مطابق إن وُجد
  const voices = window.speechSynthesis.getVoices();
  const match = voices.find(v => v.lang.startsWith(u.lang.slice(0, 2)));
  if (match) u.voice = match;
  window.speechSynthesis.speak(u);
}
```

> **بديل اختياري للجودة العالية:** بدل Web Speech API، يمكن استدعاء Cloud TTS (OpenAI TTS / Google Cloud TTS / ElevenLabs) عبر `HttpAgentProvider` — لكن ذلك يتطلب API key واتصال خادم. ابدأ بـ Web Speech API أولاً.

---

## 7) واجهة المستخدم (Dark Modern SaaS UI)

### التقسيم:
- **شريط علوي (Top Bar):** شعار "Kido Studio" + أزرار: `Reference` / `Import GLB` / `Export GLB`.
- **شبكة رئيسية (`workspace-grid`):**
  - **يسار (`stage-panel`):** مسرح 3D + HUD:
    - أعلى يسار: pill حالة مباشرة (animation + emotion + voice bars أثناء الكلام).
    - أعلى يمين: شريط زوايا الكاميرا (`Front`/`3/4`/`Side`/`Back`/`Face`) + زر `Wireframe`.
    - أسفل: رصيف 8 أزرار حركة + تلميح "Drag to orbit 360°".
  - **يمين (`chat-panel`):**
    - رأس: هوية الـ Agent + `provider-tag` + **زر JSON** + **زر Mute/Unmute 🔊**.
    - سجل الرسائل (RTL للعربية) مع chips قابلة للنقر لإعادة تشغيل animation/emotion.
    - شريط quick prompts.
    - composer (input + Send).
- **Toast** عائم للأخطاء/التأكيدات.
- **Modal مرجعي** يعرض صورة الـ reference بجانب checklist.

### الستايل:
- خلفية: `#07090f` مع تدرّجات radial برتقالية/زرقة خفيفة.
- أسطح زجاجية (`backdrop-filter: blur`) للـ HUD.
- لون مميز (accent): `#ff6b1a`.
- خط: `Inter` + دعم `Noto Sans Arabic`.
- **متجاوب:** ديسكتوب split كامل (`100dvh`)؛ موبايل (`max-width: 960px`) stack عمودي.

---

## 8) التصدير والاستيراد (GLB I/O)

- **تصدير:** زر يصدّر الشخصية كـ `.glb` ثنائي عبر `GLTFExporter`.
- **استيراد:** زر يحمّل `.glb`/`.gltf` خارجي عبر `GLTFLoader`:
  - يُخفي الشخصية البرمجية ويعرض الموديل المستورد.
  - يُطبّق `AnimationMixer` إن وُجدت أنيميشن كليبس.
  - يُطبّق wireframe إن كان مفعّلاً.
  - يُطبيع (normalize) الموديل لارتفاع 1.65m مركز عند `y = 0`.
  - زر "Restore Kido" للرجوع للشخصية البرمجية.

---

## 9) الـ API العام (Global JS API)

اكشف الـ controller على `window.mascotController`:
```ts
window.mascotController = {
  setState(animation, durationMs?),   // تغيير الحركة
  setEmotion(emotion),                // تغيير الانفعال
  triggerBlink(),                     // رمشة يدوية
  setSpeaking(bool),                  // تشغيل/إيقاف lip-sync
  setCameraPreset(preset),            // زاوية الكاميرا
  setWireframe(bool),                 // wireframe
  exportGLB(),                        // تصدير GLB
  getState(),                         // قراءة الحالة الحالية
};
```

---

## 10) التقنيات (Tech Stack)

- **React 19** + **Vite 6** + **TypeScript 5.7** (strict, `noUnusedLocals`).
- **Three.js 0.172** + `OrbitControls` + `RoomEnvironment` + `GLTFExporter` + `GLTFLoader`.
- **lucide-react** للأيقونات.
- **Web Speech API** (`window.speechSynthesis`) للصوت.
- البناء يجب أن ينجح: `tsc -b && vite build` بدون أخطاء، و`npm run typecheck` نظيف.
- `base: './'` في Vite (مسارات نسبية) + `.nojekyll` للنشر على GitHub Pages.

---

## 11) القيود المهمة

1. **لا تستخدم موديل 3D خارجي جاهز** — ابنِ الشخصية برمجياً (procedural geometry).
2. **حافظ على هوية الشخصية** (ألوان، ملابس، أقراط) عبر كل الحركات والانفعالات.
3. **النعل لا يغرق في الأرض** في أي وضعية (`ShoeMinY >= 0`).
4. **التزامن الكامل:** الصوت + lip-sync + الحركة + الانفعال كلها تبدأ وتنتهي معاً.
5. **ثنائية اللغة:** كل النصوص (إجابات الـ Agent، labels الأزرار) إنجليزية + عربية مع RTL.
6. **البناء نظيف:** صفر أخطاء TypeScript، صفر قمم NaN، الـ GLB صالح.

---

## 12) تعليمات التشغيل

```bash
npm install
npm run dev        # تطوير على http://localhost:5173
npm run build      # بناء الإنتاج إلى dist/
npm run preview    # معاينة البناء
```

---

## ✅ المخرج المتوقع

مشروع ويب متكامل:
- شخصية 3D برمجية "Convenience Kid" بمواصفات دقيقة.
- تتفاعل حركياً وانفعالياً مع كل إجابة (`{ answer, emotion, animation }`).
- **تتكلّم بصوت حقيقي** (Web Speech API) مع lip-sync متزامن وزر كتم.
- واجهة Dark SaaS متجاوبة EN/AR.
- قابل للتوسعة بـ LLM حقيقي.
- قابل للنشر كـ static (GitHub Pages / أي CDN).

---

**انسخ كل ما سبق وأعطه للـ AI ليُنتج المشروع كاملاً.**
