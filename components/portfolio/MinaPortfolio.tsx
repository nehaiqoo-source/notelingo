'use client';

import AboutSection from './AboutSection';
import HeroSection from './HeroSection';
import MarqueeSection from './MarqueeSection';
import ProjectsSection from './ProjectsSection';
import ServicesSection from './ServicesSection';

export default function MinaPortfolio() {
  return (
    <div className="mina-root" style={{ overflowX: 'clip', background: '#0C0C0C' }}>
      <HeroSection />
      <MarqueeSection />
      <AboutSection />
      <ServicesSection />
      <ProjectsSection />
    </div>
  );
}
