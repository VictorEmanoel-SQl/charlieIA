/**
 * EnvironmentContext.jsx — Context para compartilhar ambiente entre Canvas e UI
 * O hook useEnvironmentSimulation roda dentro do Canvas (via GameCanvas)
 */

import { createContext, useContext, useState, useEffect } from 'react';
import { INITIAL_ENVIRONMENT } from './environment';

const EnvironmentContext = createContext(null);

/**
 * Provider que roda DENTRO do Canvas (via GameCanvas)
 * Recebe o environment do hook e disponibiliza via context
 */
export function EnvironmentProvider({ children }) {
  const [environment, setEnvironment] = useState(INITIAL_ENVIRONMENT);

  return (
    <EnvironmentContext.Provider value={{ environment, setEnvironment }}>
      {children}
    </EnvironmentContext.Provider>
  );
}

/**
 * Hook para consumir o ambiente (fora do Canvas)
 */
export function useEnvironment() {
  const context = useContext(EnvironmentContext);
  if (!context) {
    throw new Error('useEnvironment deve ser usado dentro de EnvironmentProvider');
  }
  return context;
}

export default EnvironmentContext;