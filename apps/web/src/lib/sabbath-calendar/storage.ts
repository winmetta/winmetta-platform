// The one thing the Sabbath Calendar remembers: the Sabbath rule, in localStorage on this device
// (docs/sabbath-calendar.md §5). No sign-in, nothing sent to a server.
import { defaultRule, ruleChoices, type RuleChoice } from './calendar';

export const storageKey = 'winmetta.sabbath-calendar';

/** An unreadable, unknown or missing value is the default rule. */
export function parseRule(raw: string | null): RuleChoice {
  if (!raw) return defaultRule;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value === 'object' && value !== null && 'rule' in value) {
      const rule = (value as { rule: unknown }).rule;
      if (ruleChoices.includes(rule as RuleChoice)) return rule as RuleChoice;
    }
  } catch {
    // fall through to the default
  }
  return defaultRule;
}

export const serializeRule = (rule: RuleChoice): string =>
  JSON.stringify({ version: 1, rule });

export function loadRule(): RuleChoice {
  try {
    return parseRule(window.localStorage.getItem(storageKey));
  } catch {
    return defaultRule;
  }
}

/** False when the browser would not store it. */
export function saveRule(rule: RuleChoice): boolean {
  try {
    window.localStorage.setItem(storageKey, serializeRule(rule));
    return true;
  } catch {
    return false;
  }
}
