import { ArrowRight } from 'lucide-react';
import { useT } from '../../lib/i18n';
import type { SceneRenderState } from './parallaxMath';
import {
  computeCoverTitleState,
  computeSceneRenderState,
  computeWipeState,
  formatTransformCss
} from './parallaxMath';
import type { CopyPocket, SceneConfig } from './scenes';
import { LANDING_SCENES, LANDING_WIPES, textFor } from './scenes';

export interface LandingActions {
  onRegister: () => void;
  onLogin: () => void;
  onPreview: () => void;
}

interface LandingStageProps extends LandingActions {
  progress: number;
  pointerX: number;
  pointerY: number;
}

const POCKET_POSITION_CLASSES: Record<CopyPocket, string> = {
  'cover-thesis':
    'inset-x-0 top-[clamp(4.75rem,11dvh,7.5rem)] flex justify-center text-center px-6 sm:px-10',
  left: 'inset-x-0 lg:inset-x-auto lg:left-[clamp(2rem,6vw,5.5rem)] top-1/2 -translate-y-1/2 flex justify-center lg:justify-start text-center lg:text-left px-6 sm:px-10 lg:px-0',
  right:
    'inset-x-0 lg:inset-x-auto lg:right-[clamp(2rem,6vw,5.5rem)] top-1/2 -translate-y-1/2 flex justify-center lg:justify-end text-center lg:text-left px-6 sm:px-10 lg:px-0',
  'top-center':
    'inset-x-0 top-[clamp(4.75rem,10.5dvh,7.25rem)] flex justify-center text-center px-6 sm:px-10',
  finale:
    'inset-x-0 top-[clamp(4.5rem,11.5dvh,7.75rem)] flex justify-center text-center px-6 sm:px-10'
};

const POCKET_WIDTH_CLASSES: Record<CopyPocket, string> = {
  'cover-thesis': 'max-w-[44rem]',
  left: 'max-w-[33rem] lg:max-w-[min(32rem,42vw)]',
  right: 'max-w-[33rem] lg:max-w-[min(32rem,42vw)]',
  'top-center': 'max-w-[44rem]',
  finale: 'max-w-[44rem]'
};

function SceneCopyOverlay({
  scene,
  state,
  actions
}: {
  scene: SceneConfig;
  state: SceneRenderState;
  actions: LandingActions;
}) {
  const { locale, t } = useT();
  const hidden = state.copyOpacity < 0.01;
  const isSidePocket = scene.pocket === 'left' || scene.pocket === 'right';
  const showInteractive = state.copyOpacity > 0.4;

  return (
    <div
      aria-hidden={hidden}
      inert={hidden || undefined}
      style={{
        opacity: state.copyOpacity,
        visibility: hidden ? 'hidden' : 'visible',
        pointerEvents: showInteractive ? 'auto' : 'none'
      }}
      className={`fixed z-[60] ${POCKET_POSITION_CLASSES[scene.pocket]}`}
    >
      <div
        style={{ transform: `translate3d(0, ${state.copyShiftY.toFixed(2)}px, 0)` }}
        className={`relative w-full ${POCKET_WIDTH_CLASSES[scene.pocket]} ${
          isSidePocket ? 'rounded-2xl lg:rounded-none bg-[#0c0d10]/72 lg:bg-transparent p-5 sm:p-6 lg:p-0 backdrop-blur-sm lg:backdrop-blur-none' : ''
        }`}
      >
        <h2
          className="font-display font-black uppercase tracking-[-0.015em] leading-[0.98] text-[#f2f2ee]"
          style={{
            fontSize: 'clamp(2.15rem, min(5.4vw, 8.2dvh), 4.6rem)',
            textShadow: '0 2px 24px rgba(8, 9, 12, 0.72)'
          }}
        >
          {textFor(scene.headline, locale)}
        </h2>
        <p
          className="mt-3.5 sm:mt-4 font-sans font-normal leading-[1.55] text-[#d5d8d3]"
          style={{
            fontSize: 'clamp(0.95rem, min(1.35vw, 2.25dvh), 1.15rem)',
            textShadow: '0 1px 14px rgba(8, 9, 12, 0.85)'
          }}
        >
          {textFor(scene.body, locale)}
        </p>

        {scene.pocket === 'cover-thesis' && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={actions.onPreview}
              className="h-11 px-5 rounded-xl bg-[#121419]/80 hover:bg-[#1a1d24]/95 border border-[#f2f2ee]/20 text-sm font-semibold text-[#f2f2ee] inline-flex items-center gap-2 backdrop-blur-md transition-colors cursor-pointer"
            >
              <span>{t('Probar vista previa', 'Try live preview')}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {scene.pocket === 'finale' && (
          <div className="mt-6 sm:mt-7 flex flex-col items-center gap-3.5">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={actions.onRegister}
                className="h-12 px-6 rounded-xl bg-[#10b981] hover:bg-[#34d399] active:scale-[0.98] text-sm sm:text-base font-extrabold text-[#041510] inline-flex items-center gap-2 transition-[background-color,transform] duration-150 cursor-pointer"
              >
                <span>{t('Crear cuenta gratis', 'Create free account')}</span>
                <ArrowRight className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={actions.onPreview}
                className="h-12 px-5 rounded-xl bg-[#121419]/82 hover:bg-[#1b1f27]/95 border border-[#f2f2ee]/22 text-sm sm:text-base font-semibold text-[#f2f2ee] backdrop-blur-md transition-colors cursor-pointer"
              >
                {t('Explorar vista previa', 'Explore live preview')}
              </button>
            </div>
            <button
              type="button"
              onClick={actions.onLogin}
              className="text-xs sm:text-sm font-medium text-[#c8cbc6] hover:text-[#f2f2ee] underline underline-offset-4 decoration-[#f2f2ee]/35 transition-colors cursor-pointer py-1"
            >
              {t('¿Ya tienes cuenta? Iniciar sesión', 'Already have an account? Log in')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function CoverWordmark({ progress }: { progress: number }) {
  const coverTitle = computeCoverTitleState(progress);
  if (!coverTitle.visible) return null;

  return (
    <div
      aria-hidden={coverTitle.opacity < 0.05}
      style={{
        opacity: coverTitle.opacity,
        transform: `translate3d(0, ${coverTitle.shiftY.toFixed(2)}px, 0) scale(${coverTitle.scale.toFixed(4)})`
      }}
      className="absolute inset-x-0 top-[25.5%] z-[3] flex justify-center pointer-events-none select-none"
    >
      <h1
        className="font-display font-black uppercase text-[#f2f2ee] tracking-[-0.02em] leading-[0.82]"
        style={{
          fontSize: 'clamp(4.6rem, min(19.5vw, 31dvh), 18.5rem)',
          textShadow: '0 10px 44px rgba(6, 7, 10, 0.65)'
        }}
      >
        VENEFIT
      </h1>
    </div>
  );
}

function SceneLayers({
  scene,
  state,
  progress
}: {
  scene: SceneConfig;
  state: SceneRenderState;
  progress: number;
}) {
  const { locale } = useT();
  if (!state.visible) return null;

  const isHero = scene.id === 's1';
  const priority = isHero ? 'high' : 'auto';

  return (
    <div
      style={{
        zIndex: scene.zIndex,
        clipPath: state.clipPath
      }}
      className="landing-scene-frame"
    >
      <img
        src={scene.scene.src}
        alt={textFor(scene.scene.alt, locale)}
        loading="eager"
        fetchPriority={priority}
        draggable={false}
        style={{ transform: formatTransformCss(state.scene) }}
        className="landing-plane z-[1]"
      />

      {state.showMid && (
        <img
          src={scene.mid.src}
          alt=""
          aria-hidden="true"
          loading="eager"
          fetchPriority={priority}
          draggable={false}
          style={{ transform: formatTransformCss(state.mid) }}
          className="landing-plane z-[2]"
        />
      )}

      {isHero && <CoverWordmark progress={progress} />}

      <img
        src={scene.near.src}
        alt=""
        aria-hidden="true"
        loading="eager"
        fetchPriority={priority}
        draggable={false}
        style={{ transform: formatTransformCss(state.near) }}
        className="landing-plane z-[4]"
      />
    </div>
  );
}

function CoverActionDock({ progress, actions }: { progress: number; actions: LandingActions }) {
  const { t } = useT();
  const cover = computeCoverTitleState(progress);
  const hidden = cover.ctaOpacity < 0.02;

  return (
    <div
      aria-hidden={hidden}
      inert={hidden || undefined}
      style={{
        opacity: cover.ctaOpacity,
        visibility: hidden ? 'hidden' : 'visible',
        pointerEvents: cover.ctaOpacity > 0.35 ? 'auto' : 'none',
        transform: `translate3d(0, ${((1 - cover.ctaOpacity) * 14).toFixed(2)}px, 0)`,
        paddingBottom: 'max(env(safe-area-inset-bottom, 0px), clamp(2.75rem, 10dvh, 6rem))'
      }}
      className="fixed inset-x-0 bottom-0 z-[65] pt-24 px-5 bg-gradient-to-t from-[#0c0d10]/96 via-[#0c0d10]/76 to-transparent flex flex-col items-center text-center"
    >
      <p
        className="font-sans font-semibold text-[#f2f2ee] max-w-lg tracking-[-0.01em]"
        style={{
          fontSize: 'clamp(1.02rem, min(1.5vw, 2.35dvh), 1.28rem)',
          textShadow: '0 2px 16px rgba(6, 7, 10, 0.95)'
        }}
      >
        {t(
          'Programación de fuerza y registro de sesiones para entrenadores.',
          'Strength programming and session logging built for coaches.'
        )}
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={actions.onRegister}
          className="h-12 px-6 rounded-xl bg-[#10b981] hover:bg-[#34d399] active:scale-[0.98] text-sm sm:text-base font-extrabold text-[#041510] inline-flex items-center gap-2 transition-[background-color,transform] duration-150 cursor-pointer"
        >
          <span>{t('Crear cuenta gratis', 'Create free account')}</span>
          <ArrowRight className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={actions.onLogin}
          className="h-12 px-5 rounded-xl bg-[#111318]/85 hover:bg-[#1a1d24]/95 border border-[#f2f2ee]/24 text-sm sm:text-base font-semibold text-[#f2f2ee] backdrop-blur-md transition-colors cursor-pointer"
        >
          {t('Iniciar sesión', 'Log in')}
        </button>
      </div>
    </div>
  );
}

export default function LandingStage({ progress, pointerX, pointerY, onRegister, onLogin, onPreview }: LandingStageProps) {
  const { t } = useT();
  const actions: LandingActions = { onRegister, onLogin, onPreview };
  const renderedScenes = LANDING_SCENES.map((scene) => ({
    scene,
    state: computeSceneRenderState(scene, progress, pointerX, pointerY)
  }));

  return (
    <>
      <div className="landing-stage" aria-label={t('Recorrido visual de Venefit', 'Venefit visual tour')}>
        <div className="landing-cover-box">
          {renderedScenes.map(({ scene, state }) => (
            <SceneLayers key={scene.id} scene={scene} state={state} progress={progress} />
          ))}

          {LANDING_WIPES.map((wipe) => {
            const wipeState = computeWipeState(wipe, progress);
            if (!wipeState.active) return null;
            return (
              <div key={wipe.id} style={{ zIndex: wipe.zIndex }} className="landing-scene-frame pointer-events-none">
                <img
                  src={wipe.src}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  style={{
                    transform: `translate3d(${wipeState.tx.toFixed(3)}%, ${wipeState.ty.toFixed(3)}%, 0) scale(1.06)`
                  }}
                  className="landing-plane"
                />
              </div>
            );
          })}
        </div>
      </div>

      <CoverActionDock progress={progress} actions={actions} />

      {renderedScenes.map(({ scene, state }) => (
        <SceneCopyOverlay key={scene.id} scene={scene} state={state} actions={actions} />
      ))}
    </>
  );
}
