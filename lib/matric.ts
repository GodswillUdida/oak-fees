// lib/matric.ts
export const DEPT_CODES = ["COM", "BUS", "ACC", "MKT"] as const;

const matricRegex = /^OBS\/(ND|HND)\/\d{2}\/(COM|BUS|ACC|MKT)\/\d{3}$/;

export function normaliseMatric(input: string) {
  return input.trim().toUpperCase();
}

export function isValidMatric(input: string) {
  return matricRegex.test(normaliseMatric(input));
}