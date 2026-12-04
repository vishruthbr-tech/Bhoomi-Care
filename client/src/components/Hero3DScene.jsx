import { useState } from 'react';
import { Sprout, Sparkles } from 'lucide-react';
import BhoomiCareLogo from './BhoomiCareLogo';

function Hero3DScene() {
  const [tilt, setTilt] = useState({ rotateX: 4, rotateY: -6 });
  const [isHovering, setIsHovering] = useState(false);

  function handleMouseMove(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rotateX: Number((-y * 16).toFixed(2)),
      rotateY: Number((x * 18).toFixed(2)),
    });
  }

  function handleMouseLeave() {
    setIsHovering(false);
    setTilt({ rotateX: 4, rotateY: -6 });
  }

  return (
    <div
      className="hero-3d-viewport"
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={handleMouseLeave}
      aria-label="Interactive 3D soil health and crop growth visualization"
    >
      <div
        className={`hero-3d-stage ${isHovering ? 'is-interacting' : ''}`}
        style={{
          transform: `rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg)`,
        }}
      >
        {/* Background 3D Ambient Glow Ring */}
        <div className="hero-3d-orbit-ring" aria-hidden="true" />

        {/* Back Depth Layer: Floating Soil Health Score Card */}
        <div className="hero-3d-score-card">
          <div className="hero-3d-score-head">
            <Sparkles size={15} aria-hidden="true" />
            <span>BhoomiCare Live Soil Index</span>
          </div>
          <div className="hero-3d-score-val">
            <strong>78</strong>
            <span>/ 100 · Optimal</span>
          </div>
          <div className="hero-3d-score-bars" aria-hidden="true">
            <span style={{ width: '82%' }} />
          </div>
        </div>

        {/* Floating 3D Nutrient Badges */}
        <div className="hero-3d-chip hero-3d-chip-n" aria-hidden="true">
          <strong>N</strong>
          <span>210 kg/ha</span>
        </div>
        <div className="hero-3d-chip hero-3d-chip-ph" aria-hidden="true">
          <strong>pH</strong>
          <span>6.8 Balanced</span>
        </div>
        <div className="hero-3d-chip hero-3d-chip-k" aria-hidden="true">
          <strong>P · K</strong>
          <span>Optimal</span>
        </div>

        {/* Centerpiece: 3D Layered Soil Block + Sprouting BhoomiCare Emblem */}
        <div className="hero-3d-core">
          <div className="hero-3d-plant-float">
            <BhoomiCareLogo size={92} className="hero-3d-logo" />
          </div>

          <div className="hero-3d-soil-strata" aria-hidden="true">
            <div className="soil-layer soil-layer-top">
              <span>Topsoil · Organic Carbon 0.68%</span>
            </div>
            <div className="soil-layer soil-layer-mid">
              <span>Root Zone · Moisture &amp; Microbes</span>
            </div>
            <div className="soil-layer soil-layer-deep">
              <span>Subsoil · Mineral Reserve</span>
            </div>
          </div>
        </div>

        {/* Foreground Caption Pill */}
        <div className="hero-3d-caption">
          <Sprout size={17} aria-hidden="true" />
          <span>Move cursor to explore 3D soil layers</span>
        </div>
      </div>
    </div>
  );
}

export default Hero3DScene;
