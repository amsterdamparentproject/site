import { vi, describe, it, expect, beforeEach, afterEach } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createServiceClient: vi.fn() }));

import { createServiceClient } from "@/lib/supabase/server";
import { postEvent } from "@/components/PostToWebhook";
import { isConferenceTitle } from "@/lib/event-spam";

const insert = vi.fn();
const fetchMock = vi.fn();

function form(title: string) {
  const data = new FormData();
  data.append("title", title);
  data.append("url", "https://example.com/event");
  data.append("email", "person@example.com");
  data.append("notes", "Join our summit");
  data.append("hp_company", "");
  data.append("ts", String(Date.now() - 5000));
  return data;
}

beforeEach(() => {
  insert.mockReset().mockResolvedValue({ error: null });
  fetchMock
    .mockReset()
    .mockResolvedValue({ ok: true, status: 200, text: async () => "{}" });
  vi.mocked(createServiceClient).mockReturnValue({
    from: () => ({
      select: () => ({ in: async () => ({ data: [], error: null }) }),
      insert,
    }),
  } as never);
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("N8N_EVENT_SUBMIT_WEBHOOK_URL", "https://hook.example.com");
  vi.stubEnv("TEST_N8N_EVENT_SUBMIT_WEBHOOK_URL", "https://hook.example.com");
  vi.stubEnv("N8N_WEBHOOK_SECRET", "s");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("isConferenceTitle", () => {
  // Titles of real spam from the review queue
  it.each([
    "Toxicology2027 | 5th International Summit on Toxicology and Applied Pharmacology",
    "7th World Congress on Public Health & Epidemiology 2027",
    "8th International Conference On Nursing Education, Midwifery & Healthcare",
    "Parenting conferences 2027",
  ])("matches %s", (title) => {
    expect(isConferenceTitle(title)).toBe(true);
  });

  // Titles of real submissions, plus a near miss
  it.each([
    "Parent & Child Yoga",
    "Suzuki Music for Babies & Toddlers Fall",
    "Mid-Autumn Festival dinner for moms",
    "Sensory Play Hour",
    "Matrescence Workshop: Navigating the Complexities of Motherhood",
    "Summitting nap time",
  ])("allows %s", (title) => {
    expect(isConferenceTitle(title)).toBe(false);
  });
});

describe("postEvent conference filter", () => {
  it("logs a match quietly and keeps it out of review", async () => {
    const res = await postEvent(form("World Congress on Nursing"));

    expect(res.success).toBe(true);
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ reason: "conference_title" }),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends a match to review if it cannot be logged", async () => {
    insert.mockResolvedValue({ error: { message: "relation does not exist" } });

    await postEvent(form("World Congress on Nursing"));

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("sends other events to review without logging them", async () => {
    await postEvent(form("Parent & Child Yoga"));

    expect(insert).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
