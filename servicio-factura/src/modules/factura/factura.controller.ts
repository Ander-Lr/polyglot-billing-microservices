import {
    Controller,
    Get,
    Post,
    Patch,
    Delete,
    Body,
    Param,
    ParseIntPipe,
} from '@nestjs/common';
import {
    ApiBadRequestResponse,
    ApiBearerAuth,
    ApiForbiddenResponse,
    ApiBody,
    ApiConflictResponse,
    ApiCreatedResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiOperation,
    ApiParam,
    ApiResponse,
    ApiTags,
    ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ADMINISTRADOR, Roles, USUARIO } from '../../security/roles.decorator.js';
import { FacturaService } from './factura.service.js';
import type { Factura } from '../../models/factura.model.js';
import type { DetalleFactura } from '../../models/detalle-factura.model.js';
import {
    ActualizarDetalleFacturaDto,
    ActualizarFacturaDto,
    CrearDetalleFacturaDto,
    CrearFacturaDto,
    DetalleFacturaResponseDto,
    FacturaResponseDto,
    MensajeFacturaDto,
} from './dto/openapi.dto.js';

// Consultar y registrar facturas: ADMINISTRADOR y USUARIO. Actualizar y eliminar: solo ADMINISTRADOR.
@Controller('facturas')
@ApiTags('Facturas')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Falta el token o no es válido' })
@ApiForbiddenResponse({ description: 'El rol del usuario no permite la operación' })
@Roles(ADMINISTRADOR, USUARIO)
export class FacturaController {
    constructor(private readonly facturaService: FacturaService) { }

    @Post()
    @ApiOperation({ summary: 'Crea una factura y calcula sus importes' })
    @ApiBody({ type: CrearFacturaDto })
    @ApiCreatedResponse({ description: 'Factura creada', type: FacturaResponseDto })
    @ApiBadRequestResponse({ description: 'Datos inválidos, cliente no válido o factura sin código' })
    @ApiNotFoundResponse({ description: 'No existe el cliente o alguno de los productos indicados' })
    @ApiConflictResponse({ description: 'El código de factura o de detalle ya existe' })
    @ApiResponse({ status: 503, description: 'No se pudo consultar el servicio de clientes o productos' })
    crear(@Body() data: Factura) {
        return this.facturaService.crear(data);
    }

    @Get()
    @ApiOperation({ summary: 'Lista las facturas' })
    @ApiOkResponse({ description: 'Lista de facturas', type: FacturaResponseDto, isArray: true })
    listar() {
        return this.facturaService.listar();
    }

    @Get(':codigo')
    @ApiOperation({ summary: 'Consulta una factura por su código' })
    @ApiParam({ name: 'codigo', description: 'Código de la factura', example: 'FAC-2026-001' })
    @ApiOkResponse({ description: 'Factura encontrada', type: FacturaResponseDto })
    @ApiNotFoundResponse({ description: 'Factura no encontrada' })
    consultar(@Param('codigo') codigo: string) {
        return this.facturaService.consultar(codigo);
    }

    @Patch(':codigo')
    @Roles(ADMINISTRADOR)
    @ApiOperation({ summary: 'Actualiza los datos de una factura' })
    @ApiParam({ name: 'codigo', description: 'Código actual de la factura', example: 'FAC-2026-001' })
    @ApiBody({ type: ActualizarFacturaDto })
    @ApiOkResponse({ description: 'Factura actualizada', type: FacturaResponseDto })
    @ApiBadRequestResponse({ description: 'Datos inválidos' })
    @ApiNotFoundResponse({ description: 'Factura o cliente no encontrado' })
    @ApiConflictResponse({ description: 'El nuevo código ya existe o la factura cambió durante la operación' })
    @ApiResponse({ status: 503, description: 'No se pudo consultar el servicio de clientes o productos' })
    actualizar(@Param('codigo') codigo: string, @Body() data: Partial<Factura>) {
        return this.facturaService.actualizar(codigo, data);
    }

    @Delete(':codigo')
    @Roles(ADMINISTRADOR)
    @ApiOperation({ summary: 'Elimina una factura' })
    @ApiParam({ name: 'codigo', description: 'Código de la factura', example: 'FAC-2026-001' })
    @ApiOkResponse({ description: 'Factura eliminada', type: MensajeFacturaDto })
    @ApiNotFoundResponse({ description: 'Factura no encontrada' })
    eliminar(@Param('codigo') codigo: string) {
        return this.facturaService.eliminar(codigo);
    }

    @Post(':codigo/detalles')
    @ApiOperation({ summary: 'Agrega un detalle a una factura' })
    @ApiParam({ name: 'codigo', description: 'Código de la factura', example: 'FAC-2026-001' })
    @ApiBody({ type: CrearDetalleFacturaDto })
    @ApiCreatedResponse({ description: 'Detalle agregado; se recalculan los importes', type: FacturaResponseDto })
    @ApiBadRequestResponse({ description: 'Datos del detalle inválidos' })
    @ApiNotFoundResponse({ description: 'Factura o producto no encontrado' })
    @ApiConflictResponse({ description: 'El código de detalle ya existe' })
    @ApiResponse({ status: 503, description: 'No se pudo consultar el servicio de productos' })
    agregarDetalle(
        @Param('codigo') codigo: string, @Body() data: DetalleFactura) {
        return this.facturaService.agregarDetalle(codigo, data);
    }

    @Patch(':codigo/detalles/:codDetalle')
    @Roles(ADMINISTRADOR)
    @ApiOperation({ summary: 'Actualiza un detalle de una factura' })
    @ApiParam({ name: 'codigo', description: 'Código de la factura', example: 'FAC-2026-001' })
    @ApiParam({ name: 'codDetalle', description: 'Código entero del detalle', type: Number, example: 1 })
    @ApiBody({ type: ActualizarDetalleFacturaDto })
    @ApiOkResponse({ description: 'Detalle actualizado; se recalculan los importes', type: FacturaResponseDto })
    @ApiBadRequestResponse({ description: 'Datos inválidos o no se envió ningún campo actualizable' })
    @ApiNotFoundResponse({ description: 'Factura, detalle o producto no encontrado' })
    @ApiConflictResponse({ description: 'La factura cambió durante la operación' })
    @ApiResponse({ status: 503, description: 'No se pudo consultar el servicio de productos' })
    actualizarDetalle(
        @Param('codigo') codigo: string,
        @Param('codDetalle', ParseIntPipe) codDetalle: number,
        @Body() data: Partial<DetalleFactura>,
    ) {
        return this.facturaService.actualizarDetalle(codigo, codDetalle, data);
    }

    @Delete(':codigo/detalles/:codDetalle')
    @Roles(ADMINISTRADOR)
    @ApiOperation({ summary: 'Elimina un detalle de una factura' })
    @ApiParam({ name: 'codigo', description: 'Código de la factura', example: 'FAC-2026-001' })
    @ApiParam({ name: 'codDetalle', description: 'Código entero del detalle', type: Number, example: 1 })
    @ApiOkResponse({ description: 'Detalle eliminado; se recalculan los importes', type: FacturaResponseDto })
    @ApiNotFoundResponse({ description: 'Factura o detalle no encontrado' })
    eliminarDetalle(
        @Param('codigo') codigo: string,
        @Param('codDetalle', ParseIntPipe) codDetalle: number,
    ) {
        return this.facturaService.eliminarDetalle(codigo, codDetalle);
    }
}
