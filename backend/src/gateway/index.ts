import { gatewayPort, internalToken, jwtSecret, serviceTargets, trustProxy } from '../config';
import { createGateway, forwardWebSockets } from './app';

const options = { targets: serviceTargets, jwtSecret, internalToken, trustProxy };

const server = createGateway(options).listen(gatewayPort, () => {
  console.log(`gateway listening on http://localhost:${gatewayPort}`);
});
forwardWebSockets(server, options);
