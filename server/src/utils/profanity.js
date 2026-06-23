import { Filter } from 'bad-words';

const profanityFilter = new Filter();

export const containsProfanity = (value) => {
  const text = String(value || '').trim();
  if (!text) return false;

  return profanityFilter.isProfane(text);
};
