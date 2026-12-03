"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { image } from "./store";
import type { BusinessConfig } from "@retail/types";
import type { createCakeScene } from "./cake-scene";

type Scene = Awaited<ReturnType<typeof createCakeScene>>;
export function CakeHero({
  poster,
  label,
  enabled,
  layers = [],
}: {
  poster?: string | null;
  label: string;
  enabled: boolean;
  layers?: BusinessConfig["content"]["banners"][number]["layers"];
}) {
  const assetKey = JSON.stringify({ poster, layers });
  const source = useMemo(() => {
    const value = JSON.parse(assetKey) as {
      poster: string;
      layers: NonNullable<typeof layers>;
    };
    return {
      layers: value.layers.map((layer) => ({
        ...layer,
        image_url: image(layer.image_url) ?? layer.image_url,
      })),
    };
  }, [assetKey]);
  const host = useRef<HTMLDivElement>(null),
    scene = useRef<Scene | null>(null);
  const [allowed, setAllowed] = useState(false),
    [ready, setReady] = useState(false),
    [paused, setPaused] = useState(false),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const device = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    const update = () =>
      setAllowed(
        !reduced.matches &&
          !device.connection?.saveData &&
          (device.deviceMemory ?? 8) > 2,
      );
    update();
    reduced.addEventListener("change", update);
    return () => reduced.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (
      !allowed ||
      !enabled ||
      failed ||
      !host.current ||
      !poster ||
      !layers.length
    )
      return;
    const controller = new AbortController();
    let cancelled = false,
      inView = true;
    const element = host.current;
    const visibility = () => scene.current?.active(inView && !document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = !!entry?.isIntersecting;
        visibility();
      },
      { threshold: 0.05 },
    );
    observer.observe(element);
    document.addEventListener("visibilitychange", visibility);
    const lost = (event: Event) => {
      event.preventDefault();
      setFailed(true);
      setReady(false);
    };
    element.addEventListener("webglcontextlost", lost, true);
    void import("./cake-scene")
      .then(async ({ createCakeScene }) => {
        if (cancelled) return;
        try {
          const instance = await createCakeScene(
            element,
            source,
            controller.signal,
          );
          if (cancelled) {
            instance.dispose();
            return;
          }
          scene.current = instance;
          setReady(true);
          visibility();
        } catch {
          if (!cancelled) {
            setFailed(true);
            setReady(false);
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
          setReady(false);
        }
      });
    return () => {
      cancelled = true;
      controller.abort();
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      element.removeEventListener("webglcontextlost", lost, true);
      scene.current?.dispose();
      scene.current = null;
      setReady(false);
    };
  }, [allowed, enabled, failed, poster, source]);
  useEffect(() => {
    scene.current?.pause(paused);
  }, [paused, ready]);
  return (
    <div className={`cake-showcase ${ready ? "is-ready" : ""}`}>
      {poster && (
        <img
          className="cake-fallback"
          aria-hidden={ready}
          src={image(poster)}
          alt={label}
          width="1000"
          height="900"
          fetchPriority="high"
        />
      )}
      <div
        ref={host}
        className="cake-canvas"
        role="img"
        aria-label="Photographic chocolate cake layers assembling above a porcelain stand and remaining assembled with cream, strawberries and chocolate decorations."
        aria-hidden={!ready}
      />
      {ready && (
        <div className="cake-scene-caption">
          <span>
            <i aria-hidden="true" /> Crafted, layer by layer
          </span>
          <button
            className="quiet"
            aria-pressed={paused}
            aria-label={
              paused ? "Resume cake animation" : "Pause cake animation"
            }
            onClick={() => setPaused(!paused)}
          >
            {paused ? "Play" : "Pause"}
          </button>
        </div>
      )}
      <span className="cake-model-note">Illustrative cake design</span>
    </div>
  );
}
