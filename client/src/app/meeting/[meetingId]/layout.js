// Meeting link ka dynamic preview: title me meeting ka naam + host.
// Data public preview API se aata hai; fail ho to generic preview.
export async function generateMetadata({ params }) {
  const { meetingId } = await params;
  const api =
    process.env.NEXT_PUBLIC_API_URL ||
    "https://meetflow-metting-web-app.onrender.com/api";
  let title = "MeetFlow Meeting me Join Karo 🎥";
  let description =
    "Aapko MeetFlow video meeting me bulaya gaya hai. Ek click me join karo — screen share, chat aur auto notes ke saath.";
  try {
    const res = await fetch(`${api}/meetings/preview/${meetingId}`, {
      next: { revalidate: 60 },
    });
    if (res.ok) {
      const json = await res.json();
      const d = json?.data;
      if (d?.title) {
        title = `${d.title} 🎥 | MeetFlow`;
        description = d.hostFirstName
          ? `${d.hostFirstName} ne aapko is video meeting me bulaya hai. Ek click me join karo.`
          : description;
      }
    }
  } catch {}
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      siteName: "MeetFlow",
      type: "website",
      images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "MeetFlow Video Meeting" }],
    },
    twitter: { card: "summary_large_image", title, description, images: ["/og-image.png"] },
  };
}

export default function MeetingLayout({ children }) {
  return children;
}
