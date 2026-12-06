import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix("api");

  if (process.env.ENVIRONMENT !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Servicio de Facturas')
      .setDescription('API para administrar facturas y sus detalles. Los importes de la factura se calculan a partir de los productos.')
      .setVersion('1.0.0')
      .addTag('Facturas', 'Operaciones de facturas y detalles')
      .addServer('http://localhost:3000', 'API Gateway local')
      .addBearerAuth()
      .build();

    const documentFactory = () => SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('docs/factura', app, documentFactory, {
      jsonDocumentUrl: 'openapi/factura.json',
      yamlDocumentUrl: 'openapi/factura.yaml',
    });
  }

  await app.listen(process.env.PORT ?? 3003, '0.0.0.0');
}
await bootstrap();
