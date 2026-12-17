/**
 * @file Lightweight conditional className concatenation helper.
 */

/**
 * Join truthy CSS class strings with single spaces.
 */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
