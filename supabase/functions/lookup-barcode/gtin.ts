export function validGtin(code: string): boolean {
  if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(code)) return false;
  const digits = [...code].map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((s, n, i) => s + n * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - sum % 10) % 10 === check;
}
export function variants(code: string): string[] {
  if (!validGtin(code)) return [];
  const out = [code];
  if (code.length === 12) out.push("0" + code);
  if (code.length === 13 && code.startsWith("0")) out.push(code.slice(1));
  if (code.length === 14 && code.startsWith("0")) {
    out.push(code.slice(1));
    if (code.startsWith("00")) out.push(code.slice(2));
  }
  return [...new Set(out)];
}

