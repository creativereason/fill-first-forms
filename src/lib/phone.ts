/** US numbers only: ten digits, with or without a leading country code of 1. */
const digits = (input: string) => {
  const d = input.replace(/\D/g, "");
  return d.length > 10 && d.startsWith("1") ? d.slice(1) : d;
};

/** Shapes whatever has been typed so far into (555) 555-0100. */
export function formatPhone(input: string) {
  const d = digits(input);
  // Too long to be a US number: leave it as typed, so the person can see what's wrong.
  if (d.length > 10 || /[^\d\s()+.-]/.test(input)) return input;
  if (d.length <= 3) return d;
  if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

export const isPhone = (input: string) => !/[^\d\s()+.-]/.test(input) && digits(input).length === 10;
