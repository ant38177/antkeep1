import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ExternalLink } from 'lucide-react';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AntScalePreset,
  FILAMENT_SWATCHES,
  FeederParams,
  PreviewSettings,
} from '../types/feeder';
import {
  DishMetrics,
  buildAntScaleModel,
  buildFeederDish,
} from '../utils/geometryBuilder';
import { AppLang, STRINGS, SWATCH_LABELS } from '../i18n/translations';

interface DishViewportProps {
  lang: AppLang;
  onChangeLang: (lang: AppLang) => void;
  params: FeederParams;
  preview: PreviewSettings;
  onUpdatePreview: (patch: Partial<PreviewSettings>) => void;
  onDishBuilt: (
    geometry: THREE.BufferGeometry,
    metrics: DishMetrics
  ) => void;
  panelOpen: boolean;
  onTogglePanel: () => void;
}

type CameraPreset = 'iso' | 'top' | 'side' | 'closeup';

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  iso: { pos: [24, 22, 26], target: [0, 3, 0] },
  top: { pos: [0.01, 36, 0.01], target: [0, 2, 0] },
  side: { pos: [0, 7, 34], target: [0, 4, 0] },
  closeup: { pos: [14, 12, 16], target: [0, 2.5, 0] },
};

function createBuildPlateTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // 60mm x 60mm build plate mapped to 1024px
    ctx.fillStyle = '#E8ECF2';
    ctx.fillRect(0, 0, size, size);

    const mmCount = 60;
    const pxPerMm = size / mmCount;

    // 1mm minor lines
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.06)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= mmCount; i++) {
      const p = Math.round(i * pxPerMm) + 0.5;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    // 5mm major lines
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= mmCount; i += 5) {
      const p = Math.round(i * pxPerMm) + 0.5;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    // Center crosshairs
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.35)';
    ctx.lineWidth = 2;
    const mid = size / 2 + 0.5;
    ctx.beginPath();
    ctx.moveTo(mid, 0);
    ctx.lineTo(mid, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, mid);
    ctx.lineTo(size, mid);
    ctx.stroke();

    // Outer scale markings
    ctx.fillStyle = 'rgba(71, 85, 105, 0.7)';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText('10mm grid', 20, 32);
    ctx.fillText('Build Plate (60×60mm)', 20, size - 20);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.08,
      size / 2,
      size / 2,
      size * 0.5
    );
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.28)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.10)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const DishViewport: React.FC<DishViewportProps> = ({
  lang,
  onChangeLang,
  params,
  preview,
  onUpdatePreview,
  onDishBuilt,
  panelOpen,
  onTogglePanel,
}) => {
  const t = STRINGS[lang];
  const swatchLabels = SWATCH_LABELS[lang];
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [metrics, setMetrics] = useState<DishMetrics | null>(null);

  // Refs for persistent Three.js objects across React re-renders
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const dishGroupRef = useRef<THREE.Group | null>(null);
  const antGroupRef = useRef<THREE.Group | null>(null);
  const shadowPlaneRef = useRef<THREE.Mesh | null>(null);
  const clipPlaneRef = useRef<THREE.Plane>(new THREE.Plane(new THREE.Vector3(0, 0, -1), 0));
  const camTransitionRef = useRef<{
    active: boolean;
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
  }>({
    active: false,
    targetPos: new THREE.Vector3(),
    targetLook: new THREE.Vector3(),
  });
  const requestRenderRef = useRef<() => void>(() => {});
  const autoRotateRef = useRef<boolean>(preview.autoRotate);
  autoRotateRef.current = preview.autoRotate;

  const onDishBuiltRef = useRef(onDishBuilt);
  onDishBuiltRef.current = onDishBuilt;

  // Initialize Three.js scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#ECEFF4');
    scene.fog = new THREE.Fog('#ECEFF4', 75, 160);
    sceneRef.current = scene;

    // Studio reflection environment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.5, 400);
    camera.position.set(24, 22, 26);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 3, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 12;
    controls.maxDistance = 110;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 1.5;
    controls.update();
    controlsRef.current = controls;

    // Lighting rig: warm key, cool hemisphere fill, rim highlight
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0xcbd5e1, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.9);
    keyLight.position.set(24, 38, 22);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -26;
    keyLight.shadow.camera.right = 26;
    keyLight.shadow.camera.top = 26;
    keyLight.shadow.camera.bottom = -26;
    keyLight.shadow.camera.near = 5;
    keyLight.shadow.camera.far = 100;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 0.7);
    rimLight.position.set(-25, 18, -22);
    scene.add(rimLight);

    // Millimeter build plate floor
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const plateTex = createBuildPlateTexture(maxAniso);
    const plateGeo = new THREE.PlaneGeometry(60, 60);
    plateGeo.rotateX(-Math.PI / 2);
    const plateMat = new THREE.MeshStandardMaterial({
      map: plateTex,
      roughness: 0.85,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const plateMesh = new THREE.Mesh(plateGeo, plateMat);
    plateMesh.position.y = -0.02;
    plateMesh.receiveShadow = true;
    scene.add(plateMesh);

    // Soft contact shadow plane directly beneath the dish
    const contactTex = createContactShadowTexture();
    const shadowPlaneGeo = new THREE.PlaneGeometry(34, 34);
    shadowPlaneGeo.rotateX(-Math.PI / 2);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.75,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.position.y = 0.01;
    scene.add(shadowPlane);
    shadowPlaneRef.current = shadowPlane;

    // Holders for dynamic meshes
    const dishGroup = new THREE.Group();
    scene.add(dishGroup);
    dishGroupRef.current = dishGroup;

    const antGroup = new THREE.Group();
    scene.add(antGroup);
    antGroupRef.current = antGroup;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Coalesced on-demand & damped transition render loop
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } catch {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        renderDirty = false;
        const dt = Math.min(0.1, (now - lastTime) / 1000);
        lastTime = now;

        let needsMore = false;
        const trans = camTransitionRef.current;
        if (trans.active) {
          const lambda = 9;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, trans.targetPos.x, lambda, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, trans.targetPos.y, lambda, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, trans.targetPos.z, lambda, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, trans.targetLook.x, lambda, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, trans.targetLook.y, lambda, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, trans.targetLook.z, lambda, dt);

          const distPos = camera.position.distanceTo(trans.targetPos);
          const distTarget = controls.target.distanceTo(trans.targetLook);
          if (distPos < 0.08 && distTarget < 0.05) {
            camera.position.copy(trans.targetPos);
            controls.target.copy(trans.targetLook);
            trans.active = false;
          } else {
            needsMore = true;
          }
        }

        if (autoRotateRef.current && !isSoftwareGl) {
          controls.autoRotate = true;
          needsMore = true;
        } else {
          controls.autoRotate = false;
        }

        const changed = controls.update();
        if (changed && !isSoftwareGl) {
          needsMore = true;
        }

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMore) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;

    const handleControlChange = () => {
      requestRender();
    };
    const handleControlStart = () => {
      camTransitionRef.current.active = false;
    };
    controls.addEventListener('change', handleControlChange);
    controls.addEventListener('start', handleControlStart);

    // ResizeObserver for crisp layout sync when inspector panel toggles
    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      }
    });
    resizeObserver.observe(container);

    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('change', handleControlChange);
      controls.removeEventListener('start', handleControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      plateGeo.dispose();
      plateMat.dispose();
      plateTex.dispose();
      shadowPlaneGeo.dispose();
      shadowPlaneMat.dispose();
      contactTex.dispose();
      envTex.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Rebuild 3D geometry whenever params or preview settings update
  useEffect(() => {
    const dishGroup = dishGroupRef.current;
    const antGroup = antGroupRef.current;
    const shadowPlane = shadowPlaneRef.current;
    if (!dishGroup || !antGroup) return;

    // Dispose previous dish meshes
    while (dishGroup.children.length > 0) {
      const child = dishGroup.children[0] as THREE.Mesh;
      dishGroup.remove(child);
      child.geometry?.dispose();
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => m.dispose());
      } else {
        child.material?.dispose();
      }
    }

    // Dispose previous ant meshes
    while (antGroup.children.length > 0) {
      const child = antGroup.children[0];
      antGroup.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        }
      });
    }

    const built = buildFeederDish(params, preview.nectarLevel);
    setMetrics(built.metrics);
    onDishBuiltRef.current(built.mergedPrintableGeometry, built.metrics);

    const activeClipping = preview.crossSection ? [clipPlaneRef.current] : [];

    // 3D-printed filament material
    const dishMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(preview.filamentColor),
      roughness: 0.42,
      metalness: 0.04,
      clearcoat: 0.12,
      clearcoatRoughness: 0.4,
      side: preview.crossSection ? THREE.DoubleSide : THREE.FrontSide,
      clippingPlanes: activeClipping,
      clipShadows: true,
    });

    const dishMesh = new THREE.Mesh(built.mergedPrintableGeometry, dishMat);
    dishMesh.castShadow = true;
    dishMesh.receiveShadow = true;
    dishGroup.add(dishMesh);

    // Optional cross-section cap highlight wireframe or nectar mesh
    if (built.nectarGeometry) {
      const nectarMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#E59400'),
        roughness: 0.08,
        metalness: 0.0,
        transparent: true,
        opacity: 0.72,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        side: preview.crossSection ? THREE.DoubleSide : THREE.FrontSide,
        clippingPlanes: activeClipping,
      });
      const nectarMesh = new THREE.Mesh(built.nectarGeometry, nectarMat);
      nectarMesh.renderOrder = 2;
      dishGroup.add(nectarMesh);
    }

    // Scale contact shadow plane to match dish footprint
    if (shadowPlane) {
      const scaleW = Math.max(18, built.metrics.maxOuterW * 1.45);
      const scaleL = Math.max(18, built.metrics.maxOuterL * 1.45);
      shadowPlane.scale.set(scaleW / 34, 1, scaleL / 34);
    }

    // Procedural Ant Scale Reference positioned right alongside the slope
    const antModel = buildAntScaleModel(preview.antScale);
    if (antModel) {
      const halfSpanX = built.metrics.maxOuterW / 2;
      const antOffset = preview.antScale === 'large' ? 5.8 : preview.antScale === 'medium' ? 3.5 : 2.2;
      antModel.position.set(-halfSpanX - antOffset, 0, built.metrics.maxOuterL * 0.28);
      antModel.rotation.y = -0.35;
      antGroup.add(antModel);
    }

    requestRenderRef.current();
  }, [params, preview]);

  // Trigger render when autoRotate toggles
  useEffect(() => {
    requestRenderRef.current();
  }, [preview.autoRotate]);

  const handleCameraPreset = (preset: CameraPreset) => {
    const cfg = CAMERA_PRESETS[preset];
    camTransitionRef.current.targetPos.set(...cfg.pos);
    camTransitionRef.current.targetLook.set(...cfg.target);
    camTransitionRef.current.active = true;
    requestRenderRef.current();
  };

  return (
    <div
      className={`relative bg-[#ECEFF4] overflow-hidden select-none ${
        panelOpen
          ? 'w-full h-[46vh] min-h-[260px] shrink-0 md:w-auto md:flex-1 md:h-full md:min-h-0'
          : 'w-full flex-1 h-[calc(100vh)] md:w-auto md:h-full min-h-[320px]'
      }`}
    >
      {/* Dedicated WebGL Mount */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#ECEFF4] text-slate-700 p-6 text-center">
          <div className="max-w-sm space-y-2">
            <p className="font-semibold text-base">{t.viewport.contextLostTitle}</p>
            <p className="text-sm text-slate-500">{t.viewport.contextLostDesc}</p>
          </div>
        </div>
      )}

      {/* Top-left subtle spec readout (clean unboxed typography, zero pills) */}
      <div className="absolute top-4 left-5 pointer-events-none flex flex-col gap-1 max-w-[calc(100%-220px)] sm:max-w-[60%]">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <span className="text-sm font-semibold text-slate-900 tracking-tight">
            {t.appTitle}
          </span>
          <span className="pointer-events-auto inline-flex flex-wrap items-center gap-x-2 text-xs font-medium text-slate-500">
            <a
              href="https://x.com/jin38177"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-amber-700 hover:underline transition-colors"
            >
              <span>{t.creatorLabel} @jin38177</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <a
              href="https://note.com/jin38177/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-amber-700 hover:underline transition-colors"
            >
              <span>note</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </span>
        </div>
        {metrics && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 font-mono tabular-nums">
            <span>
              {t.viewport.baseLabel} {metrics.maxOuterW}×{metrics.maxOuterL}mm
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {t.viewport.heightLabel} {metrics.overallH}mm
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {t.viewport.capacityLabel} {t.viewport.capacityApproxPrefix}
              {metrics.approxNectarVolumeMl.toFixed(2)} cc
            </span>
          </div>
        )}
      </div>

      {/* Top-right language switcher & panel collapse/expand toggle */}
      <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
        <div
          className="inline-flex items-center p-0.5 bg-white border border-slate-200 rounded-lg shadow-sm"
          role="group"
          aria-label="Language / 言語切り替え"
        >
          <button
            type="button"
            onClick={() => onChangeLang('ja')}
            className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              lang === 'ja'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            日本語
          </button>
          <button
            type="button"
            onClick={() => onChangeLang('en')}
            className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              lang === 'en'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            EN
          </button>
        </div>

        <button
          type="button"
          onClick={onTogglePanel}
          className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg shadow-sm hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {panelOpen ? t.viewport.hidePanel : t.viewport.showPanel}
        </button>
      </div>

      {/* Collapsible Bottom Control Dock (solid/rgba surface, zero backdrop-filter over WebGL) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center max-w-[94%]">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="px-3 py-1 text-[11px] font-medium text-slate-600 bg-white/95 border border-b-0 border-slate-200 rounded-t-lg hover:text-slate-900 transition-colors whitespace-nowrap cursor-pointer"
        >
          {dockOpen ? t.viewport.hideDock : t.viewport.showDock}
        </button>

        {dockOpen && (
          <div className="flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 bg-white/95 border border-slate-200 rounded-xl shadow-sm">
            {/* Camera Presets */}
            <div className="flex items-center gap-1 pr-2 border-r border-slate-200">
              {(
                [
                  ['iso', t.viewport.camera.iso],
                  ['top', t.viewport.camera.top],
                  ['side', t.viewport.camera.side],
                  ['closeup', t.viewport.camera.closeup],
                ] as [CameraPreset, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleCameraPreset(id)}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Simulated Nectar Slider */}
            <label className="flex items-center gap-2 text-xs text-slate-700 pr-2 border-r border-slate-200 whitespace-nowrap">
              <span className="font-medium">{t.viewport.nectarFill}</span>
              <input
                type="range"
                min={0}
                max={0.85}
                step={0.05}
                value={preview.nectarLevel}
                onChange={(e) =>
                  onUpdatePreview({ nectarLevel: parseFloat(e.target.value) })
                }
                className="w-20 accent-amber-600 cursor-pointer"
              />
              <span className="font-mono tabular-nums text-[11px] text-slate-500 w-8">
                {Math.round(preview.nectarLevel * 100)}%
              </span>
            </label>

            {/* Ant Scale Reference */}
            <div className="flex items-center gap-1.5 pr-2 border-r border-slate-200">
              <span className="text-xs font-medium text-slate-700 whitespace-nowrap">
                {t.viewport.antScale}
              </span>
              <select
                value={preview.antScale}
                onChange={(e) =>
                  onUpdatePreview({ antScale: e.target.value as AntScalePreset })
                }
                className="text-xs bg-slate-50 border border-slate-200 rounded-md px-2 py-1 text-slate-800 focus:outline-none focus:border-amber-600 cursor-pointer"
              >
                <option value="none">{t.viewport.antScales.none}</option>
                <option value="small">{t.viewport.antScales.small}</option>
                <option value="medium">{t.viewport.antScales.medium}</option>
                <option value="large">{t.viewport.antScales.large}</option>
              </select>
            </div>

            {/* Cross-Section & Auto-Rotate */}
            <div className="flex items-center gap-1.5 pr-2 border-r border-slate-200">
              <button
                type="button"
                onClick={() =>
                  onUpdatePreview({ crossSection: !preview.crossSection })
                }
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  preview.crossSection
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-700 bg-slate-100 hover:bg-slate-200'
                }`}
              >
                {t.viewport.crossSection}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdatePreview({ autoRotate: !preview.autoRotate })
                }
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  preview.autoRotate
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 bg-slate-100 hover:bg-slate-200'
                }`}
              >
                {t.viewport.autoRotate}
              </button>
            </div>

            {/* Filament Swatches */}
            <div
              className="flex items-center gap-1.5"
              role="group"
              aria-label={t.viewport.filamentAria}
            >
              {FILAMENT_SWATCHES.map((sw) => {
                const active = preview.filamentColor === sw.hex;
                const label = swatchLabels[sw.id] ?? sw.label;
                return (
                  <button
                    key={sw.id}
                    type="button"
                    title={label}
                    aria-label={label}
                    onClick={() => onUpdatePreview({ filamentColor: sw.hex })}
                    className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                      active
                        ? 'border-amber-600 ring-2 ring-amber-600/30 scale-110'
                        : 'border-slate-300 hover:scale-105'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
