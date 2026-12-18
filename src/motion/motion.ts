/**
 * Motion layer (GSAP). One idea carries it: the lunar terminator, the line between sunlight and shadow.
 *  - Every stage change: a band of shadow with a thin sunlit edge sweeps off the screen, revealing the new stage.
 *  - Headings rise word by word from behind a mask (Arabic is split by word, never by letter).
 *  - Sections below the fold arrive once as they scroll into view.
 *  - Home: the Moon rises, the title rises, the spacecraft descends and settles on its shadow.
 * Only transform, opacity and clip-path are animated. With reduced motion nothing travels: the same moments play as fades.
 * Every tween is fromTo and clears its inline styles at the end, so the CSS stays the source of truth (and React's
 * double effect run in development cannot record a hidden state as the end state).
 */
import { useRef, type RefObject } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export const prefersReduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const rtl = () => document.documentElement.dir === 'rtl';
/** Distance factor: 0 under reduced motion, so every tween keeps its fade and loses its travel. */
const far = () => (prefersReduced() ? 0 : 1);
const CLEAR = 'opacity,visibility,transform,translate,scale,rotate';
const HIDDEN: gsap.TweenVars = { autoAlpha: 0 };
const SHOWN: gsap.TweenVars = { autoAlpha: 1, x: 0, y: 0, xPercent: 0, yPercent: 0, scale: 1, clearProps: CLEAR };

type Targets = gsap.TweenTarget | null | undefined;
/** Arrive from `from` (plus hidden) to the element's own CSS state. */
function arrive(tl: gsap.core.Timeline, t: Targets, from: gsap.TweenVars, to: gsap.TweenVars, at: gsap.Position) {
  if (!t || (Array.isArray(t) && !t.length)) return;
  tl.fromTo(t, { ...HIDDEN, ...from }, { ...SHOWN, ...to }, at);
}
/** Rising words: the inner span of every `.w` inside `el`. */
function words(tl: gsap.core.Timeline, el: Element | null | undefined, at: gsap.Position) {
  if (!el) return;
  const k = far();
  arrive(tl, el.querySelectorAll('.w > span'), { yPercent: 110 * k, autoAlpha: k ? 1 : 0 }, { duration: k ? 1.1 : 0.8, ease: 'expo.out', stagger: k ? 0.06 : 0.04 }, at);
}

/** Stage change: the terminator sweep (only when the page changes), the screen head and scroll reveals. */
export function useStageMotion(root: RefObject<HTMLElement | null>, page: string, ready: boolean) {
  const lastPage = useRef<string | null>(null);
  useGSAP(() => {
    const changed = lastPage.current !== null && lastPage.current !== page;
    lastPage.current = page;
    if (!root.current) return;
    const k = far();
    const main = root.current.querySelector('main');
    const term = root.current.querySelector('.terminator');
    if (term && changed) {
      gsap.fromTo(term, { xPercent: 0, autoAlpha: 1 }, { xPercent: 105 * (rtl() ? -1 : 1) * k, autoAlpha: k, duration: k ? 1.25 : 0.6, ease: 'power3.inOut', clearProps: CLEAR });
    }
    if (!main || page === 'home' || page === 'launch') return;
    const tl = gsap.timeline({ delay: changed ? 0.35 : 0.1 });
    const head = main.querySelector('.screen-head');
    if (head) {
      arrive(tl, head.querySelector('.eyebrow'), { x: 24 * k * (rtl() ? -1 : 1) }, { duration: 0.8, ease: 'power3.out' }, 0);
      words(tl, head.querySelector('h1'), 0.05);
      arrive(tl, head.querySelectorAll('.lead'), { y: 14 * k }, { duration: 0.9, ease: 'power3.out' }, 0.35);
    }
    const blocks = gsap.utils.toArray<HTMLElement>(main.querySelectorAll(':scope > section, :scope > .next-bar, :scope > div:not(.screen-head)'));
    gsap.set(blocks, { autoAlpha: 0, y: 28 * k });
    ScrollTrigger.batch(blocks, {
      start: 'top 92%', once: true,
      onEnter: (b) => gsap.to(b, { ...SHOWN, duration: 1, ease: 'power3.out', stagger: 0.09, overwrite: true }),
    });
    if (k) {
      // The verdict: the score ring draws and the word is uncovered.
      main.querySelectorAll<SVGCircleElement>('.three .ring-fg').forEach((c) => {
        const full = c.getAttribute('stroke-dasharray');
        if (full) tl.fromTo(c, { attr: { 'stroke-dasharray': `0 ${full.split(' ')[1]}` } }, { attr: { 'stroke-dasharray': full }, duration: 1.6, ease: 'expo.out' }, 0.5);
      });
      main.querySelectorAll<HTMLElement>('.verdict-band .v4-word').forEach((v) => {
        tl.fromTo(v, { clipPath: rtl() ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0%)', duration: 1.2, ease: 'expo.out', clearProps: 'clipPath' }, 0.45);
      });
    }
    ScrollTrigger.refresh();
  }, { scope: root, dependencies: [page, ready], revertOnUpdate: true });
}

/** Home: the Moon rises, the title rises word by word, the spacecraft descends and settles on its shadow. */
export function useHomeIntro(root: RefObject<HTMLElement | null>) {
  useGSAP(() => {
    if (!root.current) return;
    const k = far();
    const q = gsap.utils.selector(root);
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    arrive(tl, q('.home-moon'), { yPercent: 14 * k, scale: 1 - 0.1 * k }, { duration: 2.6 }, 0);
    arrive(tl, q('.home-copy .eyebrow'), { y: 12 * k }, { duration: 1 }, 0.5);
    words(tl, q('.home-copy h1')[0], 0.6);
    arrive(tl, q('.home-copy .lead, .home-copy .cta-row'), { y: 18 * k }, { duration: 1.1, stagger: 0.12 }, 1.1);
    arrive(tl, q('.home-craft .craft-img'), { y: -260 * k }, { duration: 2.4, ease: 'power3.out' }, 0.9);
    arrive(tl, q('.home-craft .craft-shadow'), { scale: 1 - 0.8 * k }, { duration: 2.2, ease: 'power3.out' }, 1.1);
    arrive(tl, q('.home-credit'), {}, { duration: 1.2 }, 2);
  }, { scope: root });
}
