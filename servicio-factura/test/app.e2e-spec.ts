import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { SignJWT } from 'jose';
import { AppModule } from './../src/app.module.js';
import { FacturaService } from '../src/modules/factura/factura.service.js';
import { encabezadosAutorizacion } from '../src/security/contexto-solicitud.js';
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';

vi.mock('../src/prisma/db.js', () => ({ db: {} }));

const SECRETO = 'secreto-de-pruebas-con-mas-de-32-caracteres';
process.env.JWT_SECRET = SECRETO;

function token(rol: string, opciones: { secreto?: string; expira?: string; emisor?: string } = {}) {
  return new SignJWT({ rol })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(rol === 'ADMINISTRADOR' ? 'admin' : 'cajero')
    .setIssuer(opciones.emisor ?? 'api-gateway')
    .setAudience('microservicios')
    .setIssuedAt()
    .setExpirationTime(opciones.expira ?? '1h')
    .sign(new TextEncoder().encode(opciones.secreto ?? SECRETO));
}

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;
  const actualizarDetalle = vi.fn();
  const listar = vi.fn();
  const eliminar = vi.fn();

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(FacturaService)
      .useValue({ actualizarDetalle, listar, eliminar })
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  it('/api (GET) es público', () => {
    return request(app.getHttpServer())
      .get('/api')
      .expect(200)
      .expect('Hello World!');
  });

  it('entrega el cuerpo de PATCH a la actualización del detalle (ADMINISTRADOR)', async () => {
    actualizarDetalle.mockResolvedValueOnce({ codigo: 'F-1' });
    await request(app.getHttpServer())
      .patch('/api/facturas/F-1/detalles/7')
      .set('Authorization', `Bearer ${await token('ADMINISTRADOR')}`)
      .send({ cantidad: 2 })
      .expect(200)
      .expect({ codigo: 'F-1' });
    expect(actualizarDetalle).toHaveBeenCalledWith('F-1', 7, { cantidad: 2 });
  });

  it('rechaza solicitudes sin token con 401', async () => {
    await request(app.getHttpServer()).get('/api/facturas').expect(401);
    expect(listar).not.toHaveBeenCalled();
  });

  it('rechaza tokens firmados con otro secreto, expirados o de otro emisor', async () => {
    for (const malo of [
      await token('USUARIO', { secreto: 'otro-secreto-que-no-es-el-del-servicio!!' }),
      await token('USUARIO', { expira: '-1m' }),
      await token('USUARIO', { emisor: 'atacante' }),
      'no.es.un.jwt',
    ]) {
      await request(app.getHttpServer()).get('/api/facturas').set('Authorization', `Bearer ${malo}`).expect(401);
    }
    expect(listar).not.toHaveBeenCalled();
  });

  it('USUARIO puede consultar pero no eliminar (403)', async () => {
    listar.mockResolvedValueOnce([]);
    const usuario = await token('USUARIO');
    await request(app.getHttpServer()).get('/api/facturas').set('Authorization', `Bearer ${usuario}`).expect(200);
    await request(app.getHttpServer()).delete('/api/facturas/F-1').set('Authorization', `Bearer ${usuario}`).expect(403);
    expect(eliminar).not.toHaveBeenCalled();
  });

  it('reenvía el token del usuario a los servicios que consulta', async () => {
    const usuario = await token('USUARIO');
    listar.mockImplementationOnce(async () => encabezadosAutorizacion());
    await request(app.getHttpServer())
      .get('/api/facturas')
      .set('Authorization', `Bearer ${usuario}`)
      .expect(200)
      .expect({ authorization: `Bearer ${usuario}` });
  });

  afterEach(async () => {
    await app.close();
  });
});
