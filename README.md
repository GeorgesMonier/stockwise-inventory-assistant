# Stockwise: asistente inteligente de inventario

Stockwise es una aplicación web local para consultar y analizar inventario en lenguaje natural. Las respuestas pueden incluir texto, indicadores, tablas y gráficos interactivos en el chat; también hay secciones de panel, inventario, productos, movimientos, análisis e historial.

**Demo:** [ver Stockwise en vídeo (WebM, 34 s)](frontend/demo-recordings/stockwise-demo.webm). No hay una instancia pública: el proyecto se ejecuta localmente con Docker Compose y el vídeo permite recorrer sus flujos sin instalar el stack.

## Vistas

<p align="center">
  <img src="docs/images/chat-respuesta.png" alt="El asistente responde una consulta de stock bajo con una tabla en el chat" width="100%">
</p>
<p align="center">
  <img src="docs/images/dashboard.png" alt="Panel de control con indicadores, evolución del inventario y distribución por categoría" width="49%">
  <img src="docs/images/inventario.png" alt="Tabla de inventario con búsqueda, filtro de estado y exportación CSV" width="49%">
</p>

## Qué permite hacer

- Consultar por chat el stock, los productos bajo mínimos, las ventas, la rotación, el riesgo de rotura, la evolución y las sugerencias de reposición.
- Recibir resultados estructurados como tablas, KPIs y gráficos dentro de la conversación, además de consultar las páginas analíticas.
- Explorar y filtrar inventario, productos y movimientos; exportar tablas a CSV.
- Guardar y volver a abrir conversaciones.
- Adjuntar archivos `.txt`, `.md`, `.csv` o `.json` y preguntar por su contenido.

El conjunto de datos inicial es sintético y determinista: 48 productos y aproximadamente un año de movimientos generados para la demo.

## Cómo funciona y decisiones técnicas

Una consulta de inventario sigue este recorrido:

1. ChromaDB recupera ejemplos de intenciones similares y Qwen3 8B selecciona una intención del catálogo y sus parámetros.
2. El backend despacha esa intención a una consulta predefinida en Spark SQL. **El modelo no genera ni ejecuta SQL.**
3. La API devuelve bloques tipados (texto, tabla, KPIs o gráfico). El modelo puede redactar una explicación basada en esos resultados.
4. Si Ollama no está disponible, el sistema intenta resolver la intención con ejemplos vectoriales y, como último respaldo, con palabras clave.

Esta separación mantiene la interpretación en lenguaje natural sin delegar consultas libres sobre los datos al modelo. ChromaDB también indexa los documentos adjuntos para recuperar fragmentos relevantes en preguntas sobre ellos.

### Tecnologías

| Tecnología | Responsabilidad |
|---|---|
| Angular 18 y TypeScript | Interfaz, navegación, estado del chat y componentes |
| Chart.js | Gráficos en el chat y las páginas analíticas |
| Flask 3 | API REST, orquestación del asistente y gestión de conversaciones |
| PySpark 3.5 / Spark SQL | Lectura de CSV y ejecución de consultas analíticas |
| SQLite | Persistencia local de conversaciones y mensajes |
| ChromaDB | Búsqueda vectorial de ejemplos, productos y documentos |
| Ollama: Qwen3 8B y bge-m3 | Enrutado/redacción de respuestas y embeddings |
| Nginx y Docker Compose | Servicio del frontend y ejecución del stack local |

El frontend está organizado por funcionalidades y componentes compartidos. El backend separa API, servicios, repositorios e infraestructura.

### Evolución del proyecto

El historial del repositorio refleja estas iteraciones:

- Organización del backend y adición de pruebas, comprobaciones de sintaxis y CI.
- Reorganización del frontend por funcionalidades y componentes reutilizables.
- Documentación del arranque local y creación de una demo automatizada con Playwright.

## Arranque local

### Requisitos

- Docker Desktop con Docker Compose.
- Varios GB libres para imágenes y modelos.
- GPU NVIDIA opcional; Ollama también funciona por CPU, pero puede ser más lento.

Desde PowerShell, en la raíz del proyecto:

```powershell
docker compose up --build
```

En el primer arranque se descargan las imágenes y Ollama obtiene **Qwen3 8B** (aprox. 5 GB) y **bge-m3** (aprox. 1,2 GB).

- Aplicación: <http://localhost:4200>
- Estado de la API: <http://localhost:5000/api/health>

Para detener los servicios, pulsa `Ctrl+C` o ejecuta `docker compose down`. Los datos y modelos permanecen en los volúmenes. **`docker compose down -v` los elimina**, incluidos el inventario, el historial y los modelos.

### Configuración

Docker Compose usa los valores predeterminados si no existe `.env`. Para personalizarlos:

```powershell
Copy-Item .env.example .env
```

| Variable | Predeterminado | Uso |
|---|---:|---|
| `LLM_MODEL` | `qwen3:8b` | Modelo de chat en Ollama |
| `EMBED_MODEL` | `bge-m3` | Modelo de embeddings para ChromaDB |
| `LLM_NARRATE` | `true` | Activa la redacción final del modelo |
| `LLM_TIMEOUT` | `240` | Tiempo máximo de espera de Ollama, en segundos |
| `FRONTEND_PORT` | `4200` | Puerto web en el host |
| `BACKEND_PORT` | `5000` | Puerto API en el host |
| `SPARK_DRIVER_MEMORY` | `1g` | Memoria del driver de Spark |

### Desarrollo del frontend

Para ejecutar Angular contra los servicios de backend en Docker, usa dos terminales:

```powershell
# Terminal 1: API, Spark, ChromaDB y Ollama
docker compose up -d backend chromadb ollama ollama-init
```

```powershell
# Terminal 2: Angular
Set-Location frontend
npm ci
npm start -- --port 4300
```

Abre <http://localhost:4300>. El proxy envía `/api` al backend en el puerto `5000`.

## Datos y persistencia

Si no existen, el backend genera `products.csv` y `movements.csv` en `/data`; Spark los carga como vistas temporales `products` y `movements`.

| Volumen Docker | Contenido |
|---|---|
| `backend_data` | CSV, base SQLite y archivos adjuntos |
| `chroma_data` | Colecciones e índices vectoriales |
| `ollama_data` | Modelos descargados |

Para sustituir los datos, conserva las columnas definidas en `backend/app/data/seed.py` y regenera los datos desde Configuración o reinicia el backend.

## Límites conocidos

- Es una demo local con datos sintéticos, no un servicio alojado ni una instalación de producción.
- El primer arranque requiere descargar varios GB. La preparación del índice y la inferencia dependen del hardware; sin GPU, Qwen3 puede responder más despacio.
- Spark usa `local[2]` y un driver de `1g`, configuración pensada para los CSV de demostración, no para un clúster o grandes volúmenes.
- Gunicorn ejecuta un worker con cuatro hilos porque la sesión Spark es compartida.
- No se han publicado pruebas de carga ni cifras de latencia; el rendimiento depende del hardware, el tamaño de los datos y el calentamiento del modelo.

## Pruebas y CI

GitHub Actions ejecuta las pruebas backend, comprueba la sintaxis Python y ejecuta las pruebas y la compilación de producción del frontend en cada push y pull request.

```powershell
Set-Location backend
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

## Grabar de nuevo la demo

Con Docker Compose en marcha y Spark listo:

```powershell
Set-Location frontend
npm ci
npx playwright install chromium
npm run demo:record
```

Playwright recorre el chat, el panel, el inventario y el historial. El vídeo se guarda en `frontend/demo-recordings/stockwise-demo.webm` y está incluido en el repositorio; otras grabaciones de esa carpeta se ignoran.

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

## Añadir una consulta de inventario

1. Implementa `intent_<nombre>` en `backend/app/services/analytics.py`; devuelve un resumen y bloques tipados.
2. Registra la intención y su descripción en `backend/app/services/intents.py`.
3. Añade ejemplos de preguntas para el enrutado y pruebas para la consulta en `backend/tests`.
4. Si debe aparecer en el panel o en Análisis, incorpórala explícitamente en `dashboard()` o `analytics_page()`.
