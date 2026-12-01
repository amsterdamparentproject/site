import { createServiceClient } from "@/lib/supabase/server";

export type FilteredSubmission = {
  title: string;
  url: string;
  email: string;
  notes: string;
  reason: string;
};

/**
 * Saves a submission that a content filter kept out of review. Returns false
 * if it could not be saved, so the caller can send it to review instead.
 */
export async function recordFilteredSubmission(
  submission: FilteredSubmission,
): Promise<boolean> {
  try {
    const supabase = createServiceClient("activities");
    const { error } = await supabase
      .from("filtered_submissions")
      .insert(submission);
    if (error) {
      console.error("recordFilteredSubmission failed:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error("recordFilteredSubmission failed:", err);
    return false;
  }
}
