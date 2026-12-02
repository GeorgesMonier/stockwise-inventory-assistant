# Stockwise: asistente inteligente de inventario

Aplicación web para consultar y analizar inventario mediante lenguaje natural. Las respuestas pueden incluir texto, indicadores, tablas y gráficos. También ofrece vistas de inventario, productos, movimientos, análisis e historial de conversaciones.

## Instalación y arranque

### Requisitos

- Docker Desktop con Docker Compose.
- Espacio libre para las imágenes y los modelos de IA (varios GB).
- GPU NVIDIA opcional. Ollama también puede funcionar por CPU, aunque las respuestas pueden tardar más.

### Arranque recomendado con Docker

Desde PowerShell, en la carpeta del proyecto:

```powershell
Set-Location E:\inventory-assistant
docker compose up --build
```

La primera vez se descargarán las imágenes y Ollama descargará **Qwen3 8B** (aprox. 5 GB) y **bge-m3** (aprox. 1,2 GB). Mientras los modelos se preparan, el asistente puede responder usando el enrutado por palabras clave.

- Aplicación: <http://localhost:4200>
- Estado de la API: <http://localhost:5000/api/health>

Para detener los servicios, pulsa `Ctrl+C` o ejecuta `docker compose down` en otra terminal. Los datos y modelos permanecen en los volúmenes de Docker. **`docker compose down -v` elimina esos volúmenes**, incluidos el inventario, el historial y los modelos.

### Configuración

Docker Compose usa los valores predeterminados si no existe un archivo `.env`. Para personalizarlos:

```powershell
Set-Location E:\inventory-assistant
Copy-Item .env.example .env
```

Variables disponibles:

| Variable | Predeterminado | Uso |
|---|---:|---|
| `LLM_MODEL` | `qwen3:8b` | Modelo de chat en Ollama |
| `EMBED_MODEL` | `bge-m3` | Modelo de embeddings para ChromaDB |
| `LLM_NARRATE` | `true` | Activa la redacción final del modelo |
| `LLM_TIMEOUT` | `240` | Tiempo máximo de espera de Ollama, en segundos |
| `FRONTEND_PORT` | `4200` | Puerto web en el host |
| `BACKEND_PORT` | `5000` | Puerto API en el host |
| `SPARK_DRIVER_MEMORY` | `1g` | Memoria del driver de Spark |

## Desarrollo del frontend

Se puede usar el servidor de desarrollo Angular contra los servicios backend de Docker. Ejecuta cada bloque en una terminal distinta:

```powershell
# Terminal 1: API, Spark, ChromaDB y Ollama
Set-Location E:\inventory-assistant
docker compose up -d backend chromadb ollama ollama-init
```

```powershell
# Terminal 2: Angular
Set-Location E:\inventory-assistant\frontend
npm ci
npm start -- --port 4300
```

Abre <http://localhost:4300>. El proxy de desarrollo envía `/api` al backend en el puerto `5000`.

## Tecnologías y arquitectura

| Tecnología | Responsabilidad |
|---|---|
| Angular 18 y TypeScript | Interfaz web, navegación, estado del chat y componentes |
| Chart.js | Gráficos embebidos en las respuestas y páginas de análisis |
| Nginx | Sirve la compilación de producción del frontend y enruta las peticiones API |
| Flask 3 | API REST para chat, datos, historial, configuración y carga de documentos |
| PySpark 3.5 / Spark SQL | Lee los CSV y ejecuta las consultas analíticas |
| SQLite | Guarda conversaciones y mensajes en `app.db` |
| ChromaDB | Búsqueda vectorial de intenciones, productos y documentos adjuntos |
| Ollama: Qwen3 8B y bge-m3 | Generación de respuestas y creación de embeddings |
| Docker Compose | Arranca y conecta frontend, backend, Spark, ChromaDB y Ollama |

Las páginas Angular se agrupan por funcionalidad en `frontend/src/app/features`. Los servicios, modelos y estado compartido están en `core`; los componentes reutilizables, en `shared/components`; el menú y el shell, en `layout`.

### Flujo de una consulta

1. ChromaDB busca ejemplos de preguntas similares. Si Qwen3 está disponible, el modelo elige una intención y sus parámetros.
2. El backend ejecuta una consulta predefinida en Spark SQL. **El modelo no genera SQL**.
3. La API devuelve bloques tipados de texto, tablas, KPIs o gráficos. Qwen3 puede redactar un resumen usando los resultados obtenidos.

Si ChromaDB u Ollama aún no están listos, el chat usa un enrutado de respaldo por palabras clave. El índice vectorial se prepara en segundo plano.

## Rendimiento y límites actuales

- El frontend carga las páginas bajo demanda y la compilación de producción optimiza y divide los recursos. En una compilación reciente, el paquete inicial fue de unos **310 KB sin comprimir** y **88 KB de transferencia estimada**; el valor varía con los cambios y dependencias.
- El primer arranque es más lento por la descarga de los modelos y la preparación del índice vectorial. Los volúmenes de Docker conservan los modelos entre reinicios.
- La generación con Qwen3 depende mucho de la CPU/GPU y de la memoria disponible. Una GPU NVIDIA compatible puede acelerarla; sin GPU, las respuestas pueden tardar más.
- Spark está configurado en modo local (`local[2]`) con un driver de `1g` por defecto. Esta configuración está pensada para desarrollo y demostración con los CSV de ejemplo, no para un clúster de producción o grandes volúmenes.
- Gunicorn ejecuta un worker con cuatro hilos; se mantiene un worker porque la sesión Spark es compartida.
- No hay todavía una prueba de carga ni cifras de latencia publicadas. El tiempo real depende del hardware, del tamaño de los datos y de si el modelo ya está caliente.

## Datos y persistencia

Si no existen, el backend genera `products.csv` y `movements.csv` de ejemplo en `/data`. Spark los carga como vistas temporales llamadas `products` y `movements`.

| Volumen Docker | Contenido |
|---|---|
| `backend_data` | CSV de inventario, historial SQLite y archivos adjuntos |
| `chroma_data` | Colecciones e índices vectoriales |
| `ollama_data` | Modelos descargados |

Para usar datos propios, reemplaza `products.csv` y `movements.csv` en `backend_data`, conservando las columnas definidas en `backend/app/data/seed.py`, y regenera los datos desde Configuración o reinicia el backend.

## Pruebas y CI

El workflow de GitHub Actions ejecuta las pruebas backend, comprueba la sintaxis Python y ejecuta las pruebas y la compilación de producción del frontend en cada push y pull request.

Desde PowerShell:

```powershell
Set-Location E:\inventory-assistant\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
python -m compileall -q app
python -m pytest

Set-Location ..\frontend
npm ci
npm test
npm run build
```

Los tests de Spark requieren Java 17. Los tests Angular necesitan Chrome/Chromium disponible para Karma.

## Grabar una demo automatizada

Con Docker Compose en marcha, ejecuta en PowerShell:

```powershell
Set-Location E:\inventory-assistant\frontend
npm ci
npx playwright install chromium
npm run demo:record
```

La instalación de Chromium solo hace falta la primera vez. Playwright recorre el chat, el panel, el inventario y el historial, y genera `frontend/demo-recordings/stockwise-demo.webm`. El vídeo generado se excluye de Git; el script `frontend/scripts/record-demo.mjs` sí debe versionarse.

## API REST

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/api/chat` | Envía una pregunta y devuelve `conversation_id` y bloques de respuesta |
| `POST` | `/api/upload` | Adjunta `.txt`, `.md`, `.csv` o `.json` para indexarlo |
| `GET` | `/api/dashboard`, `/api/analytics` | KPIs, gráficos y tablas de análisis |
| `GET` | `/api/inventory`, `/api/products`, `/api/movements` | Datos tabulares de inventario |
| `GET`, `DELETE` | `/api/conversations[/<id>]` | Consulta o elimina conversaciones |
| `GET` | `/api/health` | Estado de Spark, ChromaDB y Ollama |
| `POST` | `/api/admin/reseed` | Regenera los datos de ejemplo |

## Añadir una consulta

1. Implementa `intent_<nombre>` en `backend/app/services/analytics.py`.
2. Añade la intención y ejemplos en `backend/app/services/intents.py`.
