export const metadata = {
  title: "MeetFlow Meeting me Join Karo 🎥",
  description:
    "Aapko MeetFlow video meeting me bulaya gaya hai. Link kholo, code dalo aur join karo — screen share, chat aur auto notes ke saath.",
  openGraph: {
    title: "MeetFlow Meeting me Join Karo 🎥",
    description:
      "Video meeting ka invitation hai. Ek click me join karo — safe aur trusted MeetFlow link.",
    siteName: "MeetFlow",
    type: "website",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "MeetFlow Video Meeting" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "MeetFlow Meeting me Join Karo 🎥",
    description: "Video meeting ka invitation hai. Ek click me join karo.",
    images: ["/og-image.png"],
  },
};

export default function JoinLayout({ children }) {
  return children;
}
