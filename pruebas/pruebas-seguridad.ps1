<#
  Pruebas de las medidas de seguridad de la arquitectura de microservicios.
  Uso (desde la carpeta principal del proyecto, con los contenedores levantados):
      powershell -ExecutionPolicy Bypass -File .\pruebas\pruebas-seguridad.ps1
  Lee las credenciales del archivo .env de la carpeta principal. Funciona en Windows PowerShell 5.1 y PowerShell 7.
  Nota: la prueba de limitación de solicitudes bloquea el login durante un minuto.
#>
param(
    [string]$Gateway = "http://localhost:3000",
    [string]$Frontend = "http://localhost:8080",
    [string]$ArchivoEnv = (Join-Path $PSScriptRoot "..\.env")
)

# "Continue": los comandos docker y git escriben en stderr cuando una prueba falla a propósito
$ErrorActionPreference = "Continue"
Set-Location (Join-Path $PSScriptRoot "..")
$resultados = New-Object System.Collections.Generic.List[object]

# ---------- utilidades ----------
function Leer-Env([string]$ruta) {
    $valores = @{}
    if (-not (Test-Path $ruta)) { throw "No se encontró $ruta. Copie .env.example como .env y complete los valores." }
    foreach ($linea in Get-Content $ruta) {
        if ($linea -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$') { $valores[$Matches[1]] = $Matches[2].Trim('"') }
    }
    return $valores
}

function Invocar {
    param([string]$Metodo, [string]$Url, [string]$Token, $Cuerpo, [hashtable]$Encabezados = @{})
    $h = @{} + $Encabezados
    if ($Token) { $h["Authorization"] = "Bearer $Token" }
    $parametros = @{ Uri = $Url; Method = $Metodo; Headers = $h; UseBasicParsing = $true; ErrorAction = "Stop" }
    if ($null -ne $Cuerpo) { $parametros.Body = ($Cuerpo | ConvertTo-Json -Compress); $parametros.ContentType = "application/json; charset=utf-8" }
    try {
        $r = Invoke-WebRequest @parametros
        return [pscustomobject]@{ Estado = [int]$r.StatusCode; Cuerpo = $r.Content; Encabezados = $r.Headers }
    } catch {
        $respuesta = $_.Exception.Response
        if ($null -eq $respuesta) { return [pscustomobject]@{ Estado = 0; Cuerpo = $_.Exception.Message; Encabezados = @{} } }
        $encabezados = @{}
        try { foreach ($k in $respuesta.Headers.AllKeys) { $encabezados[$k] = $respuesta.Headers[$k] } } catch { }
        try { foreach ($par in $respuesta.Headers) { $encabezados[$par.Key] = ($par.Value -join ", ") } } catch { }
        return [pscustomobject]@{ Estado = [int]$respuesta.StatusCode; Cuerpo = $_.ErrorDetails.Message; Encabezados = $encabezados }
    }
}

function Registrar([string]$Medida, [string]$Prueba, [string]$Esperado, [string]$Obtenido, [bool]$Pasa) {
    $resultados.Add([pscustomobject]@{ Medida = $Medida; Prueba = $Prueba; Esperado = $Esperado; Obtenido = $Obtenido; Resultado = $(if ($Pasa) { "PASA" } else { "FALLA" }) })
    $color = if ($Pasa) { "Green" } else { "Red" }
    Write-Host ("[{0}] {1} | {2} -> esperado {3}, obtenido {4}" -f $(if ($Pasa) { "PASA " } else { "FALLA" }), $Medida, $Prueba, $Esperado, $Obtenido) -ForegroundColor $color
}

function Verificar-Estado([string]$Medida, [string]$Prueba, $Respuesta, [int]$Esperado) {
    Registrar $Medida $Prueba "$Esperado" "$($Respuesta.Estado)" ($Respuesta.Estado -eq $Esperado)
}

function Encabezado($Respuesta, [string]$Nombre) {
    foreach ($k in $Respuesta.Encabezados.Keys) { if ($k -ieq $Nombre) { return ($Respuesta.Encabezados[$k] -join ", ") } }
    return $null
}

# ---------- preparación ----------
$envs = Leer-Env $ArchivoEnv
Write-Host "`n=== Pruebas de seguridad (gateway $Gateway) ===`n" -ForegroundColor Cyan

# ---------- 1. Autenticación con JWT ----------
$m = "1. JWT"
$r = Invocar POST "$Gateway/api/auth/login" -Cuerpo @{ usuario = $envs.ADMIN_USERNAME; contrasena = $envs.ADMIN_PASSWORD }
Verificar-Estado $m "Login ADMINISTRADOR correcto" $r 200
$tokenAdmin = ($r.Cuerpo | ConvertFrom-Json).token
$r = Invocar POST "$Gateway/api/auth/login" -Cuerpo @{ usuario = $envs.USER_USERNAME; contrasena = $envs.USER_PASSWORD }
Verificar-Estado $m "Login USUARIO correcto" $r 200
$tokenUsuario = ($r.Cuerpo | ConvertFrom-Json).token
Verificar-Estado $m "Login con contraseña incorrecta" (Invocar POST "$Gateway/api/auth/login" -Cuerpo @{ usuario = $envs.ADMIN_USERNAME; contrasena = "incorrecta" }) 401
Verificar-Estado $m "GET /api/productos sin token" (Invocar GET "$Gateway/api/productos") 401
$partes = $tokenUsuario.Split(".")
$b64 = $partes[1].Replace("-", "+").Replace("_", "/")
switch ($b64.Length % 4) { 2 { $b64 += "==" } 3 { $b64 += "=" } }
$json = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($b64))
$falso = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($json.Replace('"USUARIO"', '"ADMINISTRADOR"'))).TrimEnd("=").Replace("+", "-").Replace("/", "_")
$tokenManipulado = "$($partes[0]).$falso.$($partes[2])"
Verificar-Estado $m "Token con rol cambiado (firma inválida)" (Invocar DELETE "$Gateway/api/clientes/1" -Token $tokenManipulado) 401
Verificar-Estado $m "Token inventado" (Invocar GET "$Gateway/api/clientes" -Token "abc.def.ghi") 401

# ---------- 2. RBAC ----------
$m = "2. RBAC"
Verificar-Estado $m "USUARIO consulta productos" (Invocar GET "$Gateway/api/productos" -Token $tokenUsuario) 200
Verificar-Estado $m "USUARIO consulta facturas" (Invocar GET "$Gateway/api/facturas" -Token $tokenUsuario) 200
Verificar-Estado $m "USUARIO crea producto" (Invocar POST "$Gateway/api/productos" -Token $tokenUsuario -Cuerpo @{ nombre = "Prohibido"; descripcion = "x"; precio = 1; stock = 1 }) 403
Verificar-Estado $m "USUARIO elimina cliente" (Invocar DELETE "$Gateway/api/clientes/1" -Token $tokenUsuario) 403
Verificar-Estado $m "USUARIO elimina factura" (Invocar DELETE "$Gateway/api/facturas/FAC-X" -Token $tokenUsuario) 403
$r = Invocar POST "$Gateway/api/productos" -Token $tokenAdmin -Cuerpo @{ nombre = "Prueba RBAC"; descripcion = "Creado por ADMIN"; precio = 1.5; stock = 3 }
Verificar-Estado $m "ADMINISTRADOR crea producto" $r 201
if ($r.Estado -eq 201) {
    $codigo = ($r.Cuerpo | ConvertFrom-Json).codigo
    Verificar-Estado $m "ADMINISTRADOR elimina producto" (Invocar DELETE "$Gateway/api/productos/$codigo" -Token $tokenAdmin) 200
}

# ---------- 11. Encabezados HTTP y CORS ----------
$m = "11. Encabezados/CORS"
$r = Invocar GET "$Gateway/api/productos" -Token $tokenUsuario
foreach ($par in @(@("X-Content-Type-Options", "nosniff"), @("X-Frame-Options", "DENY"), @("Cache-Control", "no-store"))) {
    $valor = Encabezado $r $par[0]
    Registrar $m "Gateway envía $($par[0])" $par[1] "$valor" ($valor -eq $par[1])
}
$valor = Encabezado $r "Content-Security-Policy"
Registrar $m "Gateway envía Content-Security-Policy" "presente" "$valor" ([bool]$valor)
Verificar-Estado $m "Origen no permitido (sitio-malicioso.com)" (Invocar GET "$Gateway/api/productos" -Token $tokenUsuario -Encabezados @{ Origin = "http://sitio-malicioso.com" }) 403
$r = Invocar OPTIONS "$Gateway/api/productos" -Encabezados @{ Origin = "http://localhost:8080"; "Access-Control-Request-Method" = "GET" }
Verificar-Estado $m "Preflight desde http://localhost:8080" $r 204
$r = Invocar GET "$Frontend/"
$valor = Encabezado $r "Content-Security-Policy"
Registrar $m "Frontend (Nginx) envía CSP" "presente" $(if ($valor) { "presente" } else { "ausente" }) ([bool]$valor)
Verificar-Estado $m "Ruta manipulada con %2f" (Invocar GET "$Gateway/api/productos/..%2f..%2fclientes" -Token $tokenAdmin) 400

# ---------- 3. Rate limiting ----------
$m = "3. Rate limiting"
# El cupo es de 5 logins por minuto por IP y las pruebas anteriores (o el navegador) ya pudieron gastar parte:
# se exige que el 429 llegue a más tardar en el 6.º intento y que, desde ahí, todos los intentos queden bloqueados.
$estados = @()
for ($i = 1; $i -le 7; $i++) { $estados += (Invocar POST "$Gateway/api/auth/login" -Cuerpo @{ usuario = "admin"; contrasena = "intento$i" }).Estado }
$primer429 = [array]::IndexOf([int[]]$estados, 429)
$antes = if ($primer429 -gt 0) { @($estados[0..($primer429 - 1)]) } else { @() }
$bloqueaBien = $primer429 -ge 0 -and $primer429 -le 5 `
    -and @($antes | Where-Object { $_ -ne 401 }).Count -eq 0 `
    -and @($estados[$primer429..6] | Where-Object { $_ -ne 429 }).Count -eq 0
Registrar $m "7 intentos de login seguidos" "429 al agotar el cupo de 5/min" ($estados -join ",") $bloqueaBien

# ---------- 8. Auditoría ----------
$m = "8. Auditoría"
$auditoria = docker exec api-gateway tail -n 40 /app/logs/auditoria.log 2>$null
foreach ($evento in @("LOGIN_EXITOSO", "LOGIN_FALLIDO", "TOKEN_AUSENTE", "TOKEN_INVALIDO", "ACCESO_DENEGADO", "LIMITE_EXCEDIDO", "OPERACION")) {
    $hay = [bool]($auditoria | Select-String -SimpleMatch "`"$evento`"")
    Registrar $m "Evento $evento en auditoria.log" "registrado" $(if ($hay) { "registrado" } else { "no encontrado" }) $hay
}

# ---------- 9. Contenedores y redes ----------
$m = "9. Docker"
foreach ($c in @("servicio-cliente", "servicio-producto", "servicio-factura", "api-gateway", "frontend")) {
    $uid = (docker exec $c id -u 2>$null | Out-String).Trim()
    Registrar $m "$c se ejecuta sin root" "uid distinto de 0" "uid=$uid" ($uid -and $uid -ne "0")
}
docker exec servicio-producto touch /app/escritura-prohibida 2>$null | Out-Null
Registrar $m "Sistema de archivos de solo lectura" "escritura rechazada" $(if ($LASTEXITCODE -ne 0) { "rechazada" } else { "permitida" }) ($LASTEXITCODE -ne 0)
docker exec frontend wget -q -T 3 -O /dev/null http://servicio-cliente:3001/ 2>$null | Out-Null
Registrar $m "frontend NO alcanza a servicio-cliente" "sin acceso" $(if ($LASTEXITCODE -ne 0) { "sin acceso" } else { "con acceso" }) ($LASTEXITCODE -ne 0)
docker exec api-gateway wget -q -T 3 -O /dev/null http://postgres:5432/ 2>$null | Out-Null
Registrar $m "api-gateway NO alcanza a PostgreSQL" "sin acceso" $(if ($LASTEXITCODE -ne 0) { "sin acceso" } else { "con acceso" }) ($LASTEXITCODE -ne 0)
$puertos = (docker compose ps --format "{{.Name}} {{.Ports}}" | Out-String)
Registrar $m "Solo frontend y gateway publican puertos" "8080 y 3000" (($puertos -split "`n" | Where-Object { $_ -match "->" } | ForEach-Object { ($_ -split " ")[0] }) -join ", ") (-not ($puertos -match "(postgres|mongodb|servicio-)[^\n]*->"))

# ---------- 5. Secretos ----------
$m = "5. Secretos"
$enGit = git ls-files --error-unmatch .env 2>$null
Registrar $m ".env fuera del repositorio" "no versionado" $(if ($enGit) { "versionado" } else { "no versionado" }) (-not $enGit)
$codigo = git grep -n -I -F $envs.JWT_SECRET -- . 2>$null
Registrar $m "JWT_SECRET no aparece en el código" "0 coincidencias" "$(@($codigo | Where-Object { $_ }).Count) coincidencias" (-not $codigo)
$mongo = docker exec mongodb mongosh --quiet --eval "db.getSiblingDB('facturas').facturas.countDocuments()" 2>&1 | Out-String
Registrar $m "Consulta anónima a MongoDB" "requiere autenticación" $(if ($mongo -match "auth|Unauthorized") { "rechazada" } else { "permitida" }) ($mongo -match "auth|Unauthorized")

# ---------- resumen ----------
Write-Host "`n=== Resumen ===" -ForegroundColor Cyan
$resultados | Format-Table -AutoSize -Wrap
$fallas = @($resultados | Where-Object { $_.Resultado -eq "FALLA" }).Count
Write-Host ("{0} pruebas, {1} fallas" -f $resultados.Count, $fallas) -ForegroundColor $(if ($fallas) { "Red" } else { "Green" })
