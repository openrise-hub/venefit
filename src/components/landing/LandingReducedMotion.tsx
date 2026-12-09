import { ArrowRight } from 'lucide-react';
import VenefitLogo from '../VenefitLogo';
import type { LandingActions } from './LandingStage';
import { LANDING_SCENES } from './scenes';

export default function LandingReducedMotion({ onRegister, onLogin, onPreview }: LandingActions) {
  return (
    <div className="min-h-dvh bg-[#0c0d10] text-[#f2f2ee]">
      <header className="sticky top-0 z-30 flex items-center justify-between px-5 sm:px-8 py-4 bg-[#0c0d10]/88 backdrop-blur-md border-b border-[#f2f2ee]/10">
        <div className="inline-flex items-center gap-2.5">
          <VenefitLogo className="w-7 h-7 rounded-md shrink-0" label="Venefit" />
          <span className="font-display font-extrabold uppercase tracking-[0.06em] text-sm">Venefit</span>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onLogin}
            className="h-10 px-4 rounded-lg border border-[#f2f2ee]/20 text-sm font-semibold text-[#f2f2ee] hover:bg-[#17191f] cursor-pointer"
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            onClick={onRegister}
            className="h-10 px-4 rounded-lg bg-[#10b981] hover:bg-[#34d399] text-sm font-extrabold text-[#041510] cursor-pointer"
          >
            Crear cuenta
          </button>
        </div>
      </header>

      <main>
        {LANDING_SCENES.map((scene) => (
          <section key={scene.id} className="relative min-h-[82dvh] flex items-center justify-center overflow-hidden border-b border-[#f2f2ee]/10">
            <img
              src={scene.scene.src}
              alt={scene.scene.alt}
              className="absolute inset-0 w-full h-full object-cover opacity-55"
            />
            <div className="relative z-10 max-w-2xl mx-auto px-6 py-16 text-center">
              <h2 className="font-display font-black uppercase tracking-[-0.015em] leading-none text-4xl sm:text-6xl text-[#f2f2ee]">
                {scene.headline}
              </h2>
              <p className="mt-4 text-base sm:text-lg text-[#d5d8d3] leading-relaxed">{scene.body}</p>
              {scene.id === 's5' && (
                <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={onRegister}
                    className="h-12 px-6 rounded-xl bg-[#10b981] hover:bg-[#34d399] text-sm font-extrabold text-[#041510] inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>Crear cuenta gratis</span>
                    <ArrowRight className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={onPreview}
                    className="h-12 px-5 rounded-xl border border-[#f2f2ee]/25 bg-[#121419]/80 text-sm font-semibold text-[#f2f2ee] cursor-pointer"
                  >
                    Explorar vista previa
                  </button>
                </div>
              )}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
