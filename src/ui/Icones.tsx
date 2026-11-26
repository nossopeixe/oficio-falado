// Pictogramas próprios (SVG, traço grosso, sem texto embutido). Decorativos: o texto do botão dá o nome.
import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { tamanho?: number };
const base = ({ tamanho = 48, ...p }: P) => ({
  width: tamanho, height: tamanho, viewBox: '0 0 64 64', fill: 'none', stroke: 'currentColor',
  strokeWidth: 4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true, focusable: false, ...p,
});

export const Plataforma = (p: P) => (
  <svg {...base(p)}><path d="M14 56h36M20 56l6-26h12l6 26M26 30V18h12v12M32 18V8M24 44h16M22 50h20" /><path d="M8 60c4-3 8-3 12 0s8 3 12 0 8-3 12 0 8 3 12 0" /></svg>
);
export const Calculadora = (p: P) => (
  <svg {...base(p)}><rect x="14" y="6" width="36" height="52" rx="5" /><rect x="20" y="12" width="24" height="10" rx="2" /><path d="M22 32h2M32 32h2M42 32h-2M22 41h2M32 41h2M42 41h-2M22 50h2M32 50h2M42 50h-2" /></svg>
);
export const Microfone = (p: P) => (
  <svg {...base(p)}><rect x="23" y="6" width="18" height="32" rx="9" /><path d="M14 30a18 18 0 0 0 36 0M32 48v10M22 58h20" /></svg>
);
export const AltoFalante = (p: P) => (
  <svg {...base(p)}><path d="M10 24h10l14-12v40L20 40H10z" /><path d="M42 22a14 14 0 0 1 0 20M48 14a24 24 0 0 1 0 36" /></svg>
);
export const Certo = (p: P) => (<svg {...base(p)}><path d="M12 34l13 13 27-30" /></svg>);
export const Lapis = (p: P) => (<svg {...base(p)}><path d="M42 10l12 12-30 30H12V40zM36 16l12 12" /></svg>);
export const Voltar = (p: P) => (<svg {...base(p)}><path d="M38 12L18 32l20 20" /></svg>);
export const Teclado = (p: P) => (
  <svg {...base(p)}><rect x="6" y="16" width="52" height="32" rx="5" /><path d="M14 26h2M24 26h2M34 26h2M44 26h4M14 36h2M24 36h2M34 36h2M44 36h4M20 42h24" /></svg>
);
export const Documento = (p: P) => (
  <svg {...base(p)}><path d="M16 6h22l12 12v40H16z" /><path d="M38 6v12h12M22 30l4 16 6-12 6 12 4-16" /></svg>
);
export const DocumentoPdf = (p: P) => (
  <svg {...base(p)}><path d="M16 6h22l12 12v40H16z" /><path d="M38 6v12h12M22 44h20M22 36h20M22 28h10" /></svg>
);
export const Enviar = (p: P) => (<svg {...base(p)}><path d="M8 30L56 8 44 56 30 36zM30 36l26-28" /></svg>);
export const Mais = (p: P) => (<svg {...base(p)}><path d="M32 12v40M12 32h40" /></svg>);
export const Assinatura = (p: P) => (<svg {...base(p)}><path d="M8 50h48M12 40c6-14 10-20 14-12s-4 14 2 12 8-14 12-10 4 8 10 6" /></svg>);
export const Pular = (p: P) => (<svg {...base(p)}><path d="M14 14l18 18-18 18M34 14l18 18-18 18" /></svg>);
export const Parar = (p: P) => (<svg {...base(p)}><rect x="16" y="16" width="32" height="32" rx="4" /></svg>);
export const Atencao = (p: P) => (<svg {...base(p)}><path d="M32 8l26 46H6zM32 26v12M32 46v1" /></svg>);
export const Cadeado = (p: P) => (<svg {...base(p)}><rect x="14" y="28" width="36" height="28" rx="4" /><path d="M22 28v-8a10 10 0 0 1 20 0v8" /></svg>);

export const Barco = (p: P) => (
  <svg {...base(p)}><path d="M6 40h52l-8 12H14z" /><path d="M32 40V8l16 26H32M32 14L18 34h14" /></svg>
);

export const ICONES_MODELO: Record<string, (p: P) => JSX.Element> = {
  plataforma: Plataforma,
  calculadora: Calculadora,
  microfone: Microfone,
};
