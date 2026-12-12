import React, { useEffect, useRef } from 'react';
import { VoiceState } from '../../hooks/useVoiceAgent';
import { speechEngine } from '../../lib/speech';

interface VoiceOrbProps {
  state: VoiceState;
  onClick?: () => void;
}

export const VoiceOrb: React.FC<VoiceOrbProps> = ({ state, onClick }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let step = 0;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;
      step += 0.05;

      // Sample real-time audio frequency data from microphone
      const freqData = speechEngine.getAudioFrequencyData();
      let avgFreq = 0;
      if (freqData && freqData.length > 0) {
        let sum = 0;
        for (let i = 0; i < Math.min(16, freqData.length); i++) {
          sum += freqData[i];
        }
        avgFreq = (sum / 16) / 255; // 0.0 to 1.0
      }

      // Base radius with frequency reactivity
      const dynamicBoost = state === 'listening' ? avgFreq * 24 : state === 'speaking' ? (Math.sin(step * 3) * 8 + 12) : 0;
      const baseRadius = 65 + dynamicBoost;

      // Color palette based on state
      let primaryColor = 'rgba(14, 124, 134, ';   // AuraMed Clinical Teal (#0E7C86)
      let secondaryColor = 'rgba(6, 182, 212, ';  // Biophotonic Cyan (#06B6D4)
      let coreAura = 'rgba(45, 212, 191, ';       // Soft Mint

      if (state === 'listening') {
        primaryColor = 'rgba(20, 184, 166, ';     // Mint (#14B8A6)
        secondaryColor = 'rgba(45, 212, 191, ';   // Bright Mint
        coreAura = 'rgba(255, 255, 255, ';
      } else if (state === 'speaking') {
        primaryColor = 'rgba(11, 87, 208, ';      // Trust Navy (#0B57D0)
        secondaryColor = 'rgba(45, 212, 191, ';   // Mint
        coreAura = 'rgba(56, 189, 248, ';         // Light Blue
      } else if (state === 'thinking') {
        primaryColor = 'rgba(11, 87, 208, ';      // Trust Navy
        secondaryColor = 'rgba(14, 124, 134, ';   // Teal
        coreAura = 'rgba(147, 197, 253, ';        // Soft Blue
      } else if (state === 'error') {
        // Warm amber / coral for errors (no harsh alarm red per design guidelines)
        primaryColor = 'rgba(245, 158, 11, ';     // Warm Amber (#F59E0B)
        secondaryColor = 'rgba(224, 109, 83, ';   // Coral (#E06D53)
        coreAura = 'rgba(254, 243, 199, ';
      }

      // Outer animated bio-harmonic resonance rings
      const numRings = state === 'thinking' ? 4 : 3;
      for (let i = 1; i <= numRings; i++) {
        const ringMultiplier = state === 'listening' ? (1 + avgFreq * 1.5) : 1;
        const waveRadius = baseRadius + (Math.sin(step * 1.5 + i * 1.2) * 8 * ringMultiplier) + (i * 20);
        const opacity = Math.max(0, 0.4 - (i * 0.09) + (avgFreq * 0.35));
        
        ctx.beginPath();
        ctx.arc(centerX, centerY, Math.max(10, waveRadius), 0, Math.PI * 2);
        ctx.strokeStyle = `${primaryColor}${opacity})`;
        ctx.lineWidth = 1.8 + (avgFreq * 2.5);
        ctx.stroke();

        // Orbital harmonic dots when thinking
        if (state === 'thinking') {
          const orbitAngle = step * (i % 2 === 0 ? 1 : -1) + (i * Math.PI / 2);
          const orbitX = centerX + Math.cos(orbitAngle) * waveRadius;
          const orbitY = centerY + Math.sin(orbitAngle) * waveRadius;
          ctx.beginPath();
          ctx.arc(orbitX, orbitY, 3.5, 0, Math.PI * 2);
          ctx.fillStyle = `${coreAura}0.85)`;
          ctx.fill();
        }
      }

      // Central Presence Sphere Radial Gradient
      const gradient = ctx.createRadialGradient(
        centerX, centerY, 6,
        centerX, centerY, baseRadius + Math.sin(step * 1.2) * 8
      );
      
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(0.25, `${coreAura}0.95)`);
      gradient.addColorStop(0.65, `${secondaryColor}0.75)`);
      gradient.addColorStop(0.9, `${primaryColor}0.4)`);
      gradient.addColorStop(1, `${primaryColor}0.05)`);

      ctx.beginPath();
      ctx.arc(centerX, centerY, baseRadius, 0, Math.PI * 2);
      ctx.fillStyle = gradient;
      ctx.shadowColor = `${primaryColor}0.85)`;
      ctx.shadowBlur = state === 'speaking' || state === 'thinking' || avgFreq > 0.1 ? 44 : 26;
      ctx.fill();

      // Fluid bio-harmonic surface membrane
      ctx.beginPath();
      const numPoints = 72;
      for (let i = 0; i <= numPoints; i++) {
        const angle = (i / numPoints) * Math.PI * 2;
        const amp = state === 'speaking' 
          ? (Math.sin(angle * 6 + step * 4) * 6 + 4) 
          : state === 'thinking' 
          ? (Math.sin(angle * 12 + step * 2) * 3 + 2)
          : (avgFreq * 18 + 2.5);
        const dist = baseRadius - 4 + Math.sin(angle * 7 + step * 3) * amp;
        const x = centerX + Math.cos(angle) * dist;
        const y = centerY + Math.sin(angle) * dist;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.lineWidth = 2;
      ctx.stroke();

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [state]);

  const getStateLabel = () => {
    switch (state) {
      case 'listening': return 'AI is listening';
      case 'thinking': return 'AI is thinking';
      case 'speaking': return 'AI is speaking';
      case 'error': return 'Needs Attention';
      default: return 'AI Doctor Ready';
    }
  };

  return (
    <div 
      onClick={onClick}
      className="relative flex flex-col items-center justify-center cursor-pointer group select-none"
      role="button"
      aria-label={getStateLabel()}
      tabIndex={0}
    >
      <canvas
        ref={canvasRef}
        width={340}
        height={340}
        className="h-auto w-full max-w-[340px] transition-transform duration-500 group-hover:scale-105"
      />
    </div>
  );
};
