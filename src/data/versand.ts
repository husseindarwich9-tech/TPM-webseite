// Adresse, an die der Anfrage-Assistent jede Anfrage sendet.
// Standard: die Cloudflare Pages Function dieser Website (functions/api/anfrage.js) auf derselben Domain. Sie
// verschickt die Anfrage samt Fotos über das one.com-Postfach an ballout@tpm-bau.de (docs/ANFRAGE-VERSAND.md).
// PUBLIC_ANFRAGE_WEBHOOK_URL überschreibt die Adresse nur für Tests; leer gesetzt schaltet den Online-Versand ab.
const roh = import.meta.env.PUBLIC_ANFRAGE_WEBHOOK_URL as string | undefined;
export const ANFRAGE_URL: string = (roh === undefined ? '/api/anfrage' : roh).trim();
