import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CrearDetalleFacturaDto {
    @ApiProperty({ description: 'Código único del detalle dentro de la factura', example: 1, minimum: 1 })
    codigo!: number;

    @ApiProperty({ description: 'Código del producto existente', example: 25, minimum: 1 })
    cod_producto!: number;

    @ApiProperty({ description: 'Cantidad de unidades', example: 2, minimum: 1 })
    cantidad!: number;

    @ApiPropertyOptional({ description: 'Subtotal; si se omite, se calcula con el precio del producto', example: 19.98, minimum: 0 })
    subtotal?: number;
}

export class ActualizarDetalleFacturaDto {
    @ApiPropertyOptional({ description: 'Código de otro producto existente', example: 26, minimum: 1 })
    cod_producto?: number;

    @ApiPropertyOptional({ description: 'Nueva cantidad', example: 3, minimum: 1 })
    cantidad?: number;

    @ApiPropertyOptional({ description: 'Nuevo subtotal', example: 29.97, minimum: 0 })
    subtotal?: number;
}

export class CrearFacturaDto {
    @ApiProperty({ description: 'Código único de la factura', example: 'FAC-2026-001' })
    codigo!: string;

    @ApiProperty({ description: 'Fecha de la factura en formato ISO 8601', example: '2026-12-03T10:30:00.000Z', format: 'date-time' })
    fecha!: string;

    @ApiProperty({ description: 'Código de un cliente existente', example: 10, minimum: 1 })
    cod_cliente!: number;

    @ApiPropertyOptional({ description: 'Descuento aplicado a la factura; por defecto es cero', example: 2.5, minimum: 0, default: 0 })
    descuento?: number;

    @ApiPropertyOptional({ description: 'Detalles iniciales; por defecto es una lista vacía', type: () => [CrearDetalleFacturaDto] })
    detalles?: CrearDetalleFacturaDto[];
}

export class ActualizarFacturaDto {
    @ApiPropertyOptional({ description: 'Nuevo código único de factura', example: 'FAC-2026-002' })
    codigo?: string;

    @ApiPropertyOptional({ description: 'Nueva fecha en formato ISO 8601', example: '2026-12-04T10:30:00.000Z', format: 'date-time' })
    fecha?: string;

    @ApiPropertyOptional({ description: 'Código de un cliente existente', example: 11, minimum: 1 })
    cod_cliente?: number;

    @ApiPropertyOptional({ description: 'Nuevo descuento', example: 3, minimum: 0 })
    descuento?: number;

    @ApiPropertyOptional({ description: 'Reemplaza los detalles de la factura', type: () => [CrearDetalleFacturaDto] })
    detalles?: CrearDetalleFacturaDto[];
}

export class DetalleFacturaResponseDto {
    @ApiProperty({ example: 1 })
    codigo!: number;

    @ApiProperty({ example: 25 })
    cod_producto!: number;

    @ApiProperty({ example: 2 })
    cantidad!: number;

    @ApiProperty({ example: 19.98 })
    subtotal!: number;
}

export class FacturaResponseDto {
    @ApiProperty({ example: 'FAC-2026-001' })
    codigo!: string;

    @ApiProperty({ example: '2026-12-03T10:30:00.000Z', format: 'date-time' })
    fecha!: string;

    @ApiProperty({ example: 10 })
    cod_cliente!: number;

    @ApiProperty({ example: 19.98 })
    total!: number;

    @ApiProperty({ example: 2.5 })
    descuento!: number;

    @ApiProperty({ description: 'Impuesto calculado por el servicio', example: 3 })
    iva!: number;

    @ApiProperty({ example: 20.48 })
    total_a_pagar!: number;

    @ApiProperty({ type: () => [DetalleFacturaResponseDto] })
    detalles!: DetalleFacturaResponseDto[];
}

export class MensajeFacturaDto {
    @ApiProperty({ example: 'Factura eliminada correctamente' })
    mensaje!: string;
}
