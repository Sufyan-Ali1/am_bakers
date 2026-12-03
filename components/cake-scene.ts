/** Photographic cutouts composed in a fixed-camera 3D scene, not a procedural cake model. */
import * as T from "three";
import type { BusinessConfig } from "@retail/types";

type Layer = BusinessConfig["content"]["banners"][number]["layers"][number];
export type CakeSceneSource = { layers: Layer[] };
type Cutout = {
  texture: T.CanvasTexture;
  aspect: number;
  canvas: HTMLCanvasElement;
};

async function loadCutout(url: string, signal: AbortSignal): Promise<Cutout> {
  const response = await fetch(url, { signal, credentials: "omit" });
  if (!response.ok) throw new Error("Cake imagery unavailable");
  const bitmap = await createImageBitmap(await response.blob());
  if (signal.aborted) {
    bitmap.close();
    throw new DOMException("Cancelled", "AbortError");
  }
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    bitmap.close();
    throw new Error("Image decoding unavailable");
  }
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  let left = canvas.width,
    right = 0,
    top = canvas.height,
    bottom = 0;
  // UV framing ignores invisible padding; original generated pixels are left untouched.
  for (let y = 0; y < canvas.height; y++)
    for (let x = 0; x < canvas.width; x++) {
      if (data[(y * canvas.width + x) * 4 + 3]! > 100) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
  if (left > right || top > bottom) throw new Error("Empty cake component");
  left = Math.max(0, left - 3);
  right = Math.min(canvas.width, right + 4);
  top = Math.max(0, top - 3);
  bottom = Math.min(canvas.height, bottom + 4);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.offset.set(left / canvas.width, 1 - bottom / canvas.height);
  texture.repeat.set(
    (right - left) / canvas.width,
    (bottom - top) / canvas.height,
  );
  return { texture, aspect: (right - left) / (bottom - top), canvas };
}

export async function createCakeScene(
  host: HTMLDivElement,
  source: CakeSceneSource,
  signal: AbortSignal,
) {
  const urls = [...new Set(source.layers.map((layer) => layer.image_url))];
  const results = await Promise.allSettled(
    urls.map((url) => loadCutout(url, signal)),
  );
  const cutouts = new Map<string, Cutout>();
  results.forEach((result, i) => {
    if (result.status === "fulfilled") cutouts.set(urls[i]!, result.value);
  });
  const releaseImages = () =>
    cutouts.forEach(({ texture, canvas }) => {
      texture.dispose();
      canvas.width = 0;
      canvas.height = 0;
    });
  if (
    signal.aborted ||
    results.some((result) => result.status === "rejected")
  ) {
    releaseImages();
    throw new Error("Cake imagery could not be loaded");
  }
  let renderer: T.WebGLRenderer;
  try {
    renderer = new T.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "low-power",
    });
  } catch (error) {
    releaseImages();
    throw error;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NoToneMapping;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(34, 1, 0.1, 40);
  camera.position.set(0, 0.1, 8.3);
  camera.lookAt(0, 0.1, 0);
  const assembly = new T.Group();
  scene.add(assembly);
  const geometry = new T.PlaneGeometry(1, 1);
  const materials: T.MeshBasicMaterial[] = [];
  const photo = (
    url: string,
    width: number,
    parent: T.Object3D,
    order: number,
  ) => {
    const asset = cutouts.get(url)!;
    const material = new T.MeshBasicMaterial({
      map: asset.texture,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      alphaTest: 0.015,
      opacity: 0,
    });
    materials.push(material);
    const mesh = new T.Mesh(geometry, material);
    mesh.scale.set(width, width / asset.aspect, 1);
    mesh.renderOrder = order;
    parent.add(mesh);
    return mesh;
  };
  const pieces = source.layers.map((layer, i) => ({
    layer,
    mesh: photo(layer.image_url, 4 * layer.scale, assembly, i),
    y: -layer.y * 0.04,
    x: layer.x * 0.04,
    delay: layer.delay_ms / 1000,
  }));
  const lastArrival = Math.max(...pieces.map((piece) => piece.delay)) + 1.3;
  const cycle = lastArrival + 15;
  let elapsed = 0,
    previous = 0,
    active = true,
    paused = false,
    frame = 0,
    disposed = false;
  const smooth = (x: number) => {
    const t = T.MathUtils.clamp(x, 0, 1);
    return t * t * (3 - 2 * t);
  };
  const draw = () => {
    if (disposed) return;
    const time = elapsed % cycle;
    const reset = smooth((time - (cycle - 1.2)) / 1.2);
    // Hold the assembled components themselves; never replace them with the poster.
    const assembledOpacity = 1 - reset;
    for (const item of pieces) {
      const arrival = item.delay === 0 ? 1 : smooth((time - item.delay) / 1.3);
      const lift =
        item.delay === 0 ? 0 : (1 - arrival) * (1.9 + item.delay * 0.08);
      item.mesh.position.set(item.x, item.y + lift, (1 - arrival) * 0.4);
      item.mesh.rotation.z =
        T.MathUtils.degToRad(item.layer.rotation) * (1 - arrival);
      item.mesh.material.opacity =
        smooth(arrival * 4) * (item.delay === 0 ? 1 : assembledOpacity);
      item.mesh.visible = item.mesh.material.opacity > 0.001;
    }
    renderer.render(scene, camera);
  };
  const tick = (now: number) => {
    if (active && !paused)
      elapsed += Math.min((now - (previous || now)) / 1000, 0.06);
    previous = now;
    draw();
    if (active && !paused && !disposed) frame = requestAnimationFrame(tick);
  };
  const sync = () => {
    cancelAnimationFrame(frame);
    previous = 0;
    draw();
    if (active && !paused && !disposed) frame = requestAnimationFrame(tick);
  };
  const resize = () => {
    if (disposed || !host.clientWidth || !host.clientHeight) return;
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    camera.aspect = host.clientWidth / host.clientHeight;
    // Preserve the full plate and tall chocolate decorations on narrow screens.
    const verticalFit = 4.8 / (2 * Math.tan(T.MathUtils.degToRad(17)));
    camera.position.z = Math.max(
      8.3,
      verticalFit,
      4.45 / (2 * Math.tan(T.MathUtils.degToRad(17)) * camera.aspect),
    );
    camera.updateProjectionMatrix();
    draw();
  };
  const observer = new ResizeObserver(resize);
  host.appendChild(renderer.domElement);
  observer.observe(host);
  resize();
  sync();
  return {
    pause(value: boolean) {
      paused = value;
      sync();
    },
    active(value: boolean) {
      active = value;
      sync();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      materials.forEach((material) => material.dispose());
      geometry.dispose();
      releaseImages();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
