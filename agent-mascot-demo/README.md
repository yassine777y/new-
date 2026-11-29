# Kido Studio — 3D AI Mascot Interactive Demo

An interactive standalone prototype showcasing a future AI Agent represented by a stylized, real-time 3D character (**Convenience Kid**) that visually reacts to conversations with smooth body animations and expressive facial transitions.

## Features

- **Procedural 3D Character (`src/three/buildCharacter.ts`)** — Sculpted Three.js geometry matched to `references/character-reference.png` (oversized stylized head, terracotta matte skin, beveled buzz-cut hair cap, sculpted ears with double faceted white hexagonal stud earrings, minimalist dark eyes & articulated eyebrows, morphable 3D mouth, orange T-shirt with black ribbed sleeve cuffs, cream long undersleeves, baggy matte black pants, and orange & white laced sneakers).
- **Smooth 8-State Animation System (`src/three/animationController.ts`)** — Frame-rate-independent exponential damping across:
  1. `idle` — natural breathing and subtle weight shift
  2. `blink` — automatic + on-demand eye blinking
  3. `happy` — warm smile, lifted brows, buoyant bounce
  4. `thinking` — hand-to-chin pose, thoughtful head tilt & gaze
  5. `explaining` — conversational hand gestures with talking lip-sync
  6. `sorry` — empathetic brow tilt, apologetic curve & gentle head shake
  7. `wave` — friendly greeting wave & warm smile
  8. `listening` — attentive forward lean & subtle focus nods while the user types
- **GLB / GLTF Export & Import (`src/three/glbIO.ts`)** — Export the procedural character as a binary `.glb` (`GLTFExporter`) or load any custom `.glb`/`.gltf` model (`GLTFLoader`) onto the studio stage.
- **Extensible AI Agent Layer (`src/agent/`)** — Ships with a bilingual (English + Arabic) `MockAgentProvider` returning structured `{ answer, emotion, animation }` payloads, plus `HttpAgentProvider` ready to plug into any real LLM backend later.
- **Responsive Dark Modern SaaS UI** — Works across desktop and mobile with 360° OrbitControls, turnaround camera presets (`Front`, `3/4`, `Side`, `Back`, `Face`), wireframe showcase toggle, and live JSON payload inspector.

## Getting Started

```bash
cd agent-mascot-demo
npm install
npm run dev
```

## JavaScript Animation Controller API

The live controller is exposed on `window.mascotController` for direct scripting and testing:

```js
window.mascotController.setState('wave');
window.mascotController.setState('thinking');
window.mascotController.setState('explaining');
window.mascotController.setState('happy');
window.mascotController.setState('sorry');
window.mascotController.setState('listening');
window.mascotController.triggerBlink();
window.mascotController.setCameraPreset('face');
window.mascotController.setWireframe(true);
window.mascotController.exportGLB();
```

## Connecting a Real LLM API Later

Swap `MockAgentProvider` for `HttpAgentProvider` in `src/agent/agentService.ts`:

```ts
import { agentService } from './agent/agentService';
import { HttpAgentProvider } from './agent/apiAgent';

agentService.setProvider(
  new HttpAgentProvider({
    endpointUrl: 'https://your-api.example.com/chat',
    apiKey: import.meta.env.VITE_AGENT_API_KEY,
  }),
);
```

Your backend only needs to return JSON matching `{ answer, emotion, animation }`.
