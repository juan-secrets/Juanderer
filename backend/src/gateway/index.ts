import { gatewayPort, internalToken, jwtSecret, serviceTargets, trustProxy } from '../config';
import { createGateway } from './app';

createGateway({ targets: serviceTargets, jwtSecret, internalToken, trustProxy }).listen(
  gatewayPort,
  () => {
    console.log(`gateway listening on http://localhost:${gatewayPort}`);
  },
);
