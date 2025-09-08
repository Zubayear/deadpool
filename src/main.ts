import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: '*', // Or specify your allowed origin(s)
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: false,
    exposedHeaders: ['Content-Type'],
  });
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
