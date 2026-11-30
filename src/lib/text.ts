const DASH = /[\u002D\u2010\u2011\u2012\u2013\u2014\u2212]/;

export function hasDash(value: string): boolean {
  return DASH.test(value);
}

/** Model prose is user facing, so hyphen characters become spaces. */
export function soften(value: string): string {
  return value
    .replace(/[\u2013\u2014]/g, ", ")
    .replace(/[\u002D\u2010\u2011\u2012\u2212]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+,/g, ",")
    .trim();
}

export function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}
