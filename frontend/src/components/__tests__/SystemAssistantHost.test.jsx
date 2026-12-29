import React from 'react';
import { act, render, waitFor } from '@testing-library/react';
import { useAuth } from '../../contexts/AuthContext';
import { useLocation } from 'react-router-dom';
import SystemAssistantHost from '../SystemAssistantHost';

jest.mock('../../contexts/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('react-router-dom', () => ({ useLocation: jest.fn() }), { virtual: true });

const snapshot = { consumerId: 'one' };

it('clears the SDK scope and remounts only after fetching the new authorization', async () => {
  const unsub = jest.fn();
  let notify;
  const clear = jest.fn();
  const dispose = jest.fn();
  const integration = {
    mountAssistant: jest.fn((slot, host) => {
      const stop = host.onChange(clear);
      return () => { stop(); dispose(); };
    }),
    execute: jest.fn(),
    subscribeToAuthorityChanges: jest.fn((listener) => { notify = listener; return unsub; }),
  };
  const authFetch = jest.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => snapshot })
    .mockResolvedValueOnce({ ok: false, status: 403 });
  useAuth.mockReturnValue({ user: { id: 'user' }, token: 'session', authFetch });
  useLocation.mockReturnValue({ pathname: '/' });

  const { rerender } = render(<SystemAssistantHost integration={integration} />);
  await waitFor(() => expect(integration.mountAssistant).toHaveBeenCalledTimes(1));
  const host = integration.mountAssistant.mock.calls[0][1];
  expect(host.current()).toEqual(snapshot);
  act(() => notify());
  expect(host.current()).toBeUndefined();
  expect(clear).toHaveBeenCalledTimes(1);
  expect(dispose).toHaveBeenCalledTimes(1);
  expect(() => host.execute()).toThrow();
  await waitFor(() => expect(authFetch).toHaveBeenCalledTimes(2));
  expect(integration.mountAssistant).toHaveBeenCalledTimes(1);

  useAuth.mockReturnValue({ user: false, token: null, authFetch });
  useLocation.mockReturnValue({ pathname: '/ia' });
  rerender(<SystemAssistantHost integration={integration} />);
  expect(authFetch).toHaveBeenCalledTimes(2);
});
