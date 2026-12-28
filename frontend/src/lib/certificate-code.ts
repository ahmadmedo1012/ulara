/** `ABCD-EFGH-…` — the way a certificate code is printed and read aloud. */
export const formatCertificateCode = (code: string) => code.match(/.{1,4}/g)?.join('-') ?? code;
export const normalizeCertificateCode = (input: string) => input.replace(/[\s-]/g, '').toUpperCase();
