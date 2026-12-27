import { useEffect, useState, type PointerEvent } from "react";

export type StormState = "bekliyor" | "analiz" | "hazir" | "tuttu" | "tutmadi";

const SOZLER: Record<StormState, string[]> = {
  bekliyor: ["Ben Storm. Dokun bana!", "Ateş mi, buz mu?", "Verilerim hazır."],
  analiz: ["Fırtına topluyorum…", "Arşivi tarıyorum…", "Oranları tartıyorum…"],
  hazir: ["İşte okumam.", "Bu bir olasılık, garanti değil.", "Kararı sen ver."],
  tuttu: ["Buz kazandı: tahmin tuttu!"],
  tutmadi: ["Ateş kazandı: bu kez tutmadı."],
};
const VIDEO: Partial<Record<StormState, string>> = {
  analiz: "storm-karsilasma",
  hazir: "storm-karsilasma",
  tuttu: "storm-mavi-kazandi",
  tutmadi: "storm-kirmizi-kazandi",
};
const BOLTS = [
  "M40 0 L28 38 L40 36 L20 82",
  "M168 4 L184 46 L170 46 L190 96",
  "M14 96 L30 118 L20 120 L38 158",
  "M186 110 L168 134 L180 136 L162 176",
];

const CSS = `
.storm-stage{perspective:700px}
.storm-figure{transform:rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transition:transform .2s;transform-style:preserve-3d}
.storm-float{animation:storm-float 4s ease-in-out infinite}
.storm-bolt{opacity:0;animation:storm-flash var(--speed) infinite}
.storm-glow{animation:storm-glow var(--speed) ease-in-out infinite}
.storm-hit{animation:storm-hit .45s}
@keyframes storm-float{50%{transform:translateY(-8px)}}
@keyframes storm-flash{0%,7%,11%,100%{opacity:0}5%,9%{opacity:1}}
@keyframes storm-glow{50%{box-shadow:-14px 0 42px #ff7a1acc,14px 0 42px #22c8ffcc}}
@keyframes storm-hit{40%{transform:scale(1.08)}}
@media (prefers-reduced-motion:reduce){.storm-float,.storm-bolt,.storm-glow,.storm-hit{animation:none}}
`;

function lightData() {
  if (typeof window === "undefined") return true;
  const net = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return Boolean(net?.saveData || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

/** Storm maskotu: eğilen madalyon figür, yıldırım, konuşma balonu ve sahne videosu. */
export function StormMascot({ state }: { state: StormState }) {
  const [line, setLine] = useState(0);
  const [hit, setHit] = useState(0);
  const [sound, setSound] = useState(false);
  const words = SOZLER[state];
  const video = VIDEO[state];

  useEffect(() => {
    setLine(0);
    const t = setInterval(() => setLine((n) => n + 1), 2800);
    return () => clearInterval(t);
  }, [state]);

  function tilt(e: PointerEvent<HTMLButtonElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    e.currentTarget.style.setProperty("--ry", `${x * 30}deg`);
    e.currentTarget.style.setProperty("--rx", `${-y * 30}deg`);
  }
  function rest(e: PointerEvent<HTMLButtonElement>) {
    e.currentTarget.style.setProperty("--rx", "0deg");
    e.currentTarget.style.setProperty("--ry", "0deg");
  }

  return (
    <div className="mt-3 flex flex-col items-center gap-3">
      <style>{CSS}</style>
      <p
        aria-live="polite"
        className="rounded-2xl border border-primary bg-background px-4 py-2 text-sm font-bold text-foreground"
      >
        {words[line % words.length]}
      </p>
      <div className="storm-float">
        <button
          type="button"
          aria-label="Storm'a dokun"
          className="storm-stage relative block h-52 w-52"
          style={{ ["--speed" as string]: state === "analiz" ? "1.1s" : "4s" }}
          onPointerMove={tilt}
          onPointerLeave={rest}
          onPointerUp={rest}
          onClick={() => {
            setHit((n) => n + 1);
            setLine((n) => n + 1);
          }}
        >
          <span
            key={hit}
            className={`storm-figure absolute inset-3 block ${hit ? "storm-hit" : ""}`}
          >
            <span
              className="storm-glow block h-full w-full rounded-full border-4 border-primary bg-cover bg-center"
              style={{ backgroundImage: "url(/storm/storm-maskot.jpg)" }}
            />
          </span>
          <svg
            viewBox="0 0 200 200"
            className="pointer-events-none absolute inset-0"
            aria-hidden="true"
          >
            {BOLTS.map((d, i) => (
              <path
                key={d}
                d={d}
                className="storm-bolt"
                style={{ animationDelay: `${i * 0.27}s` }}
                fill="none"
                stroke="#e8f8ff"
                strokeWidth="3"
                filter="drop-shadow(0 0 5px #38bdf8)"
              />
            ))}
          </svg>
        </button>
      </div>
      {video && !lightData() && (
        <div className="relative w-full max-w-md overflow-hidden rounded-xl border border-border">
          <video
            key={video}
            src={`/storm/${video}.mp4`}
            autoPlay
            muted={!sound}
            playsInline
            preload="metadata"
            className="block w-full"
          />
          <button
            type="button"
            className="absolute left-2 top-2 rounded-md bg-background/80 px-3 py-1 text-xs font-bold text-foreground"
            onClick={(e) => {
              const v = e.currentTarget.previousElementSibling as HTMLVideoElement;
              v.muted = sound;
              v.currentTime = 0;
              void v.play();
              setSound(!sound);
            }}
          >
            {sound ? "Sesi kapat" : "Sesi aç"}
          </button>
        </div>
      )}
    </div>
  );
}
