import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AvailabilityQuestions } from "@/components/AvailabilityQuestions";

describe("availability questions", () => {
  it("allows a user whose home is free only on weekends", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<AvailabilityQuestions isJoining={false} onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole("button", { name: "המשך לסוף השבוע" }));
    expect(screen.getByRole("heading", { name: "ומה עם שישי–שבת?" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /סבב א׳/ }));
    fireEvent.click(screen.getByRole("button", { name: "יצירת לוח וקישור הזמנה" }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ fixedFreeWeekdays: [], weekendPattern: "even_weeks" }),
    );
  });
});
