import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Utility function to combine CSS classes with proper Tailwind CSS merging
 * @param {...any} inputs - CSS classes to combine
 * @returns {string} - Combined CSS classes
 */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
