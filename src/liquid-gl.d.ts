// liquid-gl 3.0.0 ships no type declarations; the hook in src/ds/useLiquidGlass.ts narrows it.
declare module 'liquid-gl' {
  const liquidGL: unknown;
  export default liquidGL;
}
