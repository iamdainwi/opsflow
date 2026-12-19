import helmet from 'helmet';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { setupSwagger } from './swagger.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule);
const config = app.get(ConfigService);

app.set('trust proxy', config.getOrThrow<number>('TRUST_PROXY_HOPS'));
app.enableShutdownHooks();
app.use(
  helmet({
    contentSecurityPolicy:
      process.env.NODE_ENV === 'production' ? undefined : false,
  }),
);
app.use(
  (
    req: import('express').Request,
    res: import('express').Response,
    next: import('express').NextFunction,
  ) => {
    const requestId = crypto.randomUUID();
    res.setHeader('X-Request-ID', requestId);
    const start = Date.now();
    res.on('finish', () =>
      console.log(
        JSON.stringify({
          requestId,
          method: req.method,
          route: req.route?.path,
          status: res.statusCode,
          ms: Date.now() - start,
        }),
      ),
    );
    next();
  },
);
app.useBodyParser('json', { limit: '4mb' });
if (process.env.NODE_ENV !== 'production') setupSwagger(app);
app.use(
  (
    req: import('express').Request,
    _res: import('express').Response,
    next: import('express').NextFunction,
  ) => {
    req.url = req.url.replace(/^\/api\/v1(?=\/)/, '');
    next();
  },
);

await app.listen(config.getOrThrow<number>('PORT'));
