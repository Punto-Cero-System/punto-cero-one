import React, { useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import CustomCursor from '../components/CustomCursor';

import CommunityFeedSection from '../components/community/CommunityFeedSection';
import CommunityLayout from '../components/community/CommunityLayout';
import LeftSidebar from '../components/community/LeftSidebar';
import RightWidgets from '../components/community/RightWidgets';
import ChatDock from '../components/community/chat/ChatDock';
import { MobileNetworkStrip } from '../components/community/LeftSidebarNetwork';
import { useCommunityAuth } from '../contexts/CommunityAuthContext';
import DiscoverySection from '../components/community/DiscoverySection';
import WorkspacePreview from '../components/community/WorkspacePreview';
import WorkspaceDndProvider from '../components/community/workspace/WorkspaceDndProvider';
import SlideCarousel from '../components/SlideCarousel';
import { PRIMARY_SLIDES } from '../components/PrimarySlides';
import { useAuth } from '../contexts/AuthContext';

const HOME_ONBOARDING_KEY = 'pc_onboarding_responses_v1';

const getOnboardingResponses = () => {
  try {
    const stored = sessionStorage.getItem(HOME_ONBOARDING_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch { return {}; }
};

/**
 * HomePage - the entry point of Punto Cero One.
 * Community home: PrimarySlides (intacto), red profesional en 3 columnas
 * (LeftSidebar · CommunityFeedSection · RightWidgets), DiscoverySection y
 * WorkspacePreview. No route was changed or created.
 */
const HomePage = () => {
  const { user } = useAuth();
  const { user: communityUser } = useCommunityAuth();
  const [editing, setEditing] = useState(false);
  const onboarding = getOnboardingResponses();
  const isAuthed = !!user && typeof user === 'object';

  return (
    <>
      <CustomCursor />
      <Header />
      <main id="top" style={{ paddingTop: '58px', background: '#F4F6FB', minHeight: '100vh' }}>
        <WorkspaceDndProvider editing={editing}>
          {/* 1 · Identity of the ecosystem */}
          <div className="pc-community-top">
            <SlideCarousel
              id="pc-slider-primary"
              slides={PRIMARY_SLIDES}
              autoplayMs={12000}
              height="clamp(520px, 74vh, 720px)"
              label="Slider principal · visión Punto Cero One"
            />
          </div>

          <div style={{
            width: '100%', maxWidth: 1200, margin: '0 auto', padding: '1.5rem 1rem 0', boxSizing: 'border-box',
          }}>
            <div style={{
              display: 'flex', flexDirection: 'column', gap: '0.8rem',
              padding: '1rem 1.1rem', borderRadius: 18,
              background: 'linear-gradient(120deg, rgba(11,31,58,0.04), rgba(0,200,150,0.08))',
              border: '1px solid rgba(11,31,58,0.08)',
            }}>
              <div style={{ fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.22em', color: 'rgba(11,31,58,0.5)' }}>
                PUNTO CERO SYSTEM
              </div>
              <div style={{ fontSize: 'clamp(1.1rem, 2vw, 1.6rem)', fontWeight: 800, color: '#0B1F3A', lineHeight: 1.3 }}>
                Punto Cero One: profesionales latinos descubriendo, conectando y creciendo juntos.
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                <a href="/comunidad" style={{ textDecoration: 'none', background: '#0B1F3A', color: '#FFFFFF', borderRadius: 999, padding: '0.7rem 1rem', fontWeight: 700, fontSize: '0.8rem' }}>Únete a la comunidad</a>
                <a href="https://www.puntocerolegal.com" style={{ textDecoration: 'none', background: '#FFFFFF', color: '#0B1F3A', border: '1px solid rgba(11,31,58,0.12)', borderRadius: 999, padding: '0.7rem 1rem', fontWeight: 700, fontSize: '0.8rem' }}>Conocer Punto Cero Legal</a>
              </div>
            </div>
          </div>

          {/* 2 · Red profesional: perfil · feed · mensajes e integraciones.
              Mismos componentes y servicios que /comunidad (una sola fuente). */}
          <div data-testid="home-network" className="pc-home-network">
            <CommunityLayout
              left={<LeftSidebar />}
              center={<><MobileNetworkStrip user={communityUser} /><CommunityFeedSection embedded /></>}
              right={<RightWidgets />}
            />
          </div>

          {/* 3 · Discovery of the ecosystem modules */}
          <DiscoverySection />

          {/* 4 · Mi Espacio (unchanged behaviour, demoted position) */}
          <WorkspacePreview
            editing={editing}
            onToggleEdit={() => setEditing((v) => !v)}
            isAuthed={isAuthed}
          />
        </WorkspaceDndProvider>
      </main>
      <Footer />
      <ChatDock />
    </>
  );
};

export default HomePage;