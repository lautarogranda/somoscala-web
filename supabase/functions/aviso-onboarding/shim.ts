// Permite cargar el script compartido de la web (que usa window) dentro de la función.
(globalThis as any).window = globalThis;
