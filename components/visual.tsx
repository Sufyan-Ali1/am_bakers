"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { BusinessConfig } from "@retail/types";
import { CakeHero } from "./cake-hero";
import { image } from "./store";
type Banner = BusinessConfig["content"]["banners"][number];
function LayeredVisual({
  visual,
  hero = false,
}: {
  visual: Banner;
  hero?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false),
    [visible, setVisible] = useState(false),
    [foreground, setForeground] = useState(true),
    [loaded, setLoaded] = useState(0),
    [started, setStarted] = useState(false),
    [paused, setPaused] = useState(false),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const constrained = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    if (
      reduced.matches ||
      constrained.connection?.saveData ||
      (constrained.deviceMemory ?? 8) <= 2
    )
      return;
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(!!entry?.isIntersecting),
      { threshold: 0.1 },
    );
    if (ref.current) observer.observe(ref.current);
    const visibility = () => setForeground(!document.hidden);
    const timer = setTimeout(
      () => {
        setReady(true);
        visibility();
      },
      hero ? 600 : 0,
    );
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [hero]);
  const animate =
    ready &&
    !failed &&
    visual.animation_enabled &&
    visual.presentation !== "static" &&
    visible &&
    foreground &&
    !paused &&
    (visual.presentation !== "layered" || loaded >= visual.layers.length);
  useEffect(() => {
    if (animate) {
      setStarted(true);
      void video.current?.play().catch(() => setFailed(true));
    } else video.current?.pause();
  }, [animate]);
  const source = visual.poster_url || visual.image_url || visual.visual_url;
  return (
    <div
      ref={ref}
      className={`visual ${hero ? "hero-visual" : "support-visual"} ${animate ? "playing" : ""}`}
    >
      {source && (
        <img
          className="poster"
          src={image(source)}
          alt={visual.title}
          width="1200"
          height="800"
          loading={hero ? "eager" : "lazy"}
          fetchPriority={hero ? "high" : "auto"}
        />
      )}
      {ready &&
        !failed &&
        visual.animation_enabled &&
        visual.presentation === "video" &&
        visual.visual_url && (
          <video
            ref={video}
            muted
            loop
            playsInline
            poster={image(source)}
            onError={() => setFailed(true)}
            src={image(visual.visual_url)}
            aria-label={visual.title}
          />
        )}
      {ready &&
        !failed &&
        visual.animation_enabled &&
        visual.presentation === "layered" && (
          <div
            className="layers"
            aria-hidden="true"
            style={{
              visibility:
                started && loaded >= visual.layers.length
                  ? undefined
                  : "hidden",
            }}
          >
            {visual.layers.map((l, i) => (
              <img
                key={i}
                src={image(l.image_url)}
                alt=""
                width="1200"
                height="800"
                onError={() => setFailed(true)}
                onLoad={() => setLoaded((n) => n + 1)}
                style={
                  {
                    "--x": `${l.x}%`,
                    "--y": `${l.y}%`,
                    "--scale": l.scale,
                    "--rotation": `${l.rotation}deg`,
                    "--delay": `${l.delay_ms}ms`,
                    animationPlayState: animate ? "running" : "paused",
                  } as CSSProperties
                }
              />
            ))}
          </div>
        )}
      {visual.animation_enabled && visual.presentation !== "static" && (
        <button
          className="motion-toggle quiet"
          aria-pressed={paused}
          onClick={() => setPaused(!paused)}
        >
          {paused ? "Resume motion" : "Pause motion"}
        </button>
      )}
    </div>
  );
}

export function Visual({
  visual,
  hero = false,
}: {
  visual: Banner;
  hero?: boolean;
}) {
  if (visual.presentation === "3d-cake")
    return (
      <CakeHero
        poster={visual.poster_url || visual.image_url}
        label={visual.title}
        enabled={visual.animation_enabled}
        layers={visual.layers}
      />
    );
  return <LayeredVisual visual={visual} hero={hero} />;
}
