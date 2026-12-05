// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FeedbackPrompt } from "@/components/FeedbackPrompt";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);
afterEach(() => {
  cleanup();
  fetchMock.mockReset();
});

const button = (name: string) => screen.getByRole("button", { name });
const status = () => screen.getByRole("status");

describe("FeedbackPrompt", () => {
  it("sends the answer, then confirms it and moves focus to the confirmation", async () => {
    fetchMock.mockResolvedValue({ ok: true });
    render(<FeedbackPrompt />);
    fireEvent.click(button("Yes"));

    await waitFor(() => expect(status().textContent).toContain("Thanks"));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ useful: true });
    expect(screen.queryByRole("button")).toBeNull();
    expect(document.activeElement).toBe(status());
  });

  it("points an unhappy user to the follow-up box", async () => {
    fetchMock.mockResolvedValue({ ok: true });
    render(<FeedbackPrompt />);
    fireEvent.click(button("No"));

    await waitFor(() => expect(status().textContent).toContain("follow-up"));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ useful: false });
  });

  it("shows progress and ignores extra clicks while saving", () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    render(<FeedbackPrompt />);
    fireEvent.click(button("Yes"));
    fireEvent.click(button("No"));

    expect(status().textContent).toContain("Saving");
    expect(button("Yes").getAttribute("aria-disabled")).toBe("true");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["the server refuses", () => fetchMock.mockResolvedValueOnce({ ok: false })],
    ["the network drops", () => fetchMock.mockRejectedValueOnce(new Error("offline"))],
  ])("explains the failure and allows a retry when %s", async (_label, fail) => {
    fail();
    fetchMock.mockResolvedValue({ ok: true });
    render(<FeedbackPrompt />);
    fireEvent.click(button("Yes"));
    await waitFor(() => expect(status().textContent).toContain("try again"));

    fireEvent.click(button("Yes"));
    await waitFor(() => expect(status().textContent).toContain("Thanks"));
  });
});
