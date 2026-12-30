import {handler} from '../server/http.js';
import {redisStore} from '../server/storage.js';

// Deployment always uses shared storage and secure cookies.
export default handler(redisStore(process.env), process.env);
