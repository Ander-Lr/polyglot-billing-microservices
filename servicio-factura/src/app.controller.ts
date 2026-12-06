import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service.js';
import { Publico } from './security/roles.decorator.js';

@Controller()
@ApiTags('General')
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @Publico()
  @ApiOperation({ summary: 'Obtiene la respuesta de bienvenida del servicio' })
  @ApiOkResponse({ description: 'Respuesta del servicio', schema: { type: 'string', example: 'Hello World!' } })
  getHello(): string {
    return this.appService.getHello();
  }
}
