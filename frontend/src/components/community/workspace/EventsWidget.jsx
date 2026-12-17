import React from 'react';
import { RightCard } from './rightBlocks';
import { UpcomingEvents } from '../RightWidgets';

// Real source: /api/events (shared UpcomingEvents — no hard-coded events).
const EventsWidget = () => (
  <RightCard title="Próximos eventos" icon="events" testid="workspace-widget-events"
    seeAllHref="/eventos" seeAllLabel="Ver todos los eventos">
    <UpcomingEvents showSeeAll={false} />
  </RightCard>
);
export default EventsWidget;
