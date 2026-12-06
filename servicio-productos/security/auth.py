"""Autenticación y autorización del servicio de productos.

El microservicio no confía en una solicitud solo porque llega por la red interna de Docker:
verifica por sí mismo el JWT emitido por el API Gateway (firma, emisor, audiencia y expiración)
y comprueba que el rol del usuario tenga permiso para la operación.
"""
import logging
import os

import jwt
from dotenv import load_dotenv
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

ADMINISTRADOR = "ADMINISTRADOR"
USUARIO = "USUARIO"
EMISOR = "api-gateway"
AUDIENCIA = "microservicios"

load_dotenv()
log = logging.getLogger("seguridad")


def _leer_secreto() -> str:
    secreto = os.getenv("JWT_SECRET", "")
    if len(secreto.encode("utf-8")) < 32:
        raise RuntimeError("JWT_SECRET no está definido o tiene menos de 32 caracteres")
    return secreto


JWT_SECRET = _leer_secreto()
_esquema_bearer = HTTPBearer(auto_error=False)


def _no_autorizado(mensaje: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=mensaje,
        headers={"WWW-Authenticate": "Bearer"},
    )


def usuario_actual(credenciales: HTTPAuthorizationCredentials | None = Depends(_esquema_bearer)) -> dict:
    if credenciales is None or credenciales.scheme.lower() != "bearer":
        log.warning("Solicitud sin token rechazada")
        raise _no_autorizado("Debe enviar un token de acceso válido")
    try:
        datos = jwt.decode(
            credenciales.credentials,
            JWT_SECRET,
            algorithms=["HS256"],  # Solo HS256: se rechaza "none" y cualquier otro algoritmo
            issuer=EMISOR,
            audience=AUDIENCIA,
            options={"require": ["exp", "iss", "aud", "sub"]},
        )
    except jwt.ExpiredSignatureError:
        log.warning("Token expirado rechazado")
        raise _no_autorizado("El token expiró")
    except jwt.InvalidTokenError as error:
        log.warning("Token inválido rechazado: %s", error)
        raise _no_autorizado("Token inválido")
    if datos.get("rol") not in (ADMINISTRADOR, USUARIO):
        raise _no_autorizado("El token no tiene un rol válido")
    return datos


def requerir_roles(*roles: str):
    """Dependencia de FastAPI que exige uno de los roles indicados."""

    def verificar(usuario: dict = Depends(usuario_actual)) -> dict:
        if usuario["rol"] not in roles:
            log.warning("Acceso denegado a %s con rol %s", usuario.get("sub"), usuario["rol"])
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"El rol {usuario['rol']} no tiene permiso para esta operación",
            )
        return usuario

    return verificar


cualquier_rol = requerir_roles(ADMINISTRADOR, USUARIO)
solo_administrador = requerir_roles(ADMINISTRADOR)
