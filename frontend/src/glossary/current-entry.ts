// The entry being shown, so text inside it doesn't link back to itself
import { createContext } from 'react';
import type { LinkTarget } from './links';

export const CurrentEntry = createContext<LinkTarget | undefined>(undefined);
