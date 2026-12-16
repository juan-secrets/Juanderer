// SRD text where the names of other glossary entries are links to them
import { useContext } from 'react';
import { CurrentEntry } from './current-entry';
import { useTermIndex } from './data';
import { entryLink } from './format';
import { splitLinks } from './links';

export default function LinkedText({ text }: { text: string }) {
  const terms = useTermIndex();
  const self = useContext(CurrentEntry);
  return splitLinks(text, terms, self).map((part, i) =>
    typeof part === 'string' ? (
      part
    ) : (
      <a key={i} href={entryLink(part.target.category, part.target.index)}>
        {part.text}
      </a>
    ),
  );
}
