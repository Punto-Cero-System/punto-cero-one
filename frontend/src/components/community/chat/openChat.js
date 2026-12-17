import { messagingService } from '../../../services/coreServices';

/**
 * Abre (o crea) la conversación 1:1 real con una persona.
 * Si la ventana flotante está montada se abre ahí; si no, en /mensajes.
 */
export const openConversationWith = async (person, navigate) => {
  const conv = await messagingService.createOrGet({
    kind: 'dm',
    participants: [{ id: person.id, kind: 'user', name: person.name || 'Miembro', picture: person.picture || null }],
  });
  if (window.__pcChatDockMounted) {
    window.dispatchEvent(new CustomEvent('pc:chat-open', { detail: { conversationId: conv.id } }));
  } else {
    navigate('/mensajes', { state: { conversationId: conv.id } });
  }
  return conv;
};
