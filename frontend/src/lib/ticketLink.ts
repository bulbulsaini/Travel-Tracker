import api from "./api";

// Ticket paths like "/uploads/tickets/abc.pdf" live on the backend, not on the website.
export function ticketHref(file?: string | null): string {
  if (!file) return "";
  if (/^https?:\/\//i.test(file)) return file;
  try {
    return new URL(file, new URL(api.defaults.baseURL || "", window.location.origin).origin).toString();
  } catch {
    return file;
  }
}
