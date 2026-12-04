import { createContext, useContext } from 'react';

/** Remounts the current screen, which re-opens its live queries. */
export const RetryContext = createContext<() => void>(() => window.location.reload());

export const useRetry = () => useContext(RetryContext);
