import './AppFooter.css';

const COLUMNS = [
  {
    title: 'Play',
    links: [
      { label: 'Run a game', href: '/play' },
      { label: 'Join a game', href: '/join' },
      { label: 'Roll dice', href: '/dice' },
      { label: 'Characters', href: '/characters' },
    ],
  },
  {
    title: 'Rules',
    links: [
      { label: 'Glossary', href: '/glossary' },
      { label: 'Spells', href: '/glossary/spells' },
      { label: 'Monsters', href: '/glossary/monsters' },
    ],
  },
];

// Bottom of every page: brand, link columns and the SRD licence notice
export default function AppFooter() {
  return (
    <footer className="app-footer">
      <div className="app-footer__inner">
        <div className="app-footer__brand">
          <a href="/">Juanderer</a>
          <p>A virtual tabletop for fifth edition.</p>
        </div>
        {COLUMNS.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="app-footer__title">{column.title}</h2>
            <ul>
              {column.links.map((link) => (
                <li key={link.href}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      {/* Attribution required by the SRD 5.2.1 licence: keep the wording as is */}
      <p className="app-footer__legal">
        This work includes material from the System Reference Document 5.2.1 (&quot;SRD 5.2.1&quot;)
        by Wizards of the Coast LLC, available at{' '}
        <a href="https://www.dndbeyond.com/srd">https://www.dndbeyond.com/srd</a>. The SRD 5.2.1 is
        licensed under the Creative Commons Attribution 4.0 International License, available at{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/legalcode">
          https://creativecommons.org/licenses/by/4.0/legalcode
        </a>
        .
      </p>
    </footer>
  );
}
