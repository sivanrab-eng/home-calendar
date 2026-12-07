import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/routes/auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "מתי פנוי?" },
      {
        name: "description",
        content: "נרשמים עם שם, טלפון ואימייל וממלאים את הזמינות האישית לשבועיים.",
      },
      { property: "og:title", content: "מתי פנוי?" },
      {
        property: "og:description",
        content: "כל אחד נרשם וממלא רק את הזמינות שלו, ואז נוצר לוח משותף.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: "https://sivanrab-eng.github.io/home-calendar/share-calendar.png" },
      { name: "twitter:image", content: "https://sivanrab-eng.github.io/home-calendar/share-calendar.png" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  return <AuthPage initialMode="signup" redirectTo="/onboarding" />;
}
