const esbuild = require('esbuild');

async function build() {
  // 1. Compilar proceso principal y preload de Electron
  await esbuild.build({
    entryPoints: ['src/main.ts', 'src/preload.ts', 'src/database.ts', 'src/sync.ts', 'src/auth.ts'],
    bundle: true,
    platform: 'node',
    target: 'node18',
    outdir: 'dist',
    external: ['electron', 'better-sqlite3'],
  });

  // 2. Compilar interfaz de React
  await esbuild.build({
    entryPoints: ['src/index.tsx'],
    bundle: true,
    platform: 'browser',
    target: 'chrome100',
    outfile: 'dist/bundle.js',
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
  });

  console.log('Compilación completada exitosamente.');
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});