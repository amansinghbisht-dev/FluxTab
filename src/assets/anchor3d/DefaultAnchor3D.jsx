import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import DraggableWrapper from "../../components/DraggableWrapper";
import ResizableWrapper from "../../components/ResizableWrapper";
import { useDashboard } from "../../context/useDashboard";
import { resolveThemeTokens } from "../../utils/themeEngine";
import { WIDGET_MIN_SIZES, clampWidgetSize } from "../../constants/widgetSizes";
import { snapToGrid } from "../../utils/layoutHelpers";

let activeAnchorOwner = null;

const SHADER_VERTEX = `
  varying vec3 vNormal;
  varying vec3 vPos;
  uniform float uTime;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPos = position;
    vec3 displaced = position + normal * (sin(position.y * 3.0 + uTime * 1.4) * 0.045);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const SHADER_FRAGMENT = `
  varying vec3 vNormal;
  varying vec3 vPos;
  uniform vec3 uColor;
  uniform float uTime;
  void main() {
    float fresnel = pow(1.0 - abs(dot(vNormal, vec3(0.0, 0.0, 1.0))), 2.1);
    float wave = 0.5 + 0.5 * sin(vPos.y * 3.2 - uTime * 1.6 + vPos.x * 2.0);
    vec3 shift = mix(uColor, vec3(0.75, 0.9, 1.0), wave * 0.45);
    vec3 col = mix(uColor * 0.55, shift, fresnel + 0.25);
    gl_FragColor = vec4(col, 0.86);
  }
`;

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
    {variant === "orb" || variant === "shader" ? (
      <>
        <circle
          cx="80"
          cy="80"
          r="42"
          fill="url(#ft-anchor-glow)"
          stroke={accent}
          strokeWidth="1.8"
          strokeOpacity="0.85"
        />
        <circle cx="80" cy="80" r="18" fill={accent} fillOpacity="0.35" />
      </>
    ) : variant === "gyro" || variant === "sphere" ? (
      <>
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
      <>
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
        <polygon
          points="80,28 118,56 104,116 56,116 42,56"
          fill="none"
          stroke={accent}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="80" cy="80" r="6" fill={accent} />
      </>
    )}
  </svg>
);

const DefaultAnchor3D = ({
  id,
  initialX,
  initialY,
  initialW,
  initialH,
  zIndex,
  variant = "crystal", // "crystal" | "torus" | "gyro" | "octa" | "sphere" | "orb" | "shader"
  renderStyle = "wireframe",
  spinSpeed = 1,
  modelScale = 1,
  autoSpin = true,
  interactiveOrbit = true,
  widgetStyle,
  onGuidesChange,
}) => {
  const { updateWidget, theme, settings, uiMode } = useDashboard();
  const gridSnap = settings?.gridSnap || 0;
  const resolved = resolveThemeTokens(theme);
  const modelColor = widgetStyle?.accentColor || resolved.accent;

  const [minW, minH] = WIDGET_MIN_SIZES.anchor3d;
  const [liveSize, setLiveSize] = useState(null);
  const size = liveSize ?? {
    width: Math.max(initialW || 240, minW),
    height: Math.max(initialH || 240, minH),
  };

  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const materialRefs = useRef({ primary: null, secondary: null, shader: null });
  const spinOffsetRef = useRef({ x: 0, y: 0 });
  const dragOrbitRef = useRef({ active: false, lastX: 0, lastY: 0 });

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

  useEffect(() => {
    const { primary, secondary, shader } = materialRefs.current;
    if (primary) primary.color.set(modelColor);
    if (secondary) secondary.color.set(modelColor);
    if (shader?.uniforms?.uColor) shader.uniforms.uColor.value.set(modelColor);
  }, [modelColor]);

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
    const clampedScale = Math.max(0.55, Math.min(1.6, modelScale || 1));
    group.scale.setScalar(clampedScale);
    scene.add(group);

    if (renderStyle !== "wireframe" || variant === "orb") {
      const ambient = new THREE.AmbientLight(0xffffff, 0.65);
      const dir = new THREE.DirectionalLight(0xffffff, 1.15);
      dir.position.set(3, 4, 5);
      scene.add(ambient, dir);
    }

    const accentColor = new THREE.Color(modelColor);
    const primaryMat =
      renderStyle === "solid"
        ? new THREE.MeshStandardMaterial({
            color: accentColor,
            roughness: 0.32,
            metalness: 0.35,
            transparent: true,
            opacity: 0.88,
          })
        : new THREE.MeshBasicMaterial({
            color: accentColor,
            wireframe: true,
            transparent: true,
            opacity: 0.9,
          });

    const secondaryMat =
      renderStyle === "hybrid"
        ? new THREE.MeshStandardMaterial({
            color: accentColor,
            roughness: 0.38,
            metalness: 0.25,
            transparent: true,
            opacity: 0.32,
            side: THREE.DoubleSide,
          })
        : new THREE.MeshBasicMaterial({
            color: accentColor,
            transparent: true,
            opacity: 0.45,
            side: THREE.DoubleSide,
          });

    let shaderMat = null;
    materialRefs.current = {
      primary: primaryMat,
      secondary: secondaryMat,
      shader: null,
    };

    if (variant === "shader") {
      shaderMat = new THREE.ShaderMaterial({
        vertexShader: SHADER_VERTEX,
        fragmentShader: SHADER_FRAGMENT,
        transparent: true,
        uniforms: {
          uColor: { value: accentColor.clone() },
          uTime: { value: 0 },
        },
      });
      materialRefs.current.shader = shaderMat;
      const geo = new THREE.SphereGeometry(1.06, 36, 36);
      group.add(new THREE.Mesh(geo, shaderMat));
    } else if (variant === "orb") {
      const coreGeo = new THREE.SphereGeometry(0.68, 28, 28);
      const haloGeo = new THREE.SphereGeometry(1.1, 24, 18);
      const coreMat = new THREE.MeshStandardMaterial({
        color: accentColor,
        roughness: 0.25,
        metalness: 0.2,
        transparent: true,
        opacity: 0.78,
      });
      const haloMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        wireframe: true,
        transparent: true,
        opacity: 0.28,
      });
      materialRefs.current.primary = coreMat;
      materialRefs.current.secondary = haloMat;
      group.add(new THREE.Mesh(coreGeo, coreMat), new THREE.Mesh(haloGeo, haloMat));
    } else if (variant === "torus") {
      const knotGeo = new THREE.TorusKnotGeometry(0.9, 0.26, 72, 12);
      group.add(new THREE.Mesh(knotGeo, primaryMat));
      if (renderStyle === "hybrid") {
        group.add(new THREE.Mesh(knotGeo, secondaryMat));
      }
    } else if (variant === "gyro") {
      const outerGeo = new THREE.TorusGeometry(1.22, 0.035, 12, 64);
      const midGeo = new THREE.TorusGeometry(0.9, 0.035, 12, 56);
      const coreGeo = new THREE.OctahedronGeometry(0.45, 0);
      const outer = new THREE.Mesh(outerGeo, primaryMat);
      const mid = new THREE.Mesh(midGeo, secondaryMat);
      mid.rotation.x = Math.PI / 3;
      const core = new THREE.Mesh(coreGeo, primaryMat);
      group.add(outer, mid, core);
    } else if (variant === "octa") {
      const octaGeo = new THREE.OctahedronGeometry(1.08, 0);
      const innerGeo = new THREE.OctahedronGeometry(0.62, 0);
      group.add(
        new THREE.Mesh(octaGeo, primaryMat),
        new THREE.Mesh(innerGeo, secondaryMat),
      );
    } else if (variant === "sphere") {
      const sphereGeo = new THREE.SphereGeometry(1.02, 18, 14);
      const ringGeo = new THREE.TorusGeometry(1.36, 0.025, 10, 64);
      const ringMesh = new THREE.Mesh(ringGeo, secondaryMat);
      ringMesh.rotation.x = Math.PI / 2.2;
      group.add(new THREE.Mesh(sphereGeo, primaryMat), ringMesh);
    } else {
      const icoGeo = new THREE.IcosahedronGeometry(0.95, 0);
      const icoMesh = new THREE.Mesh(icoGeo, primaryMat);
      const ringGeo = new THREE.TorusGeometry(1.38, 0.025, 10, 64);
      const ringMesh = new THREE.Mesh(ringGeo, secondaryMat);
      ringMesh.rotation.x = Math.PI / 2.6;
      ringMesh.rotation.y = Math.PI / 8;
      group.add(icoMesh, ringMesh);
      if (renderStyle === "hybrid") {
        group.add(new THREE.Mesh(icoGeo, secondaryMat));
      }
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
    const speedFactor = Math.max(0, Math.min(3, spinSpeed ?? 1));
    const startTime = performance.now();

    const animate = () => {
      if (!inView) return;
      rafId = requestAnimationFrame(animate);
      const elapsed = (performance.now() - startTime) * 0.001;

      if (autoSpin) {
        group.rotation.y += 0.005 * speedFactor;
        group.rotation.x += 0.002 * speedFactor;
      }

      if (variant === "orb") {
        // 4s inhale / 4s exhale calm focus breathing curve
        const pulse = 1 + Math.sin(elapsed * ((Math.PI * 2) / 8)) * 0.16;
        group.scale.setScalar(clampedScale * pulse);
      }

      if (shaderMat) {
        shaderMat.uniforms.uTime.value = elapsed * Math.max(0.4, speedFactor);
      }

      currentTilt.x += (targetTilt.x - currentTilt.x) * 0.06;
      currentTilt.y += (targetTilt.y - currentTilt.y) * 0.06;

      scene.rotation.x = currentTilt.x + spinOffsetRef.current.x;
      scene.rotation.y = currentTilt.y + spinOffsetRef.current.y;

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
      materialRefs.current = { primary: null, secondary: null, shader: null };
      if (activeAnchorOwner === id) {
        activeAnchorOwner = null;
      }
    };
  }, [
    id,
    isStaticMode,
    variant,
    renderStyle,
    spinSpeed,
    modelScale,
    autoSpin,
    modelColor,
  ]);

  const handleResize = (event, { size: newSize }) => {
    setLiveSize(newSize);
  };

  const handleResizeStop = (event, { size: newSize }) => {
    setLiveSize(null);
    const snapped = clampWidgetSize(
      "anchor3d",
      gridSnap ? snapToGrid(newSize.width, gridSnap) : newSize.width,
      gridSnap ? snapToGrid(newSize.height, gridSnap) : newSize.height,
    );
    updateWidget(id, { w: snapped.w, h: snapped.h });
  };

  const handleDragStop = (event, data) => {
    updateWidget(id, { x: data.x, y: data.y });
  };

  const maxW =
    typeof window !== "undefined"
      ? Math.max(minW, window.innerWidth - (initialX ?? 0) - 16)
      : 1400;
  const maxH =
    typeof window !== "undefined"
      ? Math.max(minH, window.innerHeight - (initialY ?? 0) - 16)
      : 1000;

  return (
    <DraggableWrapper
      defaultPosition={{ x: initialX ?? 0, y: initialY ?? 0 }}
      onStop={handleDragStop}
      onGuidesChange={onGuidesChange}
      id={id}
      zIndex={zIndex}
    >
      <div style={{ width: size.width, height: size.height }}>
        <ResizableWrapper
          width={size.width}
          height={size.height}
          minConstraints={[minW, minH]}
          maxConstraints={[maxW, maxH]}
          className={`ft-frameless-resizable ${
            uiMode === "edit" ? "ft-edit-frameless-outline rounded-2xl" : ""
          }`}
          onResize={handleResize}
          onResizeStop={handleResizeStop}
        >
          <div
            ref={containerRef}
            onPointerDown={(e) => {
              if (!interactiveOrbit || uiMode === "edit") return;
              if (e.altKey || e.shiftKey) {
                e.stopPropagation();
                dragOrbitRef.current = {
                  active: true,
                  lastX: e.clientX,
                  lastY: e.clientY,
                };
              }
            }}
            onPointerMove={(e) => {
              if (!dragOrbitRef.current.active) return;
              const dx = e.clientX - dragOrbitRef.current.lastX;
              const dy = e.clientY - dragOrbitRef.current.lastY;
              dragOrbitRef.current.lastX = e.clientX;
              dragOrbitRef.current.lastY = e.clientY;
              spinOffsetRef.current.y += dx * 0.012;
              spinOffsetRef.current.x += dy * 0.012;
            }}
            onPointerUp={() => {
              dragOrbitRef.current.active = false;
            }}
            title={
              interactiveOrbit
                ? "Drag to move · Shift+Drag to orbit 3D model"
                : undefined
            }
            className="relative w-full h-full flex items-center justify-center bg-transparent cursor-grab active:cursor-grabbing overflow-visible"
          >
            {isStaticMode ? (
              <StaticAnchorFallback
                accent={modelColor}
                variant={variant}
              />
            ) : (
              <canvas
                ref={canvasRef}
                aria-label="Interactive 3D Anchor"
                className="w-full h-full block"
              />
            )}
            {slotDenied && uiMode === "edit" && (
              <span className="absolute bottom-2 px-2 py-0.5 rounded-full bg-black/60 text-[10px] text-[var(--ft-muted)] pointer-events-none">
                Static preview (1 active WebGL)
              </span>
            )}
          </div>
        </ResizableWrapper>
      </div>
    </DraggableWrapper>
  );
};

export default DefaultAnchor3D;
