import { gatewayPort, internalToken, jwtSecret, services } from '../config';
import { createGateway } from './app';

const targets = Object.fromEntries(
  Object.entries(services).map(([name, { port }]) => [name, `http://localhost:${port}`]),
);

createGateway({ targets, jwtSecret, internalToken }).listen(gatewayPort, () => {
  console.log(`gateway listening on http://localhost:${gatewayPort}`);
});
