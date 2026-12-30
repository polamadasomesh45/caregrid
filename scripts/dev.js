import {randomBytes} from 'node:crypto';
import {fileStore, localServer} from './local.js';
const env = {MANAGEMENT_PASSWORD:'local-staff-26', NAVIGATION_PASSWORD:'local-guest-26',
  SESSION_SECRET:randomBytes(32).toString('hex')};
const port = Number(process.env.PORT || 3000);
localServer(fileStore('.local-data.json'),env).listen(port,'127.0.0.1',()=>{
  console.log('CAREGRID at http://127.0.0.1:'+port);
  console.log('Hospital Navigation    visitor / '+env.NAVIGATION_PASSWORD);
  console.log('Equipment Monitoring   management / '+env.MANAGEMENT_PASSWORD);
});
