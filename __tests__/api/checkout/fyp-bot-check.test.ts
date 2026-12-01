import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("@/lib/stripe-client", () => ({
  stripe: { checkout: { sessions: { create: vi.fn() } } },
}));
vi.mock("@/lib/supabase/server", () => ({ createFirstYearClient: vi.fn() }));
vi.mock("@/lib/turnstile", () => ({ verifyTurnstile: vi.fn() }));
vi.mock("next/server", () => ({
  NextResponse: {
    json: (body: unknown, init?: { status?: number }) => ({
      body,
      status: init?.status ?? 200,
    }),
  },
}));

import { stripe } from "@/lib/stripe-client";
import { createFirstYearClient } from "@/lib/supabase/server";
import { verifyTurnstile } from "@/lib/turnstile";
import { POST } from "@/app/api/checkout/fyp/route";

type Result = { body: { url?: string; error?: string }; status: number };

const post = async (extra: Record<string, string> = {}) =>
  (await POST({
    json: async () => ({
      flow: "baby_bundle",
      familyType: "multi",
      turnstileToken: "tok",
      hp_company: "",
      ...extra,
    }),
  } as Request)) as unknown as Result;

describe("POST /api/checkout/fyp bot checks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("refuses a failed Turnstile check before touching Stripe or the database", async () => {
    vi.mocked(verifyTurnstile).mockResolvedValue({
      ok: false,
      error: "We couldn't confirm you're a person.",
    });

    const res = await post();

    expect(res.status).toBe(403);
    expect(res.body.error).toContain("confirm you're a person");
    expect(verifyTurnstile).toHaveBeenCalledWith("tok");
    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
    expect(createFirstYearClient).not.toHaveBeenCalled();
  });

  it("refuses a honeypot hit without spending a Turnstile call", async () => {
    const res = await post({ hp_company: "Acme" });

    expect(res.status).toBe(403);
    expect(res.body.error).toContain("hello@amsterdamparentproject.nl");
    expect(verifyTurnstile).not.toHaveBeenCalled();
    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
    expect(createFirstYearClient).not.toHaveBeenCalled();
  });

  it("creates the checkout session once the check passes", async () => {
    vi.mocked(verifyTurnstile).mockResolvedValue({ ok: true });
    vi.mocked(stripe.checkout.sessions.create).mockResolvedValue({
      id: "cs_test_123",
      url: "https://checkout.stripe.com/session",
    } as never);
    vi.mocked(createFirstYearClient).mockReturnValue({
      from: () => ({
        insert: () => ({
          select: () => ({
            single: async () => ({ data: { id: "acc-1" }, error: null }),
          }),
        }),
      }),
    } as never);

    const res = await post();

    expect(res.body.url).toBe("https://checkout.stripe.com/session");
  });
});
