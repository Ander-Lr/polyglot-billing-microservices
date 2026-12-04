from pydantic import BaseModel, ConfigDict, Field

class ProductoBase(BaseModel):
    nombre: str
    descripcion: str
    precio: float
    stock: int

# Registro: todos los campos son obligatorios (evita registros incompletos)
class ProductoCreate(ProductoBase):
    nombre: str = Field(min_length=1, max_length=20)
    descripcion: str = Field(min_length=1, max_length=100)
    precio: float = Field(ge=0, allow_inf_nan=False)
    stock: int = Field(ge=0, le=2**63 - 1)

# Actualización parcial (PATCH): cada campo es opcional, con las mismas reglas
class ProductoUpdate(BaseModel):
    nombre: str | None = Field(default=None, min_length=1, max_length=20)
    descripcion: str | None = Field(default=None, min_length=1, max_length=100)
    precio: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    stock: int | None = Field(default=None, ge=0, le=2**63 - 1)

class ProductoResponse(ProductoBase):
    codigo: int
    model_config = ConfigDict(from_attributes=True)
