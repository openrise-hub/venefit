import type { Locale } from '../../lib/i18n.ts';

export interface LocalizedText {
  es: string;
  en: string;
}

export interface AnchorEdges {
  top?: boolean;
  right?: boolean;
  bottom?: boolean;
  left?: boolean;
}

export interface PlaneConfig {
  src: string;
  alt: LocalizedText;
  baseScale: number;
  scaleDelta: number;
  txStart: number;
  txEnd: number;
  tyStart: number;
  tyEnd: number;
  pointerX: number;
  pointerY: number;
  anchors: AnchorEdges;
}

export type CopyPocket = 'cover-thesis' | 'left' | 'right' | 'top-center' | 'finale';

export interface SceneConfig {
  id: 's1' | 's2' | 's3' | 's4' | 's5';
  zIndex: number;
  activeStart: number;
  activeEnd: number;
  motionStart: number;
  motionEnd: number;
  copyStart: number;
  copyEnd: number;
  pocket: CopyPocket;
  headline: LocalizedText;
  body: LocalizedText;
  scene: PlaneConfig;
  mid: PlaneConfig;
  near: PlaneConfig;
}

export type WipeDirection = 'rtl' | 'ltr' | 'btt';

export interface WipeConfig {
  id: 'w12' | 'w23' | 'w34' | 'w45';
  fromScene: SceneConfig['id'];
  toScene: SceneConfig['id'];
  zIndex: number;
  start: number;
  end: number;
  direction: WipeDirection;
  src: string;
}

export const COVER_TITLE_WINDOW = {
  fadeStart: 0.048,
  fadeEnd: 0.088,
  liftEnd: 0.095
} as const;

export function textFor(text: LocalizedText, locale: Locale): string {
  return text[locale];
}

export const LANDING_SCENES: readonly SceneConfig[] = [
  {
    id: 's1',
    zIndex: 10,
    activeStart: 0.0,
    activeEnd: 0.24,
    motionStart: 0.0,
    motionEnd: 0.24,
    copyStart: 0.075,
    copyEnd: 0.178,
    pocket: 'cover-thesis',
    headline: {
      es: 'Entrena atletas. Deja las hojas de cálculo atrás.',
      en: 'Coach athletes. Leave spreadsheets behind.'
    },
    body: {
      es: 'Mesociclos ordenados, pesos anteriores en un toque y toda tu sala lista desde el primer levantamiento.',
      en: 'Structured mesocycles, one-tap previous weights, and your entire floor ready from the first lift.'
    },
    scene: {
      src: '/landing/s1-scene.webp',
      alt: {
        es: 'Sala de entrenamiento de fuerza en hormigón oscuro con rack central y barra cargada',
        en: 'Dark concrete strength training studio with a central squat rack and loaded barbell'
      },
      baseScale: 1.07,
      scaleDelta: 0.05,
      txStart: 0,
      txEnd: 0,
      tyStart: 0.4,
      tyEnd: -1.4,
      pointerX: 0.45,
      pointerY: 0.32,
      anchors: { top: true, right: true, bottom: true, left: true }
    },
    mid: {
      src: '/landing/s1-mid.webp',
      alt: { es: '', en: '' },
      baseScale: 1.09,
      scaleDelta: 0.06,
      txStart: 0,
      txEnd: 1.4,
      tyStart: 0.4,
      tyEnd: 1.8,
      pointerX: -0.9,
      pointerY: -0.6,
      anchors: { right: true, bottom: true }
    },
    near: {
      src: '/landing/s1-near.webp',
      alt: { es: '', en: '' },
      baseScale: 1.08,
      scaleDelta: 0.08,
      txStart: 0,
      txEnd: 0,
      tyStart: 0,
      tyEnd: 3.4,
      pointerX: -1.45,
      pointerY: -0.95,
      anchors: { bottom: true }
    }
  },
  {
    id: 's2',
    zIndex: 20,
    activeStart: 0.17,
    activeEnd: 0.48,
    motionStart: 0.17,
    motionEnd: 0.48,
    copyStart: 0.242,
    copyEnd: 0.408,
    pocket: 'left',
    headline: {
      es: 'Diseña tus días una vez. Replícalos por semanas.',
      en: 'Build your days once. Replicate them for weeks.'
    },
    body: {
      es: 'Arma bloques de 4, 8 o 12 semanas ordenados de lunes a domingo y programa la carga completa de cada cliente en segundos.',
      en: 'Structure 4, 8, or 12-week blocks ordered Monday through Sunday and schedule every client load in seconds.'
    },
    scene: {
      src: '/landing/s2-scene.webp',
      alt: {
        es: 'Pasillo de racks de potencia en acero negro y muro arquitectónico de hormigón',
        en: 'Row of matte-black steel power racks beside an architectural concrete wall'
      },
      baseScale: 1.08,
      scaleDelta: 0.05,
      txStart: -1.1,
      txEnd: 1.3,
      tyStart: 0.3,
      tyEnd: -0.8,
      pointerX: 0.45,
      pointerY: 0.32,
      anchors: { top: true, right: true, bottom: true, left: true }
    },
    mid: {
      src: '/landing/s2-mid.webp',
      alt: { es: '', en: '' },
      baseScale: 1.1,
      scaleDelta: 0.06,
      txStart: 1.5,
      txEnd: -1.5,
      tyStart: 1.0,
      tyEnd: -0.8,
      pointerX: -0.9,
      pointerY: -0.6,
      anchors: { right: true, bottom: true }
    },
    near: {
      src: '/landing/s2-near.webp',
      alt: { es: '', en: '' },
      baseScale: 1.1,
      scaleDelta: 0.07,
      txStart: 2.2,
      txEnd: -1.6,
      tyStart: -1.0,
      tyEnd: 1.3,
      pointerX: -1.45,
      pointerY: -0.95,
      anchors: { right: true }
    }
  },
  {
    id: 's3',
    zIndex: 30,
    activeStart: 0.41,
    activeEnd: 0.72,
    motionStart: 0.41,
    motionEnd: 0.72,
    copyStart: 0.482,
    copyEnd: 0.648,
    pocket: 'right',
    headline: {
      es: 'Copia la sesión anterior en un toque.',
      en: 'Copy last session in one tap.'
    },
    body: {
      es: 'Registra kilos o libras con el pulgar, avanza cada serie con Enter y dispara el temporizador de descanso sin perder el ritmo.',
      en: 'Log kilos or pounds with one thumb, step through sets with Enter, and fire the rest timer without breaking rhythm.'
    },
    scene: {
      src: '/landing/s3-scene.webp',
      alt: {
        es: 'Atleta aplicando magnesio frente a una barra cargada junto a un muro oscuro de hormigón',
        en: 'Athlete chalking hands beside a loaded barbell next to a dark concrete wall'
      },
      baseScale: 1.08,
      scaleDelta: 0.05,
      txStart: 1.1,
      txEnd: -1.2,
      tyStart: 0.2,
      tyEnd: -1.0,
      pointerX: 0.45,
      pointerY: 0.32,
      anchors: { top: true, right: true, bottom: true, left: true }
    },
    mid: {
      src: '/landing/s3-mid.webp',
      alt: { es: '', en: '' },
      baseScale: 1.1,
      scaleDelta: 0.06,
      txStart: -1.5,
      txEnd: 1.4,
      tyStart: 1.1,
      tyEnd: -0.8,
      pointerX: -0.9,
      pointerY: -0.6,
      anchors: { left: true, bottom: true }
    },
    near: {
      src: '/landing/s3-near.webp',
      alt: { es: '', en: '' },
      baseScale: 1.11,
      scaleDelta: 0.08,
      txStart: -2.2,
      txEnd: 1.8,
      tyStart: 1.6,
      tyEnd: -1.0,
      pointerX: -1.5,
      pointerY: -0.95,
      anchors: { left: true, bottom: true }
    }
  },
  {
    id: 's4',
    zIndex: 40,
    activeStart: 0.65,
    activeEnd: 0.9,
    motionStart: 0.65,
    motionEnd: 0.9,
    copyStart: 0.722,
    copyEnd: 0.838,
    pocket: 'top-center',
    headline: {
      es: 'Cambia de atleta en un segundo.',
      en: 'Switch athletes in a second.'
    },
    body: {
      es: 'Alterna perfiles en tiempo real, revisa la vista semanal y conserva cada rutina sincronizada entre tu teléfono y tu computadora.',
      en: 'Move between profiles in real time, scan the weekly overview, and keep every workout synced across phone and desktop.'
    },
    scene: {
      src: '/landing/s4-scene.webp',
      alt: {
        es: 'Tres carriles simétricos de entrenamiento con racks negros bajo un techo monolítico de hormigón',
        en: 'Three symmetrical training lanes with black power racks under a monolithic concrete ceiling'
      },
      baseScale: 1.08,
      scaleDelta: 0.05,
      txStart: 0,
      txEnd: 0,
      tyStart: 1.1,
      tyEnd: -1.3,
      pointerX: 0.45,
      pointerY: 0.32,
      anchors: { top: true, right: true, bottom: true, left: true }
    },
    mid: {
      src: '/landing/s4-mid.webp',
      alt: { es: '', en: '' },
      baseScale: 1.1,
      scaleDelta: 0.06,
      txStart: -1.3,
      txEnd: 1.2,
      tyStart: 1.3,
      tyEnd: -0.8,
      pointerX: -0.9,
      pointerY: -0.6,
      anchors: { left: true, bottom: true }
    },
    near: {
      src: '/landing/s4-near.webp',
      alt: { es: '', en: '' },
      baseScale: 1.1,
      scaleDelta: 0.07,
      txStart: 2.0,
      txEnd: -1.1,
      tyStart: -0.9,
      tyEnd: 1.1,
      pointerX: -1.45,
      pointerY: -0.95,
      anchors: { top: true, right: true, bottom: true }
    }
  },
  {
    id: 's5',
    zIndex: 50,
    activeStart: 0.84,
    activeEnd: 1.01,
    motionStart: 0.84,
    motionEnd: 1.0,
    copyStart: 0.902,
    copyEnd: 1.01,
    pocket: 'finale',
    headline: {
      es: 'Tu estudio merece herramientas a su altura.',
      en: 'Your studio deserves tools built to match.'
    },
    body: {
      es: 'Empieza hoy con tus atletas o explora una sala de ejemplo al instante, sin tarjetas ni configuraciones eternas.',
      en: 'Start coaching your roster today or explore a live sample floor instantly, with no card and no setup drag.'
    },
    scene: {
      src: '/landing/s5-scene.webp',
      alt: {
        es: 'Nave arquitectónica de hormigón oscuro abierta hacia un ventanal industrial al amanecer',
        en: 'Architectural dark concrete hall opening onto a tall industrial dawn window'
      },
      baseScale: 1.07,
      scaleDelta: 0.06,
      txStart: 0,
      txEnd: 0,
      tyStart: 0.6,
      tyEnd: -1.2,
      pointerX: 0.4,
      pointerY: 0.28,
      anchors: { top: true, right: true, bottom: true, left: true }
    },
    mid: {
      src: '/landing/s5-mid.webp',
      alt: { es: '', en: '' },
      baseScale: 1.09,
      scaleDelta: 0.06,
      txStart: 1.2,
      txEnd: -0.9,
      tyStart: 1.2,
      tyEnd: -0.5,
      pointerX: -0.85,
      pointerY: -0.55,
      anchors: { bottom: true }
    },
    near: {
      src: '/landing/s5-near.webp',
      alt: { es: '', en: '' },
      baseScale: 1.07,
      scaleDelta: 0.14,
      txStart: 0,
      txEnd: 0,
      tyStart: 0,
      tyEnd: 0,
      pointerX: -1.35,
      pointerY: -0.8,
      anchors: { top: true, right: true, bottom: true, left: true }
    }
  }
];

export const LANDING_WIPES: readonly WipeConfig[] = [
  {
    id: 'w12',
    fromScene: 's1',
    toScene: 's2',
    zIndex: 25,
    start: 0.17,
    end: 0.24,
    direction: 'rtl',
    src: '/landing/wipe-upright.webp'
  },
  {
    id: 'w23',
    fromScene: 's2',
    toScene: 's3',
    zIndex: 35,
    start: 0.41,
    end: 0.48,
    direction: 'btt',
    src: '/landing/wipe-beam.webp'
  },
  {
    id: 'w34',
    fromScene: 's3',
    toScene: 's4',
    zIndex: 45,
    start: 0.65,
    end: 0.72,
    direction: 'ltr',
    src: '/landing/wipe-upright.webp'
  },
  {
    id: 'w45',
    fromScene: 's4',
    toScene: 's5',
    zIndex: 55,
    start: 0.84,
    end: 0.9,
    direction: 'btt',
    src: '/landing/wipe-beam.webp'
  }
];

export const WARM_PRELOAD_ASSETS: readonly string[] = [
  '/landing/wipe-upright.webp',
  '/landing/s2-scene.webp',
  '/landing/s2-mid.webp',
  '/landing/s2-near.webp',
  '/landing/wipe-beam.webp',
  '/landing/s3-scene.webp',
  '/landing/s3-mid.webp',
  '/landing/s3-near.webp',
  '/landing/s4-scene.webp',
  '/landing/s4-mid.webp',
  '/landing/s4-near.webp',
  '/landing/s5-scene.webp',
  '/landing/s5-mid.webp',
  '/landing/s5-near.webp'
];
