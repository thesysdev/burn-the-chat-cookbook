import { Download } from "lucide-react";
import { useEffect, useRef } from "react";

function paragraph(ctx: CanvasRenderingContext2D, text: string, top: number, height: number) {
  // Fit both short hooks and long unbroken words into the square artwork.
  for (let size = 76; size >= 20; size -= 2) {
    ctx.font = "bold " + size + "px 'DM Sans Variable', sans-serif";
    const lines = [""];
    for (const word of text.trim().split(/\s+/)) {
      const line = lines.at(-1);
      const next = line ? line + " " + word : word;
      if (line && ctx.measureText(next).width > 920) lines.push(word);
      else lines[lines.length - 1] = next;
    }
    if (lines.length * size * 1.15 > height) continue;
    lines.forEach((line, i) => ctx.fillText(line, 80, top + i * size * 1.15, 920));
    return;
  }
}

export function ShareCard({ question, hook }: { question: string; hook: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.textBaseline = "top";
    ctx.fillStyle = "#ff623c";
    ctx.fillRect(0, 0, 1080, 1080);
    ctx.fillStyle = "#211f1b";
    ctx.fillRect(0, 0, 1080, 460);
    ctx.fillStyle = "#fff9ed";
    ctx.font = "bold 34px 'DM Sans Variable', sans-serif";
    ctx.fillText("YOU ASKED", 80, 66);
    paragraph(ctx, question, 138, 300);
    ctx.fillStyle = "#211f1b";
    ctx.font = "bold 34px 'DM Sans Variable', sans-serif";
    ctx.fillText("I’M FILMING", 80, 536);
    paragraph(ctx, hook, 616, 400);
  }, [question, hook]);

  function download() {
    const link = document.createElement("a");
    link.download = "you-asked-im-filming.png";
    link.href = canvas.current!.toDataURL("image/png");
    link.click();
  }

  return (
    <div className="share">
      <canvas width={1080} height={1080} ref={canvas} aria-label="You asked, I’m filming card" />
      <button className="primary" disabled={!hook.trim()} onClick={download}>
        <Download size={17} /> Download card
      </button>
    </div>
  );
}
