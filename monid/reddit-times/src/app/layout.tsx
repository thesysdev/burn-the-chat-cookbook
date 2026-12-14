import "@fontsource/germania-one/latin-400.css";
import "@fontsource/newsreader/latin-400.css";
import "@fontsource/newsreader/latin-600.css";
import "@fontsource-variable/dm-sans";
import "./styles.css";

export const metadata = {
  title: "The Reddit Times",
  description: "Turn a Reddit thread into an interactive newspaper.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
