import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import * as THREE from "three";

export type ThreeVariant =
  | "hero-orbit"
  | "heart-gem"
  | "torus-orbit"
  | "dual-spheres"
  | "crystal-prism"
  | "laugh-bubbles"
  | "night-moon"
  | "chaos-shards"
  | "crown-trophy";

interface ThreeStageProps {
  variant: ThreeVariant;
  primaryColor?: string;
  secondaryColor?: string;
  className?: string;
}

function createHeartShape(): THREE.Shape {
  const x = 0;
  const y = 0;
  const shape = new THREE.Shape();
  shape.moveTo(x + 0.5, y + 0.5);
  shape.bezierCurveTo(x + 0.5, y + 0.5, x + 0.4, y, x, y);
  shape.bezierCurveTo(x - 0.6, y, x - 0.6, y + 0.7, x - 0.6, y + 0.7);
  shape.bezierCurveTo(x - 0.6, y + 1.1, x - 0.3, y + 1.54, x + 0.5, y + 1.9);
  shape.bezierCurveTo(x + 1.2, y + 1.54, x + 1.6, y + 1.1, x + 1.6, y + 0.7);
  shape.bezierCurveTo(x + 1.6, y + 0.7, x + 1.6, y, x + 1.0, y);
  shape.bezierCurveTo(x + 0.7, y, x + 0.5, y + 0.5, x + 0.5, y + 0.5);
  return shape;
}

/**
 * Renders cute, small, matte-pastel 3D charms floating around the edges
 * with an entrance spring pop so the scrapbook paper stays clean and airy.
 */
export function ThreeStage({
  variant,
  primaryColor = "#f2b8c6",
  secondaryColor = "#b8d4be",
  className = "",
}: ThreeStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    const width = container.clientWidth || 600;
    const height = container.clientHeight || 600;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.z = 8.4;

    const ambient = new THREE.AmbientLight(0xfffaf3, 1.35);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.1);
    keyLight.position.set(4, 5, 6);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(secondaryColor, 6, 20);
    rimLight.position.set(-4, -3, 4);
    scene.add(rimLight);

    const group = new THREE.Group();
    scene.add(group);

    // Soft clay / ceramic pastel materials
    const matPrimary = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(primaryColor),
      roughness: 0.48,
      metalness: 0.04,
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
    });

    const matSecondary = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(secondaryColor),
      roughness: 0.5,
      metalness: 0.04,
      clearcoat: 0.35,
    });

    const matButter = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#f5dfb0"),
      roughness: 0.5,
      metalness: 0.04,
      clearcoat: 0.3,
    });

    const matLavender = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#d5ccf0"),
      roughness: 0.5,
      metalness: 0.04,
      clearcoat: 0.3,
    });

    const charms: {
      mesh: THREE.Object3D;
      baseY: number;
      speed: number;
      offset: number;
    }[] = [];

    const addCharm = (mesh: THREE.Object3D, x: number, y: number, z: number, speed: number, offset: number) => {
      mesh.position.set(x, y, z);
      group.add(mesh);
      charms.push({ mesh, baseY: y, speed, offset });
    };

    // Build small cute 3D geometries distributed around the outer frame so center text stays crisp
    const heartGeo = new THREE.ExtrudeGeometry(createHeartShape(), {
      depth: 0.25,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.08,
      bevelThickness: 0.08,
    });
    heartGeo.center();

    const tinySphereGeo = new THREE.SphereGeometry(0.24, 24, 24);
    const tinyTorusGeo = new THREE.TorusGeometry(0.32, 0.1, 16, 48);
    const tinyGemGeo = new THREE.OctahedronGeometry(0.28, 0);
    const tinyStarGeo = new THREE.IcosahedronGeometry(0.26, 0);
    const tinyDonutGeo = new THREE.TorusKnotGeometry(0.24, 0.08, 64, 16);

    if (variant === "heart-gem" || variant === "hero-orbit") {
      const h1 = new THREE.Mesh(heartGeo, matPrimary);
      h1.rotation.z = Math.PI;
      h1.scale.setScalar(0.34);
      addCharm(h1, -3.1, 2.0, 0.2, 1.1, 0);

      const h2 = new THREE.Mesh(heartGeo, matButter);
      h2.rotation.z = Math.PI;
      h2.scale.setScalar(0.26);
      addCharm(h2, 3.2, -1.8, 0.4, 1.3, 1.4);

      addCharm(new THREE.Mesh(tinyTorusGeo, matSecondary), 3.1, 2.1, -0.3, 0.9, 2.1);
      addCharm(new THREE.Mesh(tinySphereGeo, matLavender), -3.2, -1.9, 0.1, 1.2, 0.7);
      addCharm(new THREE.Mesh(tinyGemGeo, matPrimary), 0.1, 2.55, -0.4, 1.0, 2.9);
    } else if (variant === "torus-orbit") {
      addCharm(new THREE.Mesh(tinyDonutGeo, matPrimary), -3.0, 1.9, 0.2, 1.0, 0.3);
      addCharm(new THREE.Mesh(tinyTorusGeo, matSecondary), 3.1, -1.7, 0.3, 1.2, 1.6);
      addCharm(new THREE.Mesh(tinySphereGeo, matButter), 3.0, 2.0, -0.2, 0.9, 2.4);
      addCharm(new THREE.Mesh(tinyStarGeo, matLavender), -2.9, -2.0, 0.1, 1.3, 1.1);
    } else if (variant === "dual-spheres") {
      addCharm(new THREE.Mesh(tinySphereGeo, matPrimary), -3.0, 1.8, 0.2, 1.1, 0);
      addCharm(new THREE.Mesh(tinySphereGeo, matSecondary), 3.0, 1.8, 0.2, 1.1, 1.5);
      addCharm(new THREE.Mesh(tinyTorusGeo, matButter), -3.1, -1.8, -0.1, 0.95, 0.8);
      addCharm(new THREE.Mesh(tinyGemGeo, matLavender), 3.0, -1.9, 0.3, 1.25, 2.2);
    } else if (variant === "crystal-prism") {
      addCharm(new THREE.Mesh(tinyGemGeo, matPrimary), -3.1, 2.0, 0.2, 1.15, 0.2);
      addCharm(new THREE.Mesh(tinyGemGeo, matButter), 3.2, 1.7, -0.1, 1.0, 1.4);
      addCharm(new THREE.Mesh(tinySphereGeo, matSecondary), -2.9, -1.9, 0.3, 1.2, 2.0);
      addCharm(new THREE.Mesh(tinyTorusGeo, matLavender), 3.0, -2.0, 0.1, 0.9, 0.9);
    } else if (variant === "laugh-bubbles") {
      [matPrimary, matSecondary, matButter, matLavender, matPrimary, matSecondary].forEach((m, i) => {
        const s = new THREE.Mesh(tinySphereGeo, m);
        s.scale.setScalar(0.75 + (i % 3) * 0.25);
        const x = i % 2 === 0 ? -3.1 + (i * 0.12) : 3.1 - (i * 0.12);
        const y = 2.0 - i * 0.78;
        addCharm(s, x, y, (i % 2) * 0.3, 1.0 + i * 0.12, i * 0.9);
      });
    } else if (variant === "night-moon") {
      const crescent = new THREE.Mesh(
        new THREE.TorusGeometry(0.38, 0.12, 16, 48, Math.PI * 1.3),
        matButter,
      );
      crescent.rotation.z = 0.7;
      addCharm(crescent, 3.0, 2.0, 0.2, 0.95, 0.4);
      addCharm(new THREE.Mesh(tinyStarGeo, matLavender), -3.0, 2.0, 0.1, 1.2, 1.2);
      addCharm(new THREE.Mesh(tinyStarGeo, matPrimary), -2.9, -1.8, 0.2, 1.1, 2.5);
      addCharm(new THREE.Mesh(tinySphereGeo, matSecondary), 3.1, -1.9, -0.2, 1.0, 0.8);
    } else if (variant === "chaos-shards") {
      for (let i = 0; i < 6; i++) {
        const mats = [matPrimary, matSecondary, matButter, matLavender];
        const shard = new THREE.Mesh(new THREE.TetrahedronGeometry(0.24, 0), mats[i % mats.length]);
        const side = i % 2 === 0 ? -1 : 1;
        addCharm(shard, side * (2.8 + (i % 2) * 0.4), 1.9 - i * 0.72, 0.2, 1.2 + i * 0.1, i);
      }
    } else {
      addCharm(new THREE.Mesh(tinyStarGeo, matButter), -3.0, 2.0, 0.2, 1.1, 0.2);
      addCharm(new THREE.Mesh(tinyDonutGeo, matPrimary), 3.1, 1.9, 0.1, 1.0, 1.6);
      const h = new THREE.Mesh(heartGeo, matSecondary);
      h.rotation.z = Math.PI;
      h.scale.setScalar(0.3);
      addCharm(h, -3.1, -1.8, 0.3, 1.15, 2.2);
      addCharm(new THREE.Mesh(tinyGemGeo, matLavender), 3.0, -1.9, 0.2, 1.25, 0.9);
    }

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerRef.current.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerRef.current.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const onResize = () => {
      if (!renderer || !container) return;
      const w = container.clientWidth || 600;
      const h = container.clientHeight || 600;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();

    const renderLoop = () => {
      const t = clock.getElapsedTime();
      if (!prefersReduced) {
        // Playful entry scale pop during the first 0.75s
        const entry = Math.min(1, t / 0.75);
        const easeOutBack = 1 + 2.2 * Math.pow(entry - 1, 3) + 1.2 * Math.pow(entry - 1, 2);
        group.scale.setScalar(entry < 1 ? Math.max(0.01, easeOutBack) : 1);

        group.rotation.y = pointerRef.current.x * 0.14;
        group.rotation.x = -pointerRef.current.y * 0.1;

        for (const c of charms) {
          c.mesh.position.y = c.baseY + Math.sin(t * c.speed + c.offset) * 0.18;
          c.mesh.rotation.x += 0.008 * c.speed;
          c.mesh.rotation.y += 0.011 * c.speed;
        }
      }
      renderer?.render(scene, camera);
      if (!prefersReduced) {
        rafId = requestAnimationFrame(renderLoop);
      }
    };

    renderLoop();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      ro.disconnect();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer?.dispose();
      renderer?.domElement.remove();
    };
  }, [variant, primaryColor, secondaryColor, prefersReduced]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden opacity-90 ${className}`}
    />
  );
}
