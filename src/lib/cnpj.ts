/** The same check of the server: letters are also right in it since July 2026. */
const digit = (text: string): string => {
  const total = [...text]
    .reverse()
    .reduce(
      (sum, char, index) => sum + (char.charCodeAt(0) - 48) * ((index % 8) + 2),
      0
    );
  const rest = total % 11;
  return rest < 2 ? "0" : String(11 - rest);
};

export const cleanCnpj = (text: string): string =>
  text
    .replace(/[^0-9a-z]/gi, "")
    .toUpperCase()
    .slice(0, 14);

export function isCnpj(text: string): boolean {
  const cnpj = cleanCnpj(text);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || new Set(cnpj).size === 1) {
    return false;
  }
  const first = digit(cnpj.slice(0, 12));
  return cnpj.slice(12) === first + digit(cnpj.slice(0, 12) + first);
}

/** With its marks, also while it is being written */
export const showCnpj = (text: string): string =>
  cleanCnpj(text).replace(
    /^(.{2})(.{1,3})?(.{1,3})?(.{1,4})?(.{1,2})?$/,
    (_, a, b, c, d, e) =>
      a +
      (b ? `.${b}` : "") +
      (c ? `.${c}` : "") +
      (d ? `/${d}` : "") +
      (e ? `-${e}` : "")
  );
