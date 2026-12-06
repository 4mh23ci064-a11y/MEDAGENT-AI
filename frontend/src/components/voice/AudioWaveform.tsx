import React, { useEffect, useState } from 'react';

interface AudioWaveformProps {
  active: boolean;
  color?: string;
}

export const AudioWaveform: React.FC<AudioWaveformProps> = ({ active, color = 'bg-emerald-400' }) => {
  const [bars, setBars] = useState<number[]>([20, 45, 80, 55, 30, 90, 60, 40, 75, 35, 65, 25]);

  useEffect(() => {
    if (!active) {
      setBars([10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10]);
      return;
    }

    const interval = setInterval(() => {
      setBars(prev => prev.map(() => Math.floor(Math.random() * 75) + 15));
    }, 120);

    return () => clearInterval(interval);
  }, [active]);

  return (
    <div className="flex items-center justify-center gap-1 h-12 px-4">
      {bars.map((height, idx) => (
        <div
          key={idx}
          className={`w-1 rounded-full transition-all duration-150 ${color} ${
            active ? 'opacity-90' : 'opacity-30'
          }`}
          style={{ height: `${height}%` }}
        />
      ))}
    </div>
  );
};
