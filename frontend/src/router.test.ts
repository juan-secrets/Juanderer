import { describe, expect, it } from 'vitest';
import { isInAppClick, pathFromLegacyHash, routeOf } from './router';

describe('routes', () => {
  it('reads the page and its parts from the path', () => {
    expect(routeOf('/')).toEqual({ page: 'home' });
    expect(routeOf('/glossary')).toEqual({ page: 'glossary' });
    expect(routeOf('/glossary/spells')).toEqual({ page: 'glossary', category: 'spells' });
    expect(routeOf('/glossary/spells/fireball/')).toEqual({
      page: 'glossary',
      category: 'spells',
      entry: 'fireball',
    });
    expect(routeOf('/srd/skills')).toEqual({ page: 'srd', category: 'skills' });
  });

  it('shows the home page for sections that do not exist yet', () => {
    expect(routeOf('/play')).toEqual({ page: 'home' });
    expect(routeOf('/characters/new')).toEqual({ page: 'home' });
  });

  it('turns old #/ links into paths', () => {
    expect(pathFromLegacyHash('#/glossary/monsters/goblin-boss')).toBe(
      '/glossary/monsters/goblin-boss',
    );
    expect(pathFromLegacyHash('#/srd')).toBe('/srd');
    expect(pathFromLegacyHash('#main')).toBeNull();
    expect(pathFromLegacyHash('')).toBeNull();
  });
});

describe('link clicks handled in the page', () => {
  const page = { origin: 'http://localhost:5173', path: '/glossary/spells' };
  const link = (href: string, more: { target?: string; hasDownload?: boolean } = {}) => ({
    href,
    target: more.target ?? '',
    hasDownload: more.hasDownload ?? false,
  });
  const click = { button: 0, modifier: false, defaultPrevented: false };

  it('handles plain clicks on links to the app', () => {
    expect(isInAppClick(link('/glossary/monsters'), click, page)).toBe(true);
    expect(isInAppClick(link('http://localhost:5173/'), click, page)).toBe(true);
  });

  it('leaves everything else to the browser', () => {
    expect(isInAppClick(link('https://www.dndbeyond.com/srd'), click, page)).toBe(false);
    expect(isInAppClick(link('/glossary', { target: '_blank' }), click, page)).toBe(false);
    expect(isInAppClick(link('/glossary', { hasDownload: true }), click, page)).toBe(false);
    expect(isInAppClick(link('/glossary'), { ...click, modifier: true }, page)).toBe(false);
    expect(isInAppClick(link('/glossary'), { ...click, button: 1 }, page)).toBe(false);
    expect(isInAppClick(link('/api/srd/version'), click, page)).toBe(false);
    // Skip link to #main on the same page
    expect(isInAppClick(link('/glossary/spells#main'), click, page)).toBe(false);
  });
});
