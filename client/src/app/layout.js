import "./globals.css";
import AuthProvider from "@/components/providers/AuthProvider";

export const metadata = {
  title: "MeetFlow — Connect. Collaborate. Better.",
  description:
    "MeetFlow makes video meetings simple. Connect with your team, collaborate in real time and communicate seamlessly.",
  applicationName: "MeetFlow",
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
