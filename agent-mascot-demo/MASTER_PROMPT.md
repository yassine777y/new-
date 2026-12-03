# 📋 Master Prompt — بناء شخصية 3D AI Mascot تفاعلية متكاملة (إضافة لتطبيق/حل قائم)

> **الهدف:** هذا الـ Prompt احترافي وكامل. انسخه بالكامل وأعطه لأي AI مساعد (ChatGPT / Claude / Gemini) ليُنشئ لك **وحدة (module) شخصية 3D AI Mascot** متكاملة تُدمَج كـ **ميزة إضافية داخل تطبيق/حل (app) قائم بالفعل** — تتفاعل مع كل إجابة + صوت حقيقي.

---

## 0) السياق المهم جداً ⚠️ — إضافة لتطبيق/حل قائم

**هذه الشخصية ليست تطبيقاً مستقلاً (standalone).** إنها **ميزة/وحدة (feature module) تُضاف إلى تطبيق/حل (app solution) قائم بالفعل**. لذلك:

- ابنِها كـ **مكوّن قابل للدمج (embeddable / drop-in component)**، لا كشاشة كاملة تستولي على واجهة التطبيق المضيف.
- يجب أن **لا تتعارض** مع تصميم التطبيق المضيف: استخدم **CSS encapsulated** (scoped class prefix مثل `kido-` أو CSS Modules / Shadow DOM) حتى لا تتسرب أنماطك إلى بقية التطبيق ولا تتسرب أنماط التطبيق إليك.
- يجب أن **لا تلوّث الـ global scope** إلا عبر الـ API المُعلَن (`window.mascotController`). كل متغيرات Three.js يجب أن تبقى داخل الـ module.
- يجب أن **يُنظَّف كل شيء عند الإزالة** (`dispose()`): renderer, geometries, materials, textures, event listeners, `ResizeObserver`, `requestAnimationFrame` — حتى لا تُسبّب تسرب ذاكرة (memory leak) في التطبيق المضيف.
- يجب أن تعمل **خارج الصندوق بأقل تكامل ممكن**: مثلاً سطر واحد مثل `<div id="kido-mascot"></div>` + استدعاء `initMascot('#kido-mascot')` يكفي لظهورها.
- اختر **نمط العرض** حسب سياق التطبيق المضيف (انظر القسم 7).

---

## 1) الهدف العام للمشروع

أريد إضافة **شخصية ثلاثية الأبعاد (3D AI Mascot)** اسمها **"Convenience Kid" / "Kido"** كـ **وحدة قابلة للدمج** داخل تطبيق/حل قائم. الشخصية:
- تُبنى **برمجياً (procedurally)** عبر Three.js (ليست موديل خارجي جاهز).
- **تتحرك وتتفاعل** مع كل إجابة من الـ AI Agent حسب المعنى (`emotion` + `animation`).
- **تتكلّم بصوت حقيقي** عبر Text-to-Speech (Web Speech API) مع مزامنة حركة الفم (lip-sync).
- **واجهة Dark Modern SaaS** ذاتية الاحتواء (self-contained) — مسرح 3D + لوحة محادثة، لكن **قابلة للدمج كقسم/لوحة** وليست استيلاءً على واجهة التطبيق كلها.
- تدعم **الإنجليزية والعربية (RTL)**.
- قابلة للتوسعة: يمكن ربطها بـ LLM حقيقي لاحقاً بدون إعادة كتابة الكود.
- **قابلة للدمج في أي تطبيق موجود** (React, Vue, vanilla JS، Electron، أو أي إطار) بأقل تعديل.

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

## 7) واجهة المستخدم (Dark Modern SaaS UI) — قابلة للدمج

> لأن هذه **إضافة لتطبيق قائم**، يجب أن تكون الواجهة **ذاتية الاحتواء (self-contained)** وأنماطها **scoped** (بادئة `kido-` أو CSS Modules) حتى لا تؤثر على تصميم التطبيق المضيف ولا تتأثر به.

### ثلاثة أنماط دمج (Embed Modes) — اختر الأنسب لسياق التطبيق المضيف:

1. **`section` (قسم/شاشة مدمجة):** يُحجز له مساحة داخل شاشة من شاشات التطبيق (مثلاً تبويب \"اسأل Kido\"). واجهة split كاملة (مسرح + محادثة). الأنسب للشاشات التعريفية داخل التطبيق (onboarding / help center).
2. **`docked` (مساعد جانبي):** لوحة محادثة + مسرح 3D صغير مثبّتة على جانب الواجهة (side rail / chat panel). الأنسب لـ SaaS apps / dashboards / admin panels.
3. **`floating` (مساعد عائم):** زر دائري صغير (FAB) يطفو فوق واجهة التطبيق، عند الضغط عليه ينفتح مسرح + محادثة. الأنسب للتطبيقات العامة/التجارية/الموبايل.

### العناصر المشتركة (في كل الأنماط):
- **شريط علوي مصغر (header):** شعار "Kido" + `provider-tag` + **زر JSON** + **زر Mute/Unmute 🔊** + زر إغلاق (في الأنماط docked/floating).
- **مسرح 3D (`kido-stage-panel`):**
  - أعلى يسار: pill حالة مباشرة (animation + emotion + voice bars أثناء الكلام).
  - أعلى يمين: شريط زوايا الكاميرا (`Front`/`3/4`/`Side`/`Back`/`Face`) + زر `Wireframe`.
  - أسفل: رصيف 8 أزرار حركة + تلميح "Drag to orbit 360°".
- **لوحة محادثة (`kido-chat-panel`):**
  - سجل الرسائل (RTL للعربية) مع chips قابلة للنقر لإعادة تشغيل animation/emotion.
  - شريط quick prompts.
  - composer (input + Send).
- **Toast** عائم للأخطاء/التأكيدات (scoped داخل الـ container).
- **Modal مرجعي** يعرض صورة الـ reference بجانب checklist (اختياري).

### الستايل (scoped):
- خلفية الـ container: `#07090f` مع تدرّجات radial برتقالية/زرقة خفيفة — **محصورة داخل الـ container فقط**.
- أسطح زجاجية (`backdrop-filter: blur`) للـ HUD.
- لون مميز (accent): `#ff6b1a`.
- خط: `Inter` + دعم `Noto Sans Arabic` — حمّلها داخل الـ module إن لزم.
- **متجاوب:** ديسكتوب split كامل (`100dvh` داخل الـ container)؛ موبايل (`max-width: 960px`) stack عمودي.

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

## 9) الـ API العام (Integration + Control)

### أ) دالة الدمج (Embed API) — للدخول إلى التطبيق المضيف
```ts
// تهيئة الـ mascot داخل أي عنصر في التطبيق المضيف
const mascot = initMascot(container: string | HTMLElement, options?: {
  mode?: 'section' | 'docked' | 'floating';   // نمط العرض
  provider?: AgentProvider;                    // Mock افتراضياً، أو LLM حقيقي
  voiceEnabled?: boolean;                      // صوت مفعّل افتراضياً
  theme?: 'dark' | 'light';                    // تكيّف مع التطبيق المضيف
  accent?: string;                             // لون مميز مخصص
  onStateChange?: (snap: ControllerSnapshot) => void;
}): MascotHandle;

mascot.dispose();   // تنظيف كامل عند الإزالة من التطبيق المضيف (إلزامي)
```
- **يجب أن تعمل بأقل تكامل:** `<div id="kido-mascot"></div>` + `initMascot('#kido-mascot')` يكفي.
- `dispose()` ينظّف renderer/geometries/materials/textures/listeners/RAF — **بدون تسرب ذاكرة**.

### ب) الـ Controller العام — مكشوف على `window.mascotController` أيضاً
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
- **يجب أن يُبنى كـ module قابل للدمج** — عبر Vite **library mode** (`build.lib`) لإنتاج `kido-mascot.js` (UMD/IIFE) قابل للتحميل في أي تطبيق، بالإضافة إلى نسخة demo standalone.
- **CSS scoped:** بادئة `kido-` (أو CSS Modules) حتى لا تتسرب الأنماط للتطبيق المضيف.
- `base: './'` في Vite (مسارات نسبية) + `.nojekyll` للنشر على GitHub Pages (للنسخة demo).

---

## 11) القيود المهمة

1. **لا تستخدم موديل 3D خارجي جاهز** — ابنِ الشخصية برمجياً (procedural geometry).
2. **حافظ على هوية الشخصية** (ألوان، ملابس، أقراط) عبر كل الحركات والانفعالات.
3. **النعل لا يغرق في الأرض** في أي وضعية (`ShoeMinY >= 0`).
4. **التزامن الكامل:** الصوت + lip-sync + الحركة + الانفعال كلها تبدأ وتنتهي معاً.
5. **ثنائية اللغة:** كل النصوص (إجابات الـ Agent، labels الأزرار) إنجليزية + عربية مع RTL.
6. **البناء نظيف:** صفر أخطاء TypeScript، صفر قمم NaN، الـ GLB صالح.
7. **هذه إضافة لتطبيق قائم — لا تستولِ على الواجهة:** ابنِها كـ module قابل للدمج، وCSS scoped، و`dispose()` نظيف بدون تسرب ذاكرة.
8. **لا تلمس أو تكسر ملفات/حالة التطبيق المضيف** — الـ module يُضاف جنبها فقط، ولا يلمس global state/shared stores.

---

## 12) تعليمات التشغيل

```bash
npm install
npm run dev        # تطوير / معاينة demo على http://localhost:5173
npm run build      # بناء الإنتاج (demo standalone + library bundle للدمج)
npm run preview    # معاينة البناء
```

### دمج الـ mascot داخل تطبيق قائم (مثال):

**خيار A — تطبيق React/Vue قائم:**
```tsx
// استيراد كـ React component داخل أي شاشة من تطبيقك
import { KidoMascot } from 'kido-mascot';

export function HelpScreen() {
  return (
    <KidoMascot
      mode="section"
      voiceEnabled
      onStateChange={(s) => console.log('mascot:', s.animation, s.emotion)}
    />
  );
}
// عند unmount: الـ component ينظّف نفسه تلقائياً (dispose) — بدون تسرب ذاكرة
```

**خيار B — تطبيق vanilla / Electron / desktop app:**
```html
<!-- 1) حاوية في أي شاشة/واجهة من تطبيقك -->
<div id="kido-mascot" style="width: 100%; height: 520px;"></div>

<!-- 2) حمّل الـ bundle -->
<script src="/assets/kido-mascot.js"></script>

<!-- 3) شغّل -->
<script>
  const mascot = Kido.initMascot('#kido-mascot', {
    mode: 'section',
    voiceEnabled: true,
    onStateChange: (s) => console.log('mascot:', s.animation, s.emotion),
  });
  // mascot.dispose();   // عند مغادرة الشاشة — تنظيف كامل
</script>
```

---

## ✅ المخرج المتوقع

**وحدة (module) قابلة للدمج** تُضاف لتطبيق/حل قائم بالفعل:
- شخصية 3D برمجية "Convenience Kid" بمواصفات دقيقة.
- تتفاعل حركياً وانفعالياً مع كل إجابة (`{ answer, emotion, animation }`).
- **تتكلّم بصوت حقيقي** (Web Speech API) مع lip-sync متزامن وزر كتم.
- **تُدمَج في أي تطبيق موجود** (section / docked / floating) بأقل تكامل + `dispose()` نظيف.
- واجهة Dark SaaS متجاوبة EN/AR، أنماط scoped لا تؤثر على التطبيق المضيف.
- قابل للتوسعة بـ LLM حقيقي.
- قابل للنشر كـ static (GitHub Pages / أي CDN) + library bundle للدمج.
- واجهة Dark SaaS متجاوبة EN/AR.
- قابل للتوسعة بـ LLM حقيقي.
- قابل للنشر كـ static (GitHub Pages / أي CDN).

---

**انسخ كل ما سبق وأعطه للـ AI ليُنتج المشروع كاملاً.**
