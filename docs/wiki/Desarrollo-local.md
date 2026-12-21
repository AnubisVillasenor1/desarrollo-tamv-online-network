# Inicio de desarrollo local sin operaciones destructivas

## 1. Selección de origen

La URL aportada por el usuario es `AnubisVillasenor1/desarrollo-tamv-online-network.git`, pero el árbol mencionado por la enciclopedia enlaza `OsoPanda1/desarrollo-tamv-online-network`. **La procedencia debe resolverse antes** de dar por válido el lockfile, autoría, licencias o estado del proyecto.

## 2. Comprobaciones en PowerShell

```powershell
# Inspección sin clonar ni cambiar archivos
$repo = 'https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network.git'
git ls-remote $repo HEAD
# Si la respuesta identifica un commit y se autoriza revisar esa fuente:
git clone $repo
git -C .\desarrollo-tamv-online-network remote -v
git -C .\desarrollo-tamv-online-network rev-parse HEAD
```

Si `ls-remote` devuelve error, **detener el procedimiento** y verificar propiedad/permisos; no cambiar automáticamente al repositorio de otro propietario.

```powershell
# Dentro del repositorio, inspección no destructiva
Get-ChildItem -Force
Get-Content .\package.json -ErrorAction SilentlyContinue
Get-ChildItem .\.github\workflows -ErrorAction SilentlyContinue
Get-ChildItem .\migrations -ErrorAction SilentlyContinue
Get-ChildItem -Recurse -File -Filter '*lock*' | Select-Object FullName
```

## 3. Instalación condicionada

El documento público reporta Node >=22 y pnpm en su corte; **no ejecutar `pnpm install` ni atribuir versiones sin leer primero el manifiesto vigente**. Si existen Node/pnpm y `pnpm-lock.yaml` comprobados:

```powershell
node --version
pnpm --version
pnpm install --frozen-lockfile
```

`pnpm install` modifica el entorno local al incorporar dependencias; no es una prueba de seguridad. Para validación, inspeccionar los scripts del manifiesto real antes de ejecutarlos y nunca imprimir credenciales.

## 4. Variables y secretos

Revisar `.env.example` o documentación equivalente si existe, sin poner secretos reales en Git. Separar configuración de desarrollo y producción; credenciales temporales/de mínimo privilegio; redactar salidas antes de compartir. No inventarse nombre o valor de variables no identificadas. La única variable documentada aquí para puente institucional es `TAMV_INSTITUTIONAL_RESEARCH_SEARCH_URL`; **no habilitarla** sin validación de destinos.

## 5. PR reproducible

Indicar issue, SHA, problema, contrato afectado, matriz de riesgo, pruebas realizadas, licencia, captura de salida sin token, rollback y criterio de aprobación. No actuar sobre el repositorio remoto desde esta Wiki.
