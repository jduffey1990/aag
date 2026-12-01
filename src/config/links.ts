// Curve Dental links (CLAUDE.md hard rules 4 and 5).
// Placeholders until the practice confirms which Curve features are switched
// on. The .invalid top-level domain is reserved and never resolves, so a
// placeholder can never send a visitor anywhere real.
// TODO(owner): replace each value with the confirmed Curve URL.
export const CURVE_PORTAL_URL = 'https://curve-portal.todo.invalid/';
export const CURVE_FORMS_URL = 'https://curve-forms.todo.invalid/';
export const CURVE_PAY_URL = 'https://curve-pay.todo.invalid/';

export interface CurveAction {
  url: string;
  /** true once the practice confirms the Curve feature is switched on. */
  live: boolean;
}

// Curve links a page can show as a button (frontmatter `curveAction`).
// Which Curve features are switched on is an open question (CLAUDE.md), so
// each starts with `live: false`: the page shows a disabled button and a
// phone number, and the placeholder URL is never rendered. Set `live: true`
// only after the real URL above is confirmed.
export const CURVE_ACTIONS = {
  pay: { url: CURVE_PAY_URL, live: false },
} satisfies Record<string, CurveAction>;
