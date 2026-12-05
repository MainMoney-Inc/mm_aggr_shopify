import { describe, expect, it } from "vitest";

import { openPaymentLink, PaymentLinkInputError } from "../src/payment-link.js";
import type { MerchantSdk } from "../src/types.js";

function fakeClient(url = "https://pay.example/l/abc?s=signed") {
  const calls: Array<[string, unknown]> = [];
  const client = {
    paymentLinks: {
      getOrCreate: async (payload: unknown) => {
        calls.push(["getOrCreate", payload]);
        return { id: "generic-1" };
      },
      createSession: async (id: string, overrides: unknown) => {
        calls.push([`createSession:${id}`, overrides]);
        return { url };
      },
    },
  } as unknown as MerchantSdk;
  return { client, calls };
}

describe("openPaymentLink", () => {
  it("opens one payment on the reusable generic link of the currency", async () => {
    const { client, calls } = fakeClient();
    const url = await openPaymentLink(client, { amount: "25.00", currency: "usd", reference: "SH-1001", title: "Order #1001" });
    expect(url).toBe("https://pay.example/l/abc?s=signed");
    expect(calls[0]).toEqual([
      "getOrCreate",
      { merchant_reference: "SH-GENERIC-USD", amount_mode: "free", currency: "USD", single_use: false, title: "Order #1001" },
    ]);
    expect(calls[1]).toEqual(["createSession:generic-1", { amount: "25.00", merchant_reference: "SH-1001", title: "Order #1001" }]);
  });

  it("refuses bad amounts, bad currencies and non-https urls", async () => {
    for (const amount of ["", "0", "-1", "1e3", "abc", "1.234"]) {
      await expect(openPaymentLink(fakeClient().client, { amount, currency: "USD", reference: "R" })).rejects.toBeInstanceOf(PaymentLinkInputError);
    }
    await expect(openPaymentLink(fakeClient().client, { amount: "5", currency: "US", reference: "R" })).rejects.toBeInstanceOf(PaymentLinkInputError);
    await expect(openPaymentLink(fakeClient("javascript:alert(1)").client, { amount: "5", currency: "USD", reference: "R" })).rejects.toThrow(/https/);
  });
});
