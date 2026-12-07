import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { InvitationQR } from "@/components/InvitationQR";
import { buildInvitationUrl } from "@/lib/app-url";

const TOKEN = "123e4567-e89b-42d3-a456-426614174000";

describe("invitation QR code", () => {
  it("always encodes the public GitHub Pages invitation address", () => {
    expect(buildInvitationUrl(TOKEN)).toBe(
      `https://sivanrab-eng.github.io/home-calendar/invite/${TOKEN}`,
    );
  });

  it("draws a scannable code for the invitation address it is given", () => {
    const url = buildInvitationUrl(TOKEN);
    const { container, getByText } = render(<InvitationQR url={url} />);

    expect(container.querySelector("svg")).not.toBeNull();
    expect(getByText(url)).toBeInTheDocument();
  });
});
