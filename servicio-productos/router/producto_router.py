from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from config.database import obtener_db
from schemas.producto import ProductoCreate, ProductoResponse, ProductoUpdate
from controllers import producto_controller
from security.auth import cualquier_rol, solo_administrador

# Todas las rutas exigen un JWT válido; consultar lo puede cualquier rol,
# registrar, actualizar y eliminar productos solo el ADMINISTRADOR
router = APIRouter(
    prefix = "/productos",
    tags = ["productos"],
    dependencies = [Depends(cualquier_rol)]
)

@router.get("", response_model=list[ProductoResponse])
def listar_productos(db:Session = Depends(obtener_db)):
    return producto_controller.obtener_producto(db)

@router.get("/{codigo}", response_model = ProductoResponse)
def obtener(codigo: int, db: Session = Depends(obtener_db)):
    producto = producto_controller.obtener_producto_id(db, codigo)
    if producto is None:
        raise HTTPException(status_code=404, detail="Producto no encontrado")
    return producto

@router.post("", response_model=ProductoResponse, status_code=201, dependencies=[Depends(solo_administrador)])
def crear(producto: ProductoCreate, db: Session = Depends(obtener_db)):
    return producto_controller.crear_producto(db, producto)

@router.patch("/{codigo}", response_model=ProductoResponse, dependencies=[Depends(solo_administrador)])
def actualizar(codigo: int, datos: ProductoUpdate, db: Session = Depends(obtener_db)):
    cambios = datos.model_dump(exclude_unset=True, exclude_none=True)
    if not cambios:
        raise HTTPException(status_code=400, detail="Envía al menos un campo para actualizar")
    producto = producto_controller.actualizar_producto(db, codigo, cambios)
    if producto is None:
        raise HTTPException(status_code=404, detail="Producto no encontrado")
    return producto


@router.delete("/{codigo}", dependencies=[Depends(solo_administrador)])
def eliminar(codigo: int, db: Session = Depends(obtener_db)):
    producto = producto_controller.eliminar_producto(db, codigo)
    if producto is None:
        raise HTTPException(status_code=404, detail="Producto no encontrado")
    return {"mensaje": "Producto eliminado correctamente"}
