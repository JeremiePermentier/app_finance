// Génère un certificat HTTPS local avec mkcert, valable pour localhost et les adresses du PC sur le réseau local.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { hostname, networkInterfaces } from 'node:os';

try {
  execFileSync('mkcert', ['-help'], { stdio: 'ignore' });
} catch {
  console.error(
    'mkcert est introuvable. Installe-le puis crée l’autorité locale :\n  brew install mkcert\n  mkcert -install',
  );
  process.exit(1);
}

const ips = Object.values(networkInterfaces())
  .flat()
  .filter((i) => i && i.family === 'IPv4' && !i.internal)
  .map((i) => i.address);
const names = ['localhost', '127.0.0.1', '::1', `${hostname().replace(/\.local$/, '')}.local`, ...ips];

mkdirSync('certs', { recursive: true });
execFileSync('mkcert', ['-cert-file', 'certs/cert.pem', '-key-file', 'certs/key.pem', ...names], {
  stdio: 'inherit',
});

const caroot = execFileSync('mkcert', ['-CAROOT']).toString().trim();
console.log(`\nCertificat créé pour : ${names.join(', ')}`);
console.log(`Certificat racine à installer sur le téléphone : ${caroot}/rootCA.pem`);
console.log('Si l’adresse IP du PC change, relance « npm run certs ».');
