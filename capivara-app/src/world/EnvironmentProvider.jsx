/**
 * EnvironmentProvider.jsx — Provider do ambiente dentro do Canvas
 * useEnvironmentSimulation usa useFrame que requer estar dentro do Canvas
 */

import { createContext, useContext, useState, useEffect } from 'react';
import { useEnvironmentSimulation } from './World';
import { INITIAL_ENVIRONMENT } from './environment';

const EnvironmentContext = createContext(null);

/**
 * Componente que roda dentro do Canvas e simula o ambiente
 */
function EnvironmentSimulator({ children }) {
  const { environment, pause, resume, setTimeScale } = useEnvironmentSimulation(INITIAL_ENVIRONMENT, 1.0);
  
  // Expor ambiente via estado para fora do Canvas
  const [envState, setEnvState] = useState(environment);
  
  useEffect(() => {
    setEnvState(environment);
  }, [environment]);

  return (
    <EnvironmentContext.Provider value={{ 
      environment: envState,
      pause, 
      resume, 
      setTimeScale 
    }}>
      {children}
    </EnvironmentContext.Provider>
  );
}

/**
 * Hook para acessar o ambiente fora do Canvas
 */
export function useEnvironment() {
  const context = useContext(EnvironmentContext);
  if (!context) {
    throw new Error('useEnvironment deve ser usado dentro de EnvironmentProvider');
  }
  return context;
}

/**
 * Wrapper principal que combina Canvas + EnvironmentProvider
 */
export function CanvasWithEnvironment({ 
  children, 
  camera, 
  ...canvasProps 
}) {
  const [envState, setEnvState] = useState(INITIAL_ENVIRONMENT);
  const [envApi, setEnvApi] = useState(null);

  return (
    <EnvironmentContext.Provider value={{ 
      environment: envState,
      pause: () => {},
      resume: () => {},
      setTimeScale: () => {},
    }}>
      <EnvironmentSimulator>
        {({ environment, pause, resume, setTimeScale }) => {
          // Atualizar estado externo quando ambiente muda
          useEffect(() => {
            setEnvState(environment);
            setEnvApi({ pause, resume, setTimeScale });
          }, [environment]);

          return (
            <EnvironmentContext.Provider value={{ environment, pause, resume, setTimeScale }}>
              {children}
            </EnvironmentContext.Provider>
          );
        }}
      </EnvironmentSimulator>
    </EnvironmentContext.Provider>
  );
}

export default EnvironmentContext;