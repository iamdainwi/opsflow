import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { setupSwagger } from './swagger.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule);
const config = app.get(ConfigService);

app.set('trust proxy', config.getOrThrow<number>('TRUST_PROXY_HOPS'));
app.enableShutdownHooks();
setupSwagger(app);

await app.listen(config.getOrThrow<number>('PORT'));
