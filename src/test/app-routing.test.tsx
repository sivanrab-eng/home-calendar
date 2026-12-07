import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("matches registration, recovery and calendar paths under /home-calendar/", () => {
    const router = createRouter({
      routeTree,
      basepath: "/home-calendar/",
      context: { queryClient: new QueryClient() },
    });
    const pages = [
      { path: "/", routeId: "/" },
      { path: "/auth", routeId: "/auth" },
      { path: "/reset-password", routeId: "/reset-password" },
      { path: "/onboarding", routeId: "/_authenticated/onboarding" },
      { path: "/calendar", routeId: "/_authenticated/calendar" },
    ];
    for (const { path, routeId } of pages) {
      expect(router.buildLocation({ to: path }).href).toBe(`/home-calendar${path}`);
      expect(router.matchRoutes(path).at(-1)?.routeId).toBe(routeId);
    }
  });
});
