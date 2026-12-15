import { gatewayPort, internalToken, jwtSecret, serviceTargets } from '../config';
import { createGateway } from './app';

createGateway({ targets: serviceTargets, jwtSecret, internalToken }).listen(gatewayPort, () => {
  console.log(`gateway listening on http://localhost:${gatewayPort}`);
});
