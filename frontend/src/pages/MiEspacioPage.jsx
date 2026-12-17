import React, { useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import CustomCursor from '../components/CustomCursor';
import ChatDock from '../components/community/chat/ChatDock';
import WorkspacePreview from '../components/community/WorkspacePreview';
import WorkspaceDndProvider from '../components/community/workspace/WorkspaceDndProvider';
import { useAuth } from '../contexts/AuthContext';

const MiEspacioPage = () => {
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const isAuthed = !!user && typeof user === 'object';

  return (
    <>
      <CustomCursor />
      <Header />
      <main id="top" data-testid="mi-espacio-page" style={{ paddingTop: '58px', background: '#F4F6FB', minHeight: '100vh' }}>
        <WorkspaceDndProvider editing={editing}>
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

export default MiEspacioPage;
