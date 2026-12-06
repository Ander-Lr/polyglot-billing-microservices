import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { FacturaModule } from './modules/factura/factura.module.js';
import { FacturaController } from './modules/factura/factura.controller.js';
import { JwtGuard } from './security/jwt.guard.js';
import { middlewareContexto } from './security/contexto-solicitud.js';

@Module({
  imports: [FacturaModule],
  controllers: [AppController],
  // JwtGuard se aplica a todas las rutas del servicio
  providers: [AppService, { provide: APP_GUARD, useClass: JwtGuard }],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Guarda el token de cada solicitud de facturas para reenviarlo a clientes y productos
    consumer.apply(middlewareContexto).forRoutes(FacturaController);
  }
}
