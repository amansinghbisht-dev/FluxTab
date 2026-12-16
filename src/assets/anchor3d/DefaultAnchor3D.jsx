import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Sparkles } from "lucide-react";
import DraggableWrapper from "../../components/DraggableWrapper";
import ResizableWrapper from "../../components/ResizableWrapper";
import { useDashboard } from "../../context/useDashboard";
import { resolveThemeTokens } from "../../utils/themeEngine";

let activeAnchorOwner = null;

const StaticAnchorFallback = ({ accent, variant }) => (
  <svg
    viewBox="0 0 160 160"
    className="w-28 h-28 select-none"
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="ft-anchor-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor={accent} stopOpacity="0.45" />
        <stop offset="100%" stopColor={accent} stopOpacity="0" />
      </radialGradient>
    </defs>
    <circle cx="80" cy="80" r="64" fill="url(#ft-anchor-glow)" />
    <ellipse
      cx="80"
      cy="80"
      rx="54"
      ry="22"
      fill="none"
      stroke={accent}
      strokeWidth="1.5"
      strokeOpacity="0.65"
      transform="rotate(-24 80 80)"
    />
    {variant === "gyro" ? (
      <>
        <circle
          cx="80"
          cy="80"
          r="38"
          fill="none"
          stroke={accent}
          strokeWidth="1.8"
          strokeOpacity="0.85"
        />
        <circle
          cx="80"
          cy="80"
          r="22"
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="1.5"
          strokeOpacity="0.7"
        />
      </>
    ) : (
      <polygon
        points="80,28 118,56 104,116 56,116 42,56"
        fill="none"
        stroke={accent}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    )}
    <circle cx="80" cy="80" r="6" fill={accent} />
  </svg>
);

const DefaultAnchor3D = ({
  id,
  initialX,
  initialY,
  initialW,
  initialH,
  title,
  variant = "crystal",
  autoSpin = true,
}) => {
  const { updateWidget, theme } = useDashboard();
  const resolved = resolveThemeTokens(theme);

  const [size, setSize] = useState({
    width: initialW || 240,
    height: initialH || 240,
  });

  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const materialRefs = useRef({ primary: null, secondary: null });

  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false,
  );
  const [webglFailed, setWebglFailed] = useState(false);
  const [slotDenied, setSlotDenied] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e) => setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const isStaticMode =
    Boolean(theme.reducedMotion) ||
    prefersReducedMotion ||
    webglFailed ||
    slotDenied;

  // Live accent updates without tearing down WebGL context
  useEffect(() => {
    const { primary, secondary } = materialRefs.current;
    if (primary) primary.color.set(resolved.accent);
    if (secondary) secondary.color.set(resolved.accent);
  }, [resolved.accent]);

  useEffect(() => {
    if (isStaticMode) return;
    if (activeAnchorOwner !== null && activeAnchorOwner !== id) {
      const frame = requestAnimationFrame(() => setSlotDenied(true));
      return () => cancelAnimationFrame(frame);
    }

    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
    } catch {
      const frame = requestAnimationFrame(() => setWebglFailed(true));
      return () => cancelAnimationFrame(frame);
    }

    activeAnchorOwner = id;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.z = 4.2;

    const group = new THREE.Group();
    scene.add(group);

    const accentColor = new THREE.Color(resolved.accent);
    const primaryMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      wireframe: true,
      transparent: true,
      opacity: 0.9,
    });
    const secondaryMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    materialRefs.current = { primary: primaryMat, secondary: secondaryMat };

    if (variant === "torus") {
      const knotGeo = new THREE.TorusKnotGeometry(0.9, 0.26, 72, 12);
      const knotMesh = new THREE.Mesh(knotGeo, primaryMat);
      group.add(knotMesh);
    } else if (variant === "gyro") {
      const outerGeo = new THREE.TorusGeometry(1.22, 0.035, 12, 64);
      const midGeo = new THREE.TorusGeometry(0.9, 0.035, 12, 56);
      const coreGeo = new THREE.OctahedronGeometry(0.45, 0);
      const outer = new THREE.Mesh(outerGeo, primaryMat);
      const mid = new THREE.Mesh(midGeo, secondaryMat);
      mid.rotation.x = Math.PI / 3;
      const core = new THREE.Mesh(coreGeo, primaryMat);
      group.add(outer, mid, core);
    } else {
      const icoGeo = new THREE.IcosahedronGeometry(0.95, 0);
      const icoMesh = new THREE.Mesh(icoGeo, primaryMat);
      const ringGeo = new THREE.TorusGeometry(1.38, 0.025, 10, 64);
      const ringMesh = new THREE.Mesh(ringGeo, secondaryMat);
      ringMesh.rotation.x = Math.PI / 2.6;
      ringMesh.rotation.y = Math.PI / 8;
      group.add(icoMesh, ringMesh);
    }

    const syncSize = () => {
      const w = Math.max(100, container.clientWidth);
      const h = Math.max(100, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    syncSize();

    const resizeObserver = new ResizeObserver(syncSize);
    resizeObserver.observe(container);

    const targetTilt = { x: 0, y: 0 };
    const currentTilt = { x: 0, y: 0 };

    const allowPointerTilt =
      !window.matchMedia("(pointer: coarse)").matches &&
      window.innerWidth >= 1024;

    const handlePointerMove = (e) => {
      if (!allowPointerTilt) return;
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      targetTilt.y = nx * 0.65;
      targetTilt.x = ny * 0.45;
    };

    if (allowPointerTilt) {
      window.addEventListener("pointermove", handlePointerMove, {
        passive: true,
      });
    }

    let inView = true;
    let rafId = 0;

    const animate = () => {
      if (!inView) return;
      rafId = requestAnimationFrame(animate);

      if (autoSpin) {
        group.rotation.y += 0.005;
        group.rotation.x += 0.002;
      }

      currentTilt.x += (targetTilt.x - currentTilt.x) * 0.06;
      currentTilt.y += (targetTilt.y - currentTilt.y) * 0.06;

      scene.rotation.x = currentTilt.x;
      scene.rotation.y = currentTilt.y;

      renderer.render(scene, camera);
    };

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries[0]?.isIntersecting ?? true;
        inView = visible;
        if (visible) {
          cancelAnimationFrame(rafId);
          animate();
        } else {
          cancelAnimationFrame(rafId);
        }
      },
      { threshold: 0.05 },
    );
    intersectionObserver.observe(container);

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      if (allowPointerTilt) {
        window.removeEventListener("pointermove", handlePointerMove);
      }
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
      materialRefs.current = { primary: null, secondary: null };
      if (activeAnchorOwner === id) {
        activeAnchorOwner = null;
      }
    };
  }, [id, isStaticMode, variant, autoSpin, resolved.accent]);

  const handleResize = (event, { size: newSize }) => {
    setSize(newSize);
  };

  const handleResizeStop = (event, { size: newSize }) => {
    setSize(newSize);
    updateWidget(id, { w: newSize.width, h: newSize.height });
  };

  const handleDragStop = (event, data) => {
    updateWidget(id, { x: data.x, y: data.y });
  };

  return (
    <DraggableWrapper
      defaultPosition={{ x: initialX ?? 0, y: initialY ?? 0 }}
      onStop={handleDragStop}
      id={id}
    >
      <div style={{ width: size.width, height: size.height }}>
        <ResizableWrapper
          width={size.width}
          height={size.height}
          minConstraints={[180, 180]}
          onResize={handleResize}
          onResizeStop={handleResizeStop}
        >
          <div className="flex flex-col w-full h-full ft-widget-shell rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-3 h-7 w-full ft-widget-header shrink-0 cursor-grab active:cursor-grabbing">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--ft-muted)] truncate">
                <Sparkles className="w-3 h-3 text-[var(--ft-accent)] shrink-0" />
                <span className="truncate">{title || "3D Anchor"}</span>
              </div>
              <div className="w-8 h-1 bg-white/20 rounded-full shrink-0" />
            </div>

            <div
              ref={containerRef}
              className="relative flex-1 w-full h-full flex items-center justify-center overflow-hidden"
            >
              {isStaticMode ? (
                <StaticAnchorFallback
                  accent={resolved.accent}
                  variant={variant}
                />
              ) : (
                <canvas
                  ref={canvasRef}
                  aria-label="Interactive 3D Anchor"
                  className="w-full h-full block"
                />
              )}
            </div>
          </div>
        </ResizableWrapper>
      </div>
    </DraggableWrapper>
  );
};

export default DefaultAnchor3D;
