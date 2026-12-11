import { variants, validGtin } from "./gtin.ts";
Deno.test("UPC and EAN aliases preserve leading zeros", () => {
  for (const code of ["054130023002", "004069180505"]) {
    if (!validGtin(code) || !variants(code).includes("0"+code) || !variants("0"+code).includes(code)) throw Error(code);
  }
});
Deno.test("invalid checksum rejected", () => { if (variants("054130023003").length) throw Error("invalid accepted"); });
