"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

export type EstadoVisual3D = "neutral" | "autentico" | "modificado" | "registrando";

const COLORES_ESTADO: Record<
  EstadoVisual3D,
  { core: number; wire: number; ring: number; particles: number; velocidad: number }
> = {
  neutral: {
    core: 0xe84142, // Rojo Avalanche
    wire: 0xff8a8a,
    ring: 0x38bdf8,
    particles: 0xe2e8f0,
    velocidad: 1,
  },
  autentico: {
    core: 0x10b981, // Verde esmeralda
    wire: 0x6ee7b7,
    ring: 0x34d399,
    particles: 0xa7f3d0,
    velocidad: 1.2,
  },
  modificado: {
    core: 0xf43f5e, // Rojo alerta
    wire: 0xfda4af,
    ring: 0xfb7185,
    particles: 0xfecdd3,
    velocidad: 2.2,
  },
  registrando: {
    core: 0x38bdf8, // Azul cian activo
    wire: 0xbae6fd,
    ring: 0xfbbf24,
    particles: 0xe0f2fe,
    velocidad: 2.6,
  },
};

export function SelloBlockchain3D({ estado = "neutral" }: { estado?: EstadoVisual3D }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const estadoRef = useRef<EstadoVisual3D>(estado);

  useEffect(() => {
    estadoRef.current = estado;
  }, [estado]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 280;
    const height = container.clientHeight || 220;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.z = 5.2;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Iluminación
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambientLight);

    const pointLight1 = new THREE.PointLight(0xffffff, 2.4, 25);
    pointLight1.position.set(4, 4, 5);
    scene.add(pointLight1);

    const pointLight2 = new THREE.PointLight(0x38bdf8, 1.8, 25);
    pointLight2.position.set(-4, -3, 3);
    scene.add(pointLight2);

    // Grupo principal del sello
    const group = new THREE.Group();
    scene.add(group);

    // 1. Núcleo cristalino (icosaedro)
    const coreGeo = new THREE.IcosahedronGeometry(1.15, 0);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: COLORES_ESTADO.neutral.core,
      metalness: 0.25,
      roughness: 0.18,
      transparent: true,
      opacity: 0.88,
      flatShading: true,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    group.add(coreMesh);

    // 2. Jaula geodésica wireframe (red de nodos)
    const wireGeo = new THREE.IcosahedronGeometry(1.48, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: COLORES_ESTADO.neutral.wire,
      wireframe: true,
      transparent: true,
      opacity: 0.32,
    });
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);
    group.add(wireMesh);

    // 3. Dos anillos orbitales (estilo Stellar)
    const ringGeo1 = new THREE.TorusGeometry(1.95, 0.022, 16, 80);
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: COLORES_ESTADO.neutral.ring,
      transparent: true,
      opacity: 0.55,
    });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = Math.PI / 2.6;
    ring1.rotation.y = 0.35;
    group.add(ring1);

    const ringGeo2 = new THREE.TorusGeometry(2.2, 0.014, 16, 80);
    const ringMat2 = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.22,
    });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.x = -Math.PI / 3;
    ring2.rotation.y = -0.5;
    group.add(ring2);

    // 4. Partículas estelares flotantes
    const particleCount = 70;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const r = 2.1 + Math.random() * 1.4;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: COLORES_ESTADO.neutral.particles,
      size: 0.055,
      transparent: true,
      opacity: 0.8,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // Interacción suave con el mouse
    let targetRotX = 0;
    let targetRotY = 0;
    const onPointerMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      targetRotY = nx * 0.45;
      targetRotX = ny * 0.35;
    };
    window.addEventListener("mousemove", onPointerMove);

    // Responsive
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 280;
      const h = container.clientHeight || 220;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    const targetCoreColor = new THREE.Color();
    const targetWireColor = new THREE.Color();
    const targetRingColor = new THREE.Color();
    const targetParticleColor = new THREE.Color();

    let animId = 0;
    let clock = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      const cfg = COLORES_ESTADO[estadoRef.current];
      clock += 0.012 * cfg.velocidad;

      // Transición suave de colores según el estado de verificación
      targetCoreColor.setHex(cfg.core);
      targetWireColor.setHex(cfg.wire);
      targetRingColor.setHex(cfg.ring);
      targetParticleColor.setHex(cfg.particles);

      coreMat.color.lerp(targetCoreColor, 0.08);
      wireMat.color.lerp(targetWireColor, 0.08);
      ringMat1.color.lerp(targetRingColor, 0.08);
      particleMat.color.lerp(targetParticleColor, 0.08);

      // Rotación y respiración suave
      coreMesh.rotation.y += 0.008 * cfg.velocidad;
      coreMesh.rotation.x += 0.004 * cfg.velocidad;
      wireMesh.rotation.y -= 0.005 * cfg.velocidad;
      wireMesh.rotation.z += 0.003 * cfg.velocidad;

      ring1.rotation.z += 0.01 * cfg.velocidad;
      ring2.rotation.z -= 0.007 * cfg.velocidad;

      const scalePulse = 1 + Math.sin(clock * 2) * 0.035;
      coreMesh.scale.setScalar(scalePulse);

      particles.rotation.y += 0.0025;
      particles.rotation.x += 0.001;

      group.rotation.x += (targetRotX - group.rotation.x) * 0.05;
      group.rotation.y += (targetRotY - group.rotation.y) * 0.05;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("mousemove", onPointerMove);
      window.removeEventListener("resize", onResize);
      coreGeo.dispose();
      coreMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      ringGeo1.dispose();
      ringMat1.dispose();
      ringGeo2.dispose();
      ringMat2.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="w-full h-[210px] sm:h-[230px] select-none"
      aria-label="Modelo 3D interactivo del sello criptográfico en Avalanche Fuji"
    />
  );
}
