import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PRIMARY_SLIDES } from '../PrimarySlides';

jest.mock('react-router-dom', () => ({
  Link: ({ to, children, ...rest }) => <a href={to} {...rest}>{children}</a>,
}), { virtual: true });

test('the first slide shows the official landing headline', () => {
  const html = renderToStaticMarkup(PRIMARY_SLIDES[0].node);
  const document = new DOMParser().parseFromString(html, 'text/html');

  expect(document.body.textContent).toContain('TODO EMPIEZA AQUÍ');
  expect(document.querySelector('h2').textContent).toContain('Una comunidad. Un ecosistema.');
});
