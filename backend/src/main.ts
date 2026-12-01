import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Bật CORS cho phép Frontend React (Local & Vercel HTTPS) kết nối
  app.enableCors({
    origin: true,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    allowedHeaders: 'Content-Type, Authorization, bypass-tunnel-reminder, ngrok-skip-browser-warning',
    credentials: true,
  });

  // Prefix toàn bộ API: /api
  app.setGlobalPrefix('api');

  const port = process.env.PORT || 5000;
  await app.listen(port);
  console.log(`🚀 SmartMealVN Backend API đang chạy tại: http://localhost:${port}/api`);
}
bootstrap();
