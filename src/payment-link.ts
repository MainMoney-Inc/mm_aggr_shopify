/**
 * Payment link mode of the signed `/pay` page: one reusable free-amount link per currency, opened for each payment
 * with that payment's amount, reference and title. Nothing is created per visitor, and the page that redirects needs
 * no checkout widget.
 */

import type { MerchantSdk } from "./types.js";

export class PaymentLinkInputError extends Error {}

export function genericLinkReference(currency: string): string {
  return `SH-GENERIC-${currency.toUpperCase()}`;
}

export async function openPaymentLink(
  client: MerchantSdk,
  input: { amount: string; currency: string; reference: string; title?: string },
): Promise<string> {
  const amount = input.amount.trim();
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
    throw new PaymentLinkInputError("A positive amount is required.");
  }
  const currency = input.currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new PaymentLinkInputError("A three-letter currency is required.");
  }
  const generic = await client.paymentLinks.getOrCreate({
    merchant_reference: genericLinkReference(currency),
    amount_mode: "free",
    currency,
    single_use: false,
    title: input.title?.trim() || "Payment",
  });
  const session = await client.paymentLinks.createSession(generic.id, {
    amount,
    merchant_reference: input.reference,
    title: input.title?.trim() || undefined,
  });
  if (!/^https:\/\//i.test(session.url)) {
    throw new Error("MainMoney did not return an https payment url.");
  }
  return session.url;
}
