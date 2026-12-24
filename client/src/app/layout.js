import "./globals.css";
import AuthProvider from "@/components/providers/AuthProvider";

export const metadata = {
  title: "MeetFlow — Connect. Collaborate. Better.",
  description:
    "MeetFlow makes video meetings simple. Connect with your team, collaborate in real time and communicate seamlessly.",
  applicationName: "MeetFlow",
  metadataBase: new URL("https://meetflow-metting-web-app.netlify.app"),
  openGraph: {
    title: "MeetFlow — Video Meeting me Join Karo 🎥",
    description:
      "MeetFlow par video meeting, screen share, chat aur auto notes — ek hi jagah. Link kholo aur join karo.",
    siteName: "MeetFlow",
    type: "website",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "MeetFlow Video Meeting" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "MeetFlow — Video Meeting me Join Karo 🎥",
    description: "Video meeting, screen share, chat aur auto notes — ek hi jagah.",
    images: ["/og-image.png"],
  },
  keywords: [
    "MeetFlow",
    "Video Meetings",
    "Online Meetings",
    "Video Conferencing",
    "Team Collaboration",
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
