import { Injectable, BadRequestException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import 'dotenv/config';
import { encabezadosAutorizacion } from '../security/contexto-solicitud.js';

@Injectable()
export class ClienteService {
    private readonly url = (process.env.CLIENTES_URL ?? 'http://localhost:3001/api/clientes').replace(/\/+$/, '');

    async verificarCliente(codigo: number): Promise<void> {
        if (!Number.isInteger(codigo) || codigo <= 0 || codigo > 2147483647) {
            throw new BadRequestException('Código de cliente inválido');
        }

        const respuesta = await fetch(`${this.url}/${codigo}`, {
            signal: AbortSignal.timeout(5000),
            // Se reenvía el token del usuario: el otro servicio también lo verifica
            headers: encabezadosAutorizacion(),
        }).catch(() => {
            throw new ServiceUnavailableException('Servicio de clientes no disponible');
        });

        if (respuesta.status === 404) {
            throw new NotFoundException(`El cliente con código ${codigo} no existe`);
        }

        if (!respuesta.ok) {
            throw new ServiceUnavailableException('No se pudo verificar el cliente');
        }
    }
}
