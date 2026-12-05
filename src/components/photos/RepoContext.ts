import { createContext, useContext } from 'react';

/** The repository on screen, which photo addresses and uploads need. */
export const RepoContext = createContext('');
export const useRepo = () => useContext(RepoContext);
