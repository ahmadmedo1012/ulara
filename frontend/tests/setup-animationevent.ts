/**
 * jsdom (verified through 31.x) ships no AnimationEvent constructor.
 * React 18's vendor-prefix detection reacts to that by deleting the
 * unprefixed 'animation' key from its event map; when the style object
 * then also exposes Webkit-prefixed animation properties (jsdom's newer
 * CSS engine does), React subscribes to `webkitAnimationEnd` and a real
 * `animationend` dispatch never reaches onAnimationEnd. Every real
 * browser has AnimationEvent, so declaring a faithful constructor here
 * aligns the test environment with production — it changes no product
 * behavior and weakens no assertion. This file must run BEFORE anything
 * that imports react-dom, so it is listed first in setupFiles.
 * TransitionEvent gets the same treatment for the same reason.
 */
class AnimationEventPolyfill extends Event {
  readonly animationName: string;
  readonly elapsedTime: number;
  readonly pseudoElement: string;
  constructor(
    type: string,
    eventInitDict: EventInit & { animationName?: string; elapsedTime?: number; pseudoElement?: string } = {},
  ) {
    super(type, eventInitDict);
    this.animationName = eventInitDict.animationName ?? '';
    this.elapsedTime = eventInitDict.elapsedTime ?? 0;
    this.pseudoElement = eventInitDict.pseudoElement ?? '';
  }
}

class TransitionEventPolyfill extends Event {
  readonly propertyName: string;
  readonly elapsedTime: number;
  readonly pseudoElement: string;
  constructor(
    type: string,
    eventInitDict: EventInit & { propertyName?: string; elapsedTime?: number; pseudoElement?: string } = {},
  ) {
    super(type, eventInitDict);
    this.propertyName = eventInitDict.propertyName ?? '';
    this.elapsedTime = eventInitDict.elapsedTime ?? 0;
    this.pseudoElement = eventInitDict.pseudoElement ?? '';
  }
}

if (typeof window !== 'undefined') {
  if (!('AnimationEvent' in window)) {
    Object.defineProperty(window, 'AnimationEvent', {
      configurable: true,
      writable: true,
      value: AnimationEventPolyfill,
    });
  }
  if (!('TransitionEvent' in window)) {
    Object.defineProperty(window, 'TransitionEvent', {
      configurable: true,
      writable: true,
      value: TransitionEventPolyfill,
    });
  }
}
