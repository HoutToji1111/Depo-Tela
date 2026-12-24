import './config/env';
import app, { appProxy } from './app';
import { ensureReady } from './services/auth.service';

ensureReady()
  .then(() => {
    const PORT = Number(process.env.PORT || 3005);
    app.listen(PORT, () => {
      console.log(`API http://localhost:${PORT}`);
      console.log(`App http://localhost:${PORT} (proxied from ${appProxy})`);
    });
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
