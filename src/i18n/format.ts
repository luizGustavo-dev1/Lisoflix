/**
 * Tiny, dependency-free message formatting shared by server and client code.
 */

export function format(template: string, values: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

type PluralForms = { zero?: string; one: string; other: string };

/** Picks a plural form with Intl.PluralRules, then fills `{count}`. */
export function plural(forms: PluralForms, count: number, intlLocale: string): string {
  if (count === 0 && forms.zero) return forms.zero;
  const rule = new Intl.PluralRules(intlLocale).select(count);
  const template = rule === "one" ? forms.one : forms.other;
  return format(template, { count: new Intl.NumberFormat(intlLocale).format(count) });
}
