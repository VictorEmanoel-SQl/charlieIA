/**
 * DrawingDisplay.jsx — Componente para exibir desenhos no cenário 3D
 * Cavalete/quadro que mostra o desenho com animação de traços (stroke-dasharray)
 */

import { useRef, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { prepareSVGForAnimation } from './draw';

/**
 * Cavalete/quadro no mundo 3D
 */
export function DrawingEasel({ position = [0, 0, 0], drawing, onAnimationComplete }) {
  const groupRef = useRef();
  const canvasRef = useRef();
  const [texture, setTexture] = useState(null);
  const [animationProgress, setAnimationProgress] = useState(0);
  const [strokesData, setStrokesData] = useState(null);

  // Preparar dados do SVG para animação
  useEffect(() => {
    if (drawing?.file) {
      const parsed = prepareSVGForAnimation(drawing.file);
      setStrokesData(parsed);
      // Criar texture inicial (em branco)
      createBlankTexture(parsed);
    }
  }, [drawing]);

  // Criar texture em branco para começar animação
  function createBlankTexture(parsed) {
    const canvas = document.createElement('canvas');
    canvas.width = parseInt(parsed.width) || 400;
    canvas.height = parseInt(parsed.height) || 400;
    const ctx = canvas.getContext('2d');

    // Fundo
    ctx.fillStyle = parsed.bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    setTexture(tex);
    canvasRef.current = canvas;
  }

  // Animar traços progressivamente
  useFrame((_, delta) => {
    if (!strokesData || !canvasRef.current || animationProgress >= 1) return;

    const duration = 3000; // 3 segundos total
    const elapsed = animationProgress * duration;
    const strokeDuration = duration / strokesData.strokes.length;

    setAnimationProgress(prev => {
      const next = Math.min(1, prev + delta * (1 / 3)); // ~3s
      return next;
    });

    // Redesenhar canvas com traços animados
    if (canvasRef.current) {
      drawAnimatedStrokes(canvasRef.current, strokesData, animationProgress);
      if (texture) {
        texture.needsUpdate = true;
      }
    }

    if (animationProgress >= 1 && onAnimationComplete) {
      onAnimationComplete();
    }
  });

  // Desenhar traços com stroke-dashoffset simulado via canvas
  function drawAnimatedStrokes(canvas, parsed, progress) {
    const ctx = canvas.getContext('2d');
    const totalStrokes = parsed.strokes.length;
    const strokeProgress = progress * totalStrokes;

    // Limpar e redesenhar fundo
    ctx.fillStyle = parsed.bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Desenhar traços completos
    for (let i = 0; i < Math.floor(strokeProgress); i++) {
      drawStroke(ctx, parsed.strokes[i], 1);
    }

    // Desenhar traço atual parcial
    const currentStrokeIndex = Math.floor(strokeProgress);
    if (currentStrokeIndex < totalStrokes) {
      const partialProgress = strokeProgress - currentStrokeIndex;
      drawStroke(ctx, parsed.strokes[currentStrokeIndex], partialProgress);
    }
  }

  function drawStroke(ctx, stroke, progress) {
    if (!stroke.d) return;

    ctx.beginPath();
    ctx.strokeStyle = stroke.stroke;
    ctx.lineWidth = stroke.strokeWidth;
    ctx.globalAlpha = stroke.opacity;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Parse path data simplificado (apenas M, L, Q, Z)
    const commands = parsePathData(stroke.d);
    let firstPoint = true;

    for (const cmd of commands) {
      if (cmd.type === 'M') {
        ctx.moveTo(cmd.x, cmd.y);
        firstPoint = false;
      } else if (cmd.type === 'L') {
        ctx.lineTo(cmd.x, cmd.y);
      } else if (cmd.type === 'Q') {
        // Quadratic curve - aproximar com lineTo para simplicidade
        ctx.lineTo(cmd.x, cmd.y);
      } else if (cmd.type === 'Z') {
        ctx.closePath();
      }
    }

    // Para animação parcial, usar stroke-dashoffset via path length
    // Simplificação: desenhar path completo se progress >= 1, senão não desenhar
    // Uma implementação completa usaria Path2D e getTotalLength
    if (progress >= 1 || progress === undefined) {
      ctx.stroke();
    } else {
      // Para animação suave real, precisaríamos medir path length
      // Por simplicidade, desenhamos o path completo quando for a vez dele
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
  }

  // Parser simples de path data SVG
  function parsePathData(d) {
    const commands = [];
    const regex = /([MLQZ])([^MLQZ]*)/gi;
    let match;

    while ((match = regex.exec(d)) !== null) {
      const type = match[1].toUpperCase();
      const coords = match[2].trim().split(/\s+/).filter(c => c).map(parseFloat);

      if (type === 'M' || type === 'L') {
        for (let i = 0; i < coords.length; i += 2) {
          commands.push({ type, x: coords[i], y: coords[i + 1] });
        }
      } else if (type === 'Q') {
        for (let i = 0; i < coords.length; i += 4) {
          commands.push({ type, cp1x: coords[i], cp1y: coords[i + 1], x: coords[i + 2], y: coords[i + 3] });
        }
      } else if (type === 'Z') {
        commands.push({ type });
      }
    }

    return commands;
  }

  if (!texture) return null;

  return (
    <group ref={groupRef} position={position}>
      {/* Base do cavalete */}
      <mesh castShadow receiveShadow position={[0, -0.5, 0]}>
        <boxGeometry args={[1.5, 0.1, 1]} />
        <meshStandardMaterial color="#5d4a3a" roughness={0.8} />
      </mesh>
      <mesh castShadow receiveShadow position={[-0.6, -0.9, 0.3]} rotation={[0, 0, -0.3]}>
        <cylinderGeometry args={[0.05, 0.05, 1, 8]} />
        <meshStandardMaterial color="#4a3728" roughness={0.8} />
      </mesh>
      <mesh castShadow receiveShadow position={[0.6, -0.9, 0.3]} rotation={[0, 0, 0.3]}>
        <cylinderGeometry args={[0.05, 0.05, 1, 8]} />
        <meshStandardMaterial color="#4a3728" roughness={0.8} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, -0.9, -0.5]} rotation={[0, 0, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 1, 8]} />
        <meshStandardMaterial color="#4a3728" roughness={0.8} />
      </mesh>

      {/* Quadro/Canvas */}
      <mesh
        position={[0, 0.8, 0.1]}
        rotation={[-0.15, 0, 0]}
        castShadow
        receiveShadow
      >
        <planeGeometry args={[1.2, 1.2]} />
        <meshStandardMaterial
          map={texture}
          transparent
          opacity={0.95}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Moldura */}
      <mesh position={[0, 0.8, 0.15]} rotation={[-0.15, 0, 0]}>
        <planeGeometry args={[1.3, 1.3]} />
        <meshStandardMaterial
          color="#3d2d1f"
          transparent
          opacity={0.3}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Título do desenho (texto 3D simplificado) */}
      {drawing?.title && (
        <Html position={[0, 1.6, 0]} transform={true} fullscreen={false} distanceFactor={10}>
          <div style={{
            fontSize: '14px',
            color: '#3d2d1f',
            fontFamily: 'Georgia, serif',
            textAlign: 'center',
            textShadow: '1px 1px 2px rgba(255,255,255,0.5)',
            maxWidth: '180px',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}>
            {drawing.title}
          </div>
        </Html>
      )}
    </group>
  );
}

/**
 * Galeria de desenhos expostos (múltiplos cavaletes)
 */
export function DrawingGallery({ drawings, onDrawingClick }) {
  if (!drawings || drawings.length === 0) return null;

  return (
    <group name="drawing-gallery">
      {drawings.map((drawing, i) => {
        // Dispor em semicírculo
        const angle = (i / Math.max(1, drawings.length - 1)) * Math.PI - Math.PI / 2;
        const radius = 8;
        const position = [
          Math.cos(angle) * radius,
          0,
          Math.sin(angle) * radius - 5,
        ];

        return (
          <DrawingEasel
            key={drawing.id}
            position={position}
            drawing={drawing}
            onAnimationComplete={() => {}}
          />
        );
      })}
    </group>
  );
}

export default DrawingEasel;